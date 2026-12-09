// SPDX-License-Identifier: AGPL-3.0-or-later
// `GET /api/theme.css` : le thème unique est posé avant le premier rendu,
// sans script inline.
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import { setSetting } from '../../../src/modules/settings/settings';
import { createTestDatabase, createUser, UNUSED_DATA_DIR } from '../../helpers';

async function setup() {
  const database = await createTestDatabase();
  const app = buildApp({ dataDir: UNUSED_DATA_DIR, database });
  return { app, database };
}

describe('GET /api/theme.css', () => {
  it('sombre par défaut, variante claire selon l’attribut posé par `theme-init.js`', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'GET', url: '/api/theme.css' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('text/css; charset=utf-8');
    expect(response.body).toContain(
      ':root,:root[data-theme-mode="dark"]{color-scheme:dark;--hubarr-boot-background:#0d0f13;--hubarr-boot-text:#f2f4f8}',
    );
    expect(response.body).toContain(
      ':root[data-theme-mode="light"]{color-scheme:light;--hubarr-boot-background:#f3f4f7;--hubarr-boot-text:#101319}',
    );
    await app.close();
  });

  it('déclare l’ordre des couches de Vuetify avant toute règle', async () => {
    const { app } = await setup();
    const { body } = await app.inject({ method: 'GET', url: '/api/theme.css' });
    const statement = body.split('\n').find((line) => line.startsWith('@layer '));
    expect(statement).toBe(
      '@layer vuetify-core.reset,vuetify-core.base,vuetify-components,vuetify-overrides,' +
        'vuetify-utilities.theme-base,vuetify-utilities.typography,vuetify-utilities.helpers,' +
        'vuetify-utilities.theme-background,vuetify-utilities.theme-foreground,' +
        'vuetify-final.transitions,vuetify-final.trumps;',
    );
    expect(body.indexOf('@layer ')).toBeLessThan(body.indexOf('{'));
    await app.close();
  });

  it('ignore un ancien thème enregistré (préréglages retirés)', async () => {
    const { app, database } = await setup();
    const before = (await app.inject({ method: 'GET', url: '/api/theme.css' })).body;
    setSetting(database.db, 'display_theme', 'catppuccin_latte');
    const after = (await app.inject({ method: 'GET', url: '/api/theme.css' })).body;
    expect(after).toBe(before);
    await app.close();
  });

  it('est public, avant comme après l’installation, et n’ouvre pas de session', async () => {
    const { app, database } = await setup();
    const before = await app.inject({ method: 'GET', url: '/api/theme.css' });
    expect(before.statusCode).toBe(200);
    expect(before.cookies).toEqual([]);

    await createUser(database, { email: 'a@example.com', password: 'password-1' });
    const after = await app.inject({ method: 'GET', url: '/api/theme.css' });
    expect(after.statusCode).toBe(200);
    expect(after.cookies).toEqual([]);
    await app.close();
  });

  it('se revalide par ETag', async () => {
    const { app } = await setup();
    const first = await app.inject({ method: 'GET', url: '/api/theme.css' });
    expect(first.headers['cache-control']).toBe('no-cache');
    const etag = first.headers.etag;
    expect(etag).toEqual(expect.any(String));

    const cached = await app.inject({
      method: 'GET',
      url: '/api/theme.css',
      headers: { 'if-none-match': String(etag) },
    });
    expect(cached.statusCode).toBe(304);
    expect(cached.body).toBe('');

    const stale = await app.inject({
      method: 'GET',
      url: '/api/theme.css',
      headers: { 'if-none-match': '"autre"' },
    });
    expect(stale.statusCode).toBe(200);
    await app.close();
  });
});
