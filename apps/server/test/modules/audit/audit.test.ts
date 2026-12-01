// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (lot 11) : enregistrement centralisé des mutations
// (`plugins/audit.ts`), liste blanche des champs, routes d'administration,
// export CSV, rétention et vue personnelle du profil.

import type { AuditEntry, AuditResponse, ProfileAuditResponse } from '@hubarr/shared';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import type { ZodTypeProvider } from '../../../src/http/zod';
import { ApiError } from '../../../src/http/errors';
import { auditTarget } from '../../../src/plugins/audit';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createClock,
  createTestDatabase,
  createUser,
} from '../../helpers';

const ADMIN = { email: 'admin@example.com', password: 'password-1' };
const USER = { email: 'user@example.com', password: 'password-2' };
const DAY = 24 * 60 * 60_000;

/** Routes de test : une action déclarée avec liste blanche, une sans action, une exclue. */
const testRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  app.post(
    '/api/test/films/:id/supprimer',
    {
      config: { access: 'user', audit: { action: 'movie.delete', fields: ['deleteFiles'] } },
      schema: {
        params: z.object({ id: z.coerce.number() }),
        body: z.object({ deleteFiles: z.boolean(), apiKey: z.string().optional() }),
      },
    },
    async (request) => {
      auditTarget(request, { label: 'Le Film', service: 'radarr', instance: 'Radarr 4K' });
      return { ok: true };
    },
  );
  app.post('/api/test/autre', { config: { access: 'user' } }, async () => ({ ok: true }));
  app.post('/api/test/muet', { config: { access: 'user', audit: false } }, async () => ({
    ok: true,
  }));
  app.post('/api/test/echec', { config: { access: 'user', audit: { action: 'other' } } }, () => {
    throw new ApiError(409, 'LAST_ADMIN');
  });
};

let database: AppDatabase;
let app: FastifyInstance;
let admin: TestBrowser;
let clock: ReturnType<typeof createClock>;

beforeEach(async () => {
  database = await createTestDatabase();
  clock = createClock();
  app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    watchSyncIntervalMs: 0,
    now: clock.now,
    routes: [testRoutes],
  });
  await createUser(database, ADMIN);
  admin = new TestBrowser(() => app);
  expect((await admin.login(ADMIN)).statusCode).toBe(200);
});
afterEach(async () => {
  await app.close();
});

async function list(query = ''): Promise<AuditResponse> {
  const response = await admin.get(`/api/admin/audit${query}`);
  expect(response.statusCode).toBe(200);
  return response.json<AuditResponse>();
}

async function latest(): Promise<AuditEntry> {
  const entry = (await list('?limit=1')).entries[0];
  if (entry === undefined) throw new Error('journal vide');
  return entry;
}

describe('enregistrement des mutations', () => {
  it('connexion réussie, échec (e-mail seul, jamais le mot de passe) et déconnexion', async () => {
    const visitor = new TestBrowser(() => app);
    expect((await visitor.login({ email: ADMIN.email, password: 'wrong-pass' })).statusCode).toBe(
      401,
    );
    await admin.post('/api/auth/logout');
    const { entries } = await (async () => {
      expect((await admin.login(ADMIN)).statusCode).toBe(200);
      return list('?action=auth.logout');
    })();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ role: 'admin', result: 'success' });

    const logins = (await list('?action=auth.login')).entries;
    expect(logins.map((entry) => [entry.result, entry.role])).toEqual([
      ['success', 'admin'],
      ['failure', 'anonymous'],
      ['success', 'admin'],
    ]);
    expect(logins[1]).toMatchObject({
      errorCode: 'INVALID_CREDENTIALS',
      userId: null,
      details: { email: ADMIN.email },
    });
    expect(JSON.stringify(logins)).not.toContain('password-1');
    expect(JSON.stringify(logins)).not.toContain('wrong-pass');
  });

  it('action déclarée : cible, service, instance, paramètres et champs de la liste blanche', async () => {
    const response = await admin.post('/api/test/films/42/supprimer', {
      deleteFiles: true,
      apiKey: 'secret-key',
    });
    expect(response.statusCode).toBe(200);
    const entry = await latest();
    expect(entry).toMatchObject({
      action: 'movie.delete',
      actor: ADMIN.email,
      role: 'admin',
      service: 'radarr',
      instance: 'Radarr 4K',
      targetId: '42',
      targetLabel: 'Le Film',
      result: 'success',
      route: 'POST /api/test/films/:id/supprimer',
      details: { params: { id: '42' }, deleteFiles: true },
    });
    expect(JSON.stringify(entry)).not.toContain('secret-key');
  });

  it('route sans action : « autre » ; route exclue : rien ; échec avec son code', async () => {
    await admin.post('/api/test/autre', { password: 'hidden' });
    expect(await latest()).toMatchObject({
      action: 'other',
      route: 'POST /api/test/autre',
      details: null,
    });
    const before = (await list()).total;
    await admin.post('/api/test/muet');
    expect((await list()).total).toBe(before);
    await admin.post('/api/test/echec');
    expect(await latest()).toMatchObject({ result: 'failure', errorCode: 'LAST_ADMIN' });
  });

  it('refus d’accès consigné ; requête anonyme hors connexion ignorée', async () => {
    await createUser(database, { ...USER, role: 'user' });
    const user = new TestBrowser(() => app);
    await user.login(USER);
    expect((await user.post('/api/admin/users/create', {})).statusCode).toBe(403);
    expect(await latest()).toMatchObject({
      action: 'user.create',
      actor: USER.email,
      role: 'user',
      result: 'failure',
      errorCode: 'FORBIDDEN',
    });

    const before = (await list()).total;
    const visitor = new TestBrowser(() => app);
    await visitor.fetchCsrf();
    expect((await visitor.post('/api/test/autre')).statusCode).toBe(401);
    expect((await list()).total).toBe(before);
  });

  it('comptes : cible lisible, noms des champs modifiés sans leurs valeurs', async () => {
    const created = await admin.post('/api/admin/users/create', {
      email: 'new@example.com',
      displayName: 'Nouveau',
      password: 'a-strong-password',
      role: 'user',
      permissions: {},
    });
    expect(created.statusCode).toBe(200);
    const id = created.json<{ id: number }>().id;
    expect(await latest()).toMatchObject({
      action: 'user.create',
      targetLabel: 'new@example.com',
      details: { role: 'user' },
    });
    await admin.post(`/api/admin/users/${id}/save`, { password: 'another-password-1' });
    const update = await latest();
    expect(update).toMatchObject({
      action: 'user.update',
      targetId: String(id),
      targetLabel: 'Nouveau',
      details: { changed: ['password'] },
    });
    expect(JSON.stringify(update)).not.toContain('another-password-1');
    await admin.post(`/api/admin/users/${id}/delete`);
    expect(await latest()).toMatchObject({ action: 'user.delete', targetLabel: 'Nouveau' });
  });

  it('action automatique de Hubarr : compte « système »', async () => {
    app.audit.recordSystem({
      action: 'stalled.auto',
      service: 'sonarr',
      targetLabel: 'Série S01E01',
      success: true,
    });
    expect(await latest()).toMatchObject({
      action: 'stalled.auto',
      role: 'system',
      actor: 'Hubarr',
      userId: null,
    });
    expect((await list('?role=system')).entries).toHaveLength(1);
  });
});

describe('GET /api/admin/audit', () => {
  it('réservé aux admins', async () => {
    await createUser(database, { ...USER, role: 'user' });
    const user = new TestBrowser(() => app);
    await user.login(USER);
    expect((await user.get('/api/admin/audit')).statusCode).toBe(403);
    expect((await user.get('/api/admin/audit/export')).statusCode).toBe(403);
    expect((await user.get('/api/admin/audit/settings')).statusCode).toBe(403);
  });

  it('filtre (action, résultat, compte, service, texte, période) et pagine', async () => {
    for (let index = 0; index < 5; index += 1) {
      await admin.post(`/api/test/films/${index}/supprimer`, { deleteFiles: false });
      clock.advance(60_000);
    }
    await admin.post('/api/test/echec');

    const movies = await list('?action=movie.delete&limit=2');
    expect(movies.total).toBe(5);
    expect(movies.entries.map((entry) => entry.targetId)).toEqual(['4', '3']);
    expect(movies.nextBefore).not.toBeNull();
    const next = await list(`?action=movie.delete&limit=2&before=${movies.nextBefore}`);
    expect(next.entries.map((entry) => entry.targetId)).toEqual(['2', '1']);

    expect((await list('?result=failure')).total).toBe(1);
    expect((await list('?service=radarr')).total).toBe(5);
    expect((await list('?q=radarr%204k')).total).toBe(5);
    expect((await list('?q=%25')).total).toBe(0);
    const from = new Date(clock.now() - 2.5 * 60_000).toISOString();
    expect((await list(`?action=movie.delete&from=${from}`)).total).toBe(2);

    const all = await list();
    expect(all.services).toEqual(['radarr']);
    expect(all.actors).toEqual([{ userId: 1, name: ADMIN.email }]);
    expect((await list('?userId=1')).total).toBe(all.total);
  });

  it('export CSV : en-tête, échappement et formules neutralisées', async () => {
    app.audit.recordSystem({
      action: 'stalled.auto',
      targetLabel: '=HYPERLINK("x"), "guillemets"',
      success: true,
    });
    const response = await admin.get('/api/admin/audit/export?role=system');
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toMatch(/hubarr-activity-.*\.csv/);
    const [header, row] = response.body.trim().split('\r\n');
    expect(header).toBe(
      'at,actor,role,action,result,errorCode,service,instance,targetId,targetLabel,ip,route,details',
    );
    expect(row).toContain('"\'=HYPERLINK(""x""), ""guillemets"""');
  });
});

describe('rétention', () => {
  it('90 jours par défaut ; un réglage plus court purge aussitôt', async () => {
    expect((await admin.get('/api/admin/audit/settings')).json()).toEqual({
      settings: { retentionDays: 90 },
    });
    app.audit.recordSystem({ action: 'stalled.auto', success: true });
    clock.advance(10 * DAY);
    // Session expirée après 7 jours d'inactivité : nouvelle connexion.
    await admin.login(ADMIN);
    expect((await admin.post('/api/admin/audit/settings', { retentionDays: 7 })).statusCode).toBe(
      200,
    );
    expect((await list('?role=system')).total).toBe(0);
    // Le changement de réglage est lui-même consigné.
    expect(await latest()).toMatchObject({
      action: 'settings.update',
      details: { retentionDays: 7 },
    });
    expect((await admin.post('/api/admin/audit/settings', { retentionDays: 12 })).statusCode).toBe(
      400,
    );
  });

  it('purge les entrées plus anciennes que la rétention', () => {
    app.audit.recordSystem({ action: 'stalled.auto', success: true });
    clock.advance(91 * DAY);
    app.audit.recordSystem({ action: 'stalled.auto', success: true });
    expect(app.audit.purge()).toBeGreaterThanOrEqual(1);
    expect(app.audit.page({ role: 'system' }, undefined, 10).total).toBe(1);
  });
});

describe('GET /api/profil/activite', () => {
  it('rend les dernières actions du compte connecté seulement', async () => {
    await createUser(database, { ...USER, role: 'user' });
    const user = new TestBrowser(() => app);
    await user.login(USER);
    await user.post('/api/test/autre');
    await admin.post('/api/test/autre');
    const response = await user.get('/api/profil/activite');
    expect(response.statusCode).toBe(200);
    const { entries } = response.json<ProfileAuditResponse>();
    expect(entries.map((entry) => entry.action)).toEqual(['other', 'auth.login']);
    expect(entries.every((entry) => entry.actor === USER.email)).toBe(true);
    expect((await new TestBrowser(() => app).get('/api/profil/activite')).statusCode).toBe(401);
  });
});
