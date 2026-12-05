// SPDX-License-Identifier: AGPL-3.0-or-later
// Page À propos (lot 22) : ouverte à tous les comptes, liens d'aide (langue de
// l'interface), de code source et de licence, crédits et dépendances ; accès
// par l'icône du menu latéral (page Plus sur mobile). Avis de nouvelle version
// (lot 27) : carte et pastille pour les admins seulement, notes de version
// assainies (aucun HTML interprété, liens https seulement).
import { SOURCE_CODE_URL, type AppUpdateResponse } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { CREDITS, DEPENDENCIES, LICENSE_URL } from '../src/features/about/credits';
import { parseInline, parseReleaseNotes } from '../src/features/about/release-notes';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});
const USER = { ...ADMIN, id: 2, role: 'user' as const };

beforeEach(async () => {
  await setLocale('en');
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('page À propos', () => {
  it('ouverte à un compte non admin : version, aide, code source, licence', async () => {
    fakeFetch({});
    const { wrapper, router } = await mountApp('/a-propos', bootstrapOf({ user: USER }));
    await settle();
    expect(router.currentRoute.value.name).toBe('about');
    expect(wrapper.get('[data-test="about-version"]').text()).toBe(
      t('footer.version', { version: '1.2.3' }),
    );
    expect(wrapper.get('[data-test="about-link-help"]').attributes('href')).toBe('docs/');
    const source = wrapper.get('[data-test="about-link-source"]');
    expect(source.attributes('href')).toBe(SOURCE_CODE_URL);
    expect(source.attributes('target')).toBe('_blank');
    expect(source.attributes('rel')).toBe('noopener');
    expect(wrapper.get('[data-test="about-link-license"]').attributes('href')).toBe(LICENSE_URL);
  });

  it('crédits (Prismarr en tête) et dépendances notables', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/a-propos', bootstrapOf({ user: USER }));
    await settle();
    const credits = wrapper.get('[data-test="about-credits"]');
    expect(credits.findAll('a')).toHaveLength(CREDITS.length);
    expect(credits.text()).toContain('Prismarr');
    expect(credits.text()).toContain(t('about.credits.role.inspiration'));
    expect(wrapper.get('[data-test="about-dependencies"]').findAll('a')).toHaveLength(
      DEPENDENCIES.length,
    );
  });

  it('aide en français quand l’interface est en français', async () => {
    await setLocale('fr');
    fakeFetch({});
    const { wrapper } = await mountApp('/a-propos', bootstrapOf({ user: USER }));
    await settle();
    expect(wrapper.get('[data-test="about-link-help"]').attributes('href')).toBe('docs/fr/');
  });

  it('l’ancienne section des paramètres mène à la page', async () => {
    fakeFetch({});
    const { router } = await mountApp('/admin/settings/system/about', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(router.currentRoute.value.name).toBe('about');
  });

  it('accessible depuis l’icône du menu latéral', async () => {
    fakeFetch({});
    const { wrapper, router } = await mountApp('/', bootstrapOf({ user: USER }));
    await settle();
    const about = wrapper.get('[data-test="nav-drawer"] [data-test="drawer-about"]');
    expect(about.attributes('aria-label')).toBe(t('about.title'));
    await about.trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('about');
  });
});

const AVAILABLE: AppUpdateResponse = {
  status: 'available',
  current: '1.2.3',
  latest: {
    version: '1.3.0',
    url: 'https://github.com/KilianMahe/hubarr/releases/tag/v1.3.0',
    notes:
      '### Added\n\n- **Notice** with [notes](https://example.com/notes).\n- <img src=x onerror=alert(1)>',
    publishedAt: '2026-12-02T09:00:00.000Z',
  },
  checkedAt: '2026-12-02T10:00:00.000Z',
};

describe('avis de nouvelle version', () => {
  it('admin : carte, notes assainies et pastille de l’icône ⓘ', async () => {
    const { calls } = fakeFetch({ 'GET /api/a-propos/update': () => ({ body: AVAILABLE }) });
    const { wrapper } = await mountApp('/a-propos', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(calls.some((call) => call.url.endsWith('/api/a-propos/update'))).toBe(true);
    const card = wrapper.get('[data-test="about-update"]');
    expect(card.get('[data-test="about-update-version"]').text()).toBe(
      t('about.update.available', { version: '1.3.0' }),
    );
    const notes = card.get('[data-test="about-update-notes"]');
    expect(notes.find('h3').text()).toBe('Added');
    expect(notes.find('strong').text()).toBe('Notice');
    expect(notes.get('a').attributes('href')).toBe('https://example.com/notes');
    expect(notes.find('img').exists()).toBe(false);
    expect(notes.text()).toContain('<img src=x onerror=alert(1)>');
    expect(card.get('[data-test="about-update-open"]').attributes('href')).toBe(
      AVAILABLE.latest?.url,
    );
    const about = wrapper.get('[data-test="nav-drawer"] [data-test="drawer-about"]');
    expect(about.attributes('aria-label')).toBe(
      `${t('about.title')} · ${t('about.update.available_short')}`,
    );
  });

  it('admin à jour : état de la vérification, sans pastille', async () => {
    fakeFetch({
      'GET /api/a-propos/update': () => ({
        body: { ...AVAILABLE, status: 'disabled', latest: null, checkedAt: null },
      }),
    });
    const { wrapper } = await mountApp('/a-propos', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.get('[data-test="about-update-status"]').text()).toContain(
      t('about.update.disabled'),
    );
    const about = wrapper.get('[data-test="nav-drawer"] [data-test="drawer-about"]');
    expect(about.attributes('aria-label')).toBe(t('about.title'));
  });

  it('page Plus : sous-titre de À propos seulement si une version est disponible (#265)', async () => {
    fakeFetch({});
    const plain = await mountApp('/plus', bootstrapOf({ user: ADMIN }));
    await settle();
    const entry = plain.wrapper.get('[data-test="more-view"] [data-test="drawer-about"]');
    expect(entry.find('.v-list-item-subtitle').exists()).toBe(false);
    expect(entry.text()).not.toContain('false');
    plain.wrapper.unmount();

    fakeFetch({ 'GET /api/a-propos/update': () => ({ body: AVAILABLE }) });
    const { wrapper } = await mountApp('/plus', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(
      wrapper
        .get('[data-test="more-view"] [data-test="drawer-about"] .v-list-item-subtitle')
        .text(),
    ).toBe(t('about.update.available_short'));
  });

  it('compte non admin : ni appel, ni carte', async () => {
    const { calls } = fakeFetch({ 'GET /api/a-propos/update': () => ({ body: AVAILABLE }) });
    const { wrapper } = await mountApp('/a-propos', bootstrapOf({ user: USER }));
    await settle();
    expect(calls.some((call) => call.url.includes('/api/a-propos/update'))).toBe(false);
    expect(wrapper.find('[data-test="about-update"]').exists()).toBe(false);
  });
});

describe('notes de version', () => {
  it('titres, listes, lignes de suite et paragraphes', () => {
    expect(
      parseReleaseNotes('## [1.3.0]\r\n\n### Fixed\n\n- one\n  continued\n* two\n\nText\nmore'),
    ).toEqual([
      { type: 'heading', level: 2, children: [{ type: 'text', text: '[1.3.0]' }] },
      { type: 'heading', level: 3, children: [{ type: 'text', text: 'Fixed' }] },
      {
        type: 'list',
        items: [[{ type: 'text', text: 'one continued' }], [{ type: 'text', text: 'two' }]],
      },
      { type: 'paragraph', children: [{ type: 'text', text: 'Text more' }] },
    ]);
  });

  it('en ligne : gras, italique, code, liens https seulement', () => {
    expect(parseInline('**a** _b_ `c_d` snake_case_name')).toEqual([
      { type: 'strong', children: [{ type: 'text', text: 'a' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'b' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'c_d' },
      { type: 'text', text: ' snake_case_name' },
    ]);
    expect(parseInline('[ok](https://x.test/a) [ko](javascript:alert(1))')).toEqual([
      { type: 'link', href: 'https://x.test/a', children: [{ type: 'text', text: 'ok' }] },
      { type: 'text', text: ' ' },
      { type: 'text', text: 'ko' },
      { type: 'text', text: ')' },
    ]);
  });
});
