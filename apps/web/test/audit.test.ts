// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (lot 11) : outils, section des paramètres (liste, filtres,
// détail, téléchargement, rétention, pagination) et carte du profil.

import type { AuditEntry, AuditResponse } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import {
  actorLabel,
  auditExportHref,
  auditSearchParams,
  contextText,
  periodStart,
} from '../src/features/audit/audit-api';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settingsOf, settle } from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

function entry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 1,
    at: '2026-11-23T12:00:00.000Z',
    userId: 1,
    actor: 'Alice',
    role: 'admin',
    action: 'movie.delete',
    service: 'radarr',
    instance: 'Radarr 4K',
    targetId: '42',
    targetLabel: 'Le Film',
    result: 'success',
    errorCode: null,
    route: 'POST /api/medias/:slug/films/:id/delete',
    ip: '192.168.1.10',
    details: { deleteFiles: true },
    ...overrides,
  };
}

function page(entries: AuditEntry[], overrides: Partial<AuditResponse> = {}): AuditResponse {
  return {
    entries,
    total: entries.length,
    nextBefore: null,
    actors: [{ userId: 1, name: 'Alice' }],
    services: ['radarr'],
    ...overrides,
  };
}

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

async function open(handler: Parameters<typeof fakeFetch>[0][string]) {
  const fake = fakeFetch({
    'GET /api/admin/settings': () => ({ body: settingsOf() }),
    'GET /api/admin/audit': handler,
    'GET /api/admin/audit/settings': () => ({ body: { settings: { retentionDays: 90 } } }),
    'POST /api/admin/audit/settings': (call) => ({ body: { settings: call.body } }),
  });
  const mounted = await mountApp('/admin/settings#section-audit', bootstrapOf({ user: ADMIN }));
  await settle();
  return { ...mounted, fake };
}

describe('journal d’activité : outils', () => {
  it('paramètres de requête, lien relatif, période, auteur et contexte', () => {
    expect(auditSearchParams({})).toBe('');
    expect(auditSearchParams({ action: 'movie.add', q: '  film ' }, { before: '5' })).toBe(
      '?action=movie.add&q=film&before=5',
    );
    expect(auditExportHref({ userId: 3 })).toBe('api/admin/audit/export?userId=3');
    expect(periodStart(null, 0)).toBeUndefined();
    expect(periodStart(24, Date.UTC(2026, 0, 2))).toBe('2026-01-01T00:00:00.000Z');
    expect(actorLabel(entry({ role: 'system' }), t)).toBe(t('admin.audit.actor.system'));
    expect(actorLabel(entry(), t)).toBe('Alice');
    expect(contextText(entry())).toBe('Le Film · Radarr (Radarr 4K)');
    expect(contextText(entry({ targetLabel: null, service: null, instance: null }))).toBe('42');
  });
});

describe('journal d’activité : section des paramètres', () => {
  it('liste les actions avec auteur, cible, résultat et sous-titre', async () => {
    const { wrapper } = await open(() => ({
      body: page([
        entry({ id: 2, action: 'auth.login', role: 'anonymous', actor: '', result: 'failure' }),
        entry(),
      ]),
    }));
    const list = wrapper.get('[data-test="audit-list"]');
    expect(list.text()).toContain(t('audit.action.movie_delete'));
    expect(list.text()).toContain('Alice');
    expect(list.text()).toContain('Le Film · Radarr (Radarr 4K)');
    expect(wrapper.get('[data-test="audit-2"]').text()).toContain(t('admin.audit.result.failure'));
    expect(wrapper.get('[data-test="audit-2"]').text()).toContain(t('admin.audit.actor.anonymous'));
    expect(wrapper.text()).toContain(t('admin.audit.subtitle', { count: 2 }));
    expect(wrapper.get('[data-test="audit-download"]').attributes('href')).toBe(
      'api/admin/audit/export',
    );
  });

  it('ouvre le détail d’une entrée', async () => {
    const { wrapper } = await open(() => ({ body: page([entry()]) }));
    await wrapper.get('[data-test="audit-1"]').trigger('click');
    await settle();
    const detail = document.body.querySelector('[data-test="audit-detail"]');
    expect(detail?.textContent).toContain('192.168.1.10');
    expect(document.body.querySelector('[data-test="audit-detail-route"]')?.textContent).toContain(
      'POST /api/medias/:slug/films/:id/delete',
    );
    expect(
      document.body.querySelector('[data-test="audit-detail-details"]')?.textContent,
    ).toContain('"deleteFiles": true');
  });

  it('la recherche relit la liste filtrée et met à jour le téléchargement', async () => {
    const { wrapper, fake } = await open((call) => ({
      body: call.url.includes('q=film') ? page([]) : page([entry()]),
    }));
    const input = wrapper.get('[data-test="audit-search"] input').element as HTMLInputElement;
    input.value = 'film';
    input.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(fake.calls.some((call) => call.url === '/api/admin/audit?q=film')).toBe(true);
    expect(wrapper.get('[data-test="audit-download"]').attributes('href')).toBe(
      'api/admin/audit/export?q=film',
    );
    expect(wrapper.text()).toContain(t('admin.audit.empty.filtered'));
  });

  it('« Voir plus » charge la page suivante par curseur', async () => {
    const { wrapper, fake } = await open((call) =>
      call.url.includes('before=5')
        ? { body: page([entry({ id: 4, targetLabel: 'Plus ancien' })]) }
        : { body: page([entry({ id: 6 }), entry({ id: 5 })], { total: 3, nextBefore: 5 }) },
    );
    await wrapper.get('[data-test="audit-more"]').trigger('click');
    await settle();
    expect(fake.calls.some((call) => call.url === '/api/admin/audit?before=5')).toBe(true);
    expect(wrapper.get('[data-test="audit-list"]').text()).toContain('Plus ancien');
    expect(wrapper.find('[data-test="audit-more"]').exists()).toBe(false);
  });

  it('journal vide : état vide explicatif', async () => {
    const { wrapper } = await open(() => ({ body: page([], { actors: [], services: [] }) }));
    expect(wrapper.get('[data-test="audit-empty"]').text()).toContain(t('admin.audit.empty.text'));
  });
});

describe('journal d’activité : profil', () => {
  it('« Mes dernières actions » liste les actions du compte', async () => {
    fakeFetch({
      'GET /api/profil': () => ({
        body: {
          user: ADMIN,
          displayNameRaw: '',
          createdAt: '2026-01-01T00:00:00.000Z',
          lastLoginAt: null,
          plexAccount: false,
          watchlist: { count: 0, recent: [] },
        },
      }),
      'GET /api/profil/activite': () => ({
        body: { entries: [entry({ action: 'profile.password', service: null, targetId: null })] },
      }),
    });
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.get('[data-test="profile-activity"]').text()).toContain(
      t('audit.action.profile_password'),
    );
  });
});
