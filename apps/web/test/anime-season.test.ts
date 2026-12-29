// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglet « Saison d'animés » de Découvrir (#610) : logique de sélection,
// aperçu par groupes, résolution d'une ligne « à vérifier », import et compte
// rendu, accès en lecture seule et onglet réservé aux comptes qui voient Sonarr.
import type { BootstrapServices } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VSelect, VSwitch } from 'vuetify/components';
import { live } from '../src/app/live';
import { animeSeasonInstances, DISCOVER_TABS, visibleRouteTabs } from '../src/app/home-tabs';
import {
  defaultSelection,
  importItems,
  isSelectable,
  needsChoice,
  parseSeasonYear,
  progressPhase,
  progressSteps,
  seasonOf,
  seasonPeriod,
  seasonYears,
} from '../src/features/discover/anime-season';
import {
  chooseCandidate,
  click,
  mounted,
  open,
  PREVIEW,
  q,
  REPORT,
  routes,
  row,
  SERVICES,
} from './anime-season-fixtures';
import { ADMIN, settle } from './helpers';

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('saison d’animés : logique', () => {
  it('saison d’AniList d’une date, année lue dans l’URL, années proposées', () => {
    expect(seasonOf(new Date(2026, 0, 15))).toEqual({ season: 'WINTER', year: 2026 });
    expect(seasonOf(new Date(2026, 4, 1))).toEqual({ season: 'SPRING', year: 2026 });
    expect(seasonOf(new Date(2026, 8, 30))).toEqual({ season: 'SUMMER', year: 2026 });
    expect(seasonOf(new Date(2026, 11, 18))).toEqual({ season: 'FALL', year: 2026 });
    expect(parseSeasonYear('2027')).toBe(2027);
    expect(parseSeasonYear('27')).toBeNull();
    expect(parseSeasonYear('1800')).toBeNull();
    expect(parseSeasonYear(undefined)).toBeNull();
    const years = seasonYears(2026);
    expect(years[0]).toBe(2027);
    expect(years).toHaveLength(16);
  });

  it('période de chaque saison : hiver janvier-mars … automne octobre-décembre', () => {
    expect(seasonPeriod('WINTER', 2027, 'fr')).toEqual({ start: 'Janvier', end: 'mars' });
    expect(seasonPeriod('SPRING', 2027, 'fr')).toEqual({ start: 'Avril', end: 'juin' });
    expect(seasonPeriod('SUMMER', 2027, 'en')).toEqual({ start: 'July', end: 'September' });
    expect(seasonPeriod('FALL', 2027, 'en')).toEqual({ start: 'October', end: 'December' });
  });

  it('étapes du chargement : préparation en parallèle, puis rapprochement', () => {
    const progress = {
      anilist: true,
      library: false,
      mapping: true,
      matched: 0,
      total: null,
      title: null,
    };
    const states = (
      value: typeof progress | (Omit<typeof progress, 'total'> & { total: number }),
    ) => progressSteps(value).map((step) => step.state);
    expect(states(progress)).toEqual(['done', 'running', 'done', 'waiting']);
    expect(progressPhase(progress)).toBe('library');
    const matching = { ...progress, library: true, matched: 3, total: 6 };
    expect(states(matching)).toEqual(['done', 'done', 'done', 'running']);
    expect(progressPhase(matching)).toBe('match');
    expect(states({ ...matching, matched: 6 })).toEqual(['done', 'done', 'done', 'done']);
    expect(progressPhase(null)).toBe('loading');
  });

  it('coche les nouvelles séries ; une ligne « à vérifier » n’est importée qu’avec un candidat', () => {
    const selected = defaultSelection(PREVIEW);
    expect([...selected].sort()).toEqual([1, 3]);
    expect(importItems(PREVIEW.rows, selected, new Map())).toEqual([
      { anilistId: 1, tvdbId: 90_001 },
      { anilistId: 3, tvdbId: 91_003 },
    ]);
    // Une ligne déjà présente ou une suite cochée par erreur reste ignorée.
    const forced = new Set([4, 5, 2]);
    expect(importItems(PREVIEW.rows, forced, new Map())).toEqual([]);
    expect(importItems(PREVIEW.rows, forced, new Map([[4, 91_005]]))).toEqual([
      { anilistId: 4, tvdbId: 91_005 },
    ]);
  });

  it('suite absente de Sonarr : importable décochée, série d’origine ou candidat choisi', () => {
    const sequel = { status: 'sequel' as const, sequelReason: 'mapping' as const };
    const known = row(6, { ...sequel, sequelFollowed: false });
    const unknown = row(7, {
      ...sequel,
      sequelReason: 'prequel',
      match: null,
      candidates: [
        {
          tvdbId: 91_007,
          title: 'Origine',
          year: 2020,
          firstAired: null,
          poster: null,
          seriesId: null,
        },
      ],
    });
    const followed = row(8, { ...sequel, sequelFollowed: true });
    expect([known, unknown, followed].map(isSelectable)).toEqual([true, true, false]);
    expect([known, unknown, followed].map(needsChoice)).toEqual([false, true, false]);
    const rows = [known, unknown, followed];
    expect([...defaultSelection({ ...PREVIEW, rows })]).toEqual([]);
    expect(importItems(rows, new Set([6, 7, 8]), new Map([[7, 91_007]]))).toEqual([
      { anilistId: 6, tvdbId: 90_006 },
      { anilistId: 7, tvdbId: 91_007 },
    ]);
  });
});

describe('saison d’animés : onglet de Découvrir', () => {
  const names = (services: BootstrapServices, can: () => boolean) =>
    visibleRouteTabs(DISCOVER_TABS, { services, isAdmin: false, can }).map((tab) => tab.to.name);

  it('proposé seulement avec une instance Sonarr active et lisible', () => {
    expect(names(SERVICES, () => true)).toContain('tmdb-anime-season');
    expect(names(SERVICES, () => false)).not.toContain('tmdb-anime-season');
    const disabled: BootstrapServices = {
      ...SERVICES,
      instances: {
        radarr: [],
        sonarr: SERVICES.instances.sonarr.map((item) => ({ ...item, enabled: false })),
      },
    };
    expect(names(disabled, () => true)).not.toContain('tmdb-anime-season');
    const can = (_service: string, slug: string | null) => slug === 'tv';
    expect(animeSeasonInstances(SERVICES, can).map((item) => item.slug)).toEqual(['tv']);
  });
});

describe('saison d’animés : écran', () => {
  it('groupes de l’aperçu, sélection par défaut, import et compte rendu', async () => {
    const { calls } = routes({
      'POST /api/decouverte/animes/anime/import': () => ({ body: REPORT }),
    });
    await open();

    const preview = calls.find((call) => call.url.startsWith('/api/decouverte/animes/anime?'));
    expect(preview?.url).toContain('season=WINTER');
    expect(preview?.url).toContain('year=2027');
    expect(q('[data-test="anime-season-period"]')?.textContent.trim()).toBe('January – March 2027');
    for (const status of ['new', 'review', 'existing', 'sequel']) {
      expect(q(`[data-test="anime-season-group-${status}"]`)).not.toBeNull();
    }
    const pressed = (id: number) =>
      q(`[data-test="anime-season-row-${String(id)}"] button[aria-pressed]`)?.getAttribute(
        'aria-pressed',
      );
    expect(pressed(1)).toBe('true');
    expect(pressed(3)).toBe('true');
    expect(pressed(4)).toBe('false');
    // Déjà présente, suite : affichées sans case.
    expect(pressed(5)).toBeUndefined();
    expect(pressed(2)).toBeUndefined();
    expect(q('[data-test="anime-season-row-7"]')?.textContent).toContain(
      'The Sonarr search failed',
    );
    expect(q('[data-test="anime-season-import"]')?.textContent).toContain('Import 2 series');

    // Décocher « Castle in the Clouds ».
    click('[data-test="anime-season-row-3"] button[aria-pressed]');
    await settle();
    expect(q('[data-test="anime-season-import"]')?.textContent).toContain('Import 1 series');
    // Puis la recocher : les deux sont envoyées.
    click('[data-test="anime-season-row-3"] button[aria-pressed]');
    await settle();

    click('[data-test="anime-season-import"]');
    await settle();
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.body).toEqual({
      season: 'WINTER',
      year: 2027,
      items: [
        { anilistId: 1, tvdbId: 90_001 },
        { anilistId: 3, tvdbId: 91_003 },
      ],
      qualityProfileId: 4,
      rootFolderPath: '/anime',
      searchForMissing: false,
    });
    expect(post?.headers['x-csrf-token']).toBe('csrf-1');
    // Compte rendu des seules séries envoyées, raison de l'échec en clair, toast.
    const report = q('[data-test="anime-season-report"]');
    expect(report?.textContent).toContain('1 added');
    expect(report?.textContent).toContain('1 failed');
    expect(q('[data-test="anime-season-report-existing"]')).toBeNull();
    expect(q('[data-test="anime-season-result-1"]')?.textContent).toContain('Added');
    expect(q('[data-test="anime-season-result-3"]')?.textContent).toContain(
      'Sonarr refused the series',
    );
    expect(q('[data-test="anime-season-result-5"]')).toBeNull();
    expect(q('[data-test="toast-region"]')?.textContent).toContain(
      'Import finished: 1 added, 0 already present, 1 failed',
    );
  });

  it('rien n’est chargé avant « Rechercher » : ni à l’ouverture, ni en changeant de saison', async () => {
    const { calls } = routes();
    const previews = () =>
      calls.filter((call) => call.url.startsWith('/api/decouverte/animes/anime?'));
    const { wrapper, router } = await open(ADMIN, '/decouverte/animes');
    expect(q('[data-test="anime-season-idle"]')).not.toBeNull();
    expect(q('[data-test="anime-season-loading"]')).toBeNull();

    click('[data-test="anime-season-season"] button:nth-child(1)');
    const year = wrapper
      .findAllComponents(VSelect)
      .find((item) => item.attributes('data-test') === 'anime-season-year');
    year?.vm.$emit('update:modelValue', 2027);
    await settle();
    expect(q('[data-test="anime-season-period"]')?.textContent.trim()).toBe('January – March 2027');
    expect(previews()).toHaveLength(0);
    expect(router.currentRoute.value.query).toEqual({});

    await wrapper.get('.anime-season__filters').trigger('submit');
    await settle();
    expect(previews()).toHaveLength(1);
    expect(previews()[0]?.url).toContain('season=WINTER&year=2027');
    expect(router.currentRoute.value.query).toEqual({
      season: 'WINTER',
      year: '2027',
      instance: 'anime',
    });
    expect(q('[data-test="anime-season-idle"]')).toBeNull();
    expect(q('[data-test="anime-season-shown-target"]')).toBeNull();

    // Autre saison choisie sans lancer : résultats gardés, leur saison rappelée.
    click('[data-test="anime-season-season"] button:nth-child(2)');
    await settle();
    expect(previews()).toHaveLength(1);
    expect(q('[data-test="anime-season-group-new"]')).not.toBeNull();
    expect(q('[data-test="anime-season-shown-target"]')?.textContent).toContain(
      'Winter 2027 · Anime',
    );
  });

  it('chargement : étapes et avancement reçus du flux temps réel', async () => {
    let push: ((data: unknown) => void) | undefined;
    const topics: string[] = [];
    const subscribe = vi.spyOn(live, 'subscribe').mockImplementation((topic, handler) => {
      if (topic.startsWith('animes.')) {
        topics.push(topic);
        push = handler;
      }
      return () => undefined;
    });
    const { spy } = routes();
    const answer = spy.getMockImplementation();
    // L'aperçu ne répond jamais : l'écran reste en chargement.
    spy.mockImplementation((input, init) =>
      typeof input === 'string' && input.includes('/animes/anime?')
        ? new Promise<Response>(() => undefined)
        : (answer?.(input, init) ?? Promise.reject(new Error('sans réponse'))),
    );
    try {
      await open();
      expect(topics).toEqual(['animes.anime.winter-2027']);
      const phase = () => q('[data-test="anime-season-phase"]')?.textContent.trim();
      const state = (name: string) =>
        q(`[data-test="anime-season-step-${name}"]`)?.getAttribute('data-state');
      expect(phase()).toBe('Loading the season…');
      push?.(null);
      const start = { anilist: false, mapping: true, library: true };
      push?.({ ...start, matched: 0, total: null, title: null });
      await settle();
      expect(phase()).toBe('Reading the season from AniList');
      expect([state('anilist'), state('library'), state('match')]).toEqual([
        'running',
        'done',
        'waiting',
      ]);
      push?.({ ...start, anilist: true, matched: 23, total: 58, title: 'Moonlit Bakery' });
      await settle();
      expect(phase()).toBe('Looking up the series in Sonarr');
      expect(q('[data-test="anime-season-count"]')?.textContent.trim()).toBe('23 of 58');
      expect(q('[data-test="anime-season-current"]')?.textContent).toContain('Moonlit Bakery');
    } finally {
      subscribe.mockRestore();
    }
  });

  it('une ligne « à vérifier » se coche en choisissant une série proposée par Sonarr', async () => {
    const { calls } = routes({
      'POST /api/decouverte/animes/anime/import': () => ({ body: REPORT }),
    });
    await open();
    const line = '[data-test="anime-season-row-4"]';
    expect(q(`${line} [data-test="anime-season-choice"]`)?.textContent).toContain(
      '2 series suggested by Sonarr',
    );
    await chooseCandidate(4, 91_005);
    // Séries proposées dans la fenêtre : celle déjà dans Sonarr est signalée.
    const dialog = '[data-test="anime-season-manual-dialog"]';
    const items = [
      ...document.querySelectorAll(
        `${dialog} [data-test="anime-season-manual-candidates"] [data-test="anime-season-manual-result"]`,
      ),
    ];
    expect(items).toHaveLength(2);
    expect(items[0]?.querySelector('[data-test="anime-season-manual-in-sonarr"]')).not.toBeNull();
    expect(items[1]?.querySelector('[data-test="anime-season-manual-chosen"]')).not.toBeNull();
    click(`${dialog} [data-test="anime-season-manual-close"]`);
    await settle();
    expect(q(`${line} [data-test="anime-season-choice"]`)?.textContent).toContain(
      'Chosen series: Hoshizora Kitchen Deluxe',
    );
    expect(q(`${line} button[aria-pressed]`)?.getAttribute('aria-pressed')).toBe('true');
    click('[data-test="anime-season-import"]');
    await settle();
    const body = calls.find((call) => call.method === 'POST')?.body as { items: unknown[] };
    expect(body.items).toContainEqual({ anilistId: 4, tvdbId: 91_005 });
  });

  it('« Masquer ce qui est déjà dans Sonarr » cache ce groupe et les suites suivies, et reste dans l’URL', async () => {
    routes();
    const { wrapper, router } = await open();
    expect(q('[data-test="anime-season-group-existing"]')).not.toBeNull();
    expect(
      q('[data-test="anime-season-row-2"] [data-test="anime-season-sequel-origin"]')?.textContent,
    ).toContain('Series followed');
    const toggle = wrapper
      .findAllComponents(VSwitch)
      .find((item) => item.attributes('data-test') === 'anime-season-hide-existing');
    toggle?.vm.$emit('update:modelValue', true);
    await settle();
    expect(router.currentRoute.value.query.hide_existing).toBe('1');
    expect(q('[data-test="anime-season-group-existing"]')).toBeNull();
    expect(q('[data-test="anime-season-group-sequel"]')).toBeNull();
    expect(q('[data-test="anime-season-group-new"]')).not.toBeNull();
    toggle?.vm.$emit('update:modelValue', false);
    await settle();
    expect(router.currentRoute.value.query.hide_existing).toBeUndefined();
    expect(q('[data-test="anime-season-group-existing"]')).not.toBeNull();
  });

  it('tout est déjà dans Sonarr : groupe masqué, message dédié', async () => {
    routes({
      'GET /api/decouverte/animes/anime': () => ({
        body: { ...PREVIEW, rows: PREVIEW.rows.filter((item) => item.status === 'existing') },
      }),
    });
    await open(ADMIN, '/decouverte/animes?season=WINTER&year=2027&hide_existing=1');
    expect(q('[data-test="anime-season-all-existing"]')).not.toBeNull();
  });

  it('copier le titre d’un animé', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    routes();
    await open();
    click('[data-test="anime-season-row-4"] [data-test="anime-season-copy"]');
    await settle();
    expect(writeText).toHaveBeenCalledWith('Hoshizora Kitchen');
    expect(q('[data-test="toast-region"]')?.textContent).toContain('Copied to clipboard');
  });

  it('lecture seule : aperçu sans cases ni options d’import', async () => {
    const { calls } = routes();
    await open({ ...ADMIN, role: 'user', permissions: { 'sonarr:anime': 'read' } });
    expect(q('[data-test="anime-season-group-new"]')).not.toBeNull();
    expect(q('[data-test="anime-season-row-1"] button[aria-pressed]')).toBeNull();
    expect(q('[data-test="anime-season-options"]')).toBeNull();
    expect(q('[data-test="anime-season-read-only"]')).not.toBeNull();
    expect(calls.some((call) => call.url.includes('/quality-profiles'))).toBe(false);
  });

  it('AniList injoignable : message dédié', async () => {
    routes({
      'GET /api/decouverte/animes/anime': () => ({
        status: 502,
        body: { code: 'UPSTREAM_ERROR', service: 'anilist' },
      }),
    });
    await open();
    expect(q('[data-test="anime-season-error"]')?.textContent).toContain(
      'AniList could not be reached',
    );
  });
});
