// SPDX-License-Identifier: AGPL-3.0-or-later
// Correspondances AniList → TVDB mémorisées de l'onglet « Saison d'animés »
// (#610) : sélection gardée d'un aperçu à l'autre, « Mémoriser » d'une ligne
// « à vérifier » (dans la fenêtre du choix, #633), badge et « Oublier » d'une
// ligne mémorisée, liste de toutes les correspondances, lecture seule.
import type { AnimeMapping, AnimeSeasonPreview } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AnimeManualMatchDialog from '../src/features/discover/AnimeManualMatchDialog.vue';
import {
  candidateLabel,
  rowsByStatus,
  visibleGroups,
  carrySelection,
  mappingToSave,
  titleWithYear,
} from '../src/features/discover/anime-season';
import {
  chooseCandidate,
  click,
  mounted,
  open,
  PREVIEW,
  q,
  routes,
  row,
} from './anime-season-fixtures';
import { ADMIN, settle } from './helpers';

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

const MAPPING: AnimeMapping = {
  anilistId: 8,
  tvdbId: 91_008,
  title: 'Moonlit Bakery',
  tvdbTitle: 'Moonlit Bakery Story',
  tvdbYear: 2027,
  season: 'WINTER',
  year: 2027,
  createdAt: '2027-01-12T10:00:00.000Z',
};

/** Aperçu avec une ligne mémorisée (8). */
const WITH_MANUAL: AnimeSeasonPreview = {
  ...PREVIEW,
  rows: [
    ...PREVIEW.rows,
    row(8, {
      title: 'Moonlit Bakery',
      match: { tvdbId: 91_008, source: 'manual', seriesId: null },
    }),
  ],
};

/** Aperçu après mémorisation du candidat 91 005 de « Hoshizora Kitchen » (4). */
const AFTER_SAVE: AnimeSeasonPreview = {
  ...PREVIEW,
  rows: PREVIEW.rows.map((item) =>
    item.anilistId === 4
      ? {
          ...item,
          status: 'new',
          match: { tvdbId: 91_005, source: 'manual', seriesId: null },
          candidates: [],
        }
      : item,
  ),
};

describe('correspondances mémorisées : logique', () => {
  it('titre avec année, correspondance à mémoriser pour le candidat choisi', () => {
    expect(titleWithYear('Hoshi', 2019)).toBe('Hoshi (2019)');
    expect(titleWithYear('Hoshi', null)).toBe('Hoshi');
    expect(candidateLabel({ title: 'Hoshi', year: 2027, firstAired: '2027-01-20' }, 'fr')).toBe(
      'Hoshi · 20 janv. 2027',
    );
    expect(candidateLabel({ title: 'Hoshi', year: 2019, firstAired: null }, 'en')).toBe(
      'Hoshi (2019)',
    );
    const review = PREVIEW.rows.find((item) => item.anilistId === 4);
    if (review === undefined) throw new Error('ligne 4 absente');
    expect(mappingToSave(review, 91_005, 'WINTER', 2027)).toEqual({
      anilistId: 4,
      tvdbId: 91_005,
      title: 'Hoshizora Kitchen',
      tvdbTitle: 'Hoshizora Kitchen Deluxe',
      tvdbYear: 2027,
      season: 'WINTER',
      year: 2027,
    });
    expect(mappingToSave(review, 1, 'WINTER', 2027)).toBeNull();
  });

  it('nouvel aperçu de la même saison : sélection et choix gardés, ligne mémorisée cochée', () => {
    // « Castle in the Clouds » (3) décochée, « Lost Lookup » (7) sans candidat.
    const kept = carrySelection(PREVIEW, PREVIEW, new Set([1, 4]), new Map([[4, 91_005]]));
    expect([...kept.selected].sort()).toEqual([1, 4]);
    expect([...kept.choices]).toEqual([[4, 91_005]]);

    const saved = carrySelection(PREVIEW, AFTER_SAVE, new Set([1]), new Map([[4, 91_004]]));
    expect([...saved.selected].sort()).toEqual([1, 4]);
    expect(saved.choices.size).toBe(0);

    // Candidat disparu : choix et case abandonnés.
    const gone: AnimeSeasonPreview = {
      ...PREVIEW,
      rows: PREVIEW.rows.map((item) => (item.anilistId === 4 ? { ...item, candidates: [] } : item)),
    };
    const lost = carrySelection(PREVIEW, gone, new Set([4]), new Map([[4, 91_005]]));
    expect(lost.selected.has(4)).toBe(false);
    expect(lost.choices.size).toBe(0);
  });
});

describe('correspondances mémorisées : écran', () => {
  it('« Mémoriser » le candidat choisi : envoyé, puis la ligne devient nouvelle et reste cochée', async () => {
    let saved = false;
    const { calls } = routes({
      'GET /api/decouverte/animes/anime': () => ({ body: saved ? AFTER_SAVE : PREVIEW }),
      'POST /api/decouverte/animes/anime/mappings': (call) => {
        saved = true;
        return {
          body: { ...(call.body as object), createdAt: '2027-01-12T10:00:00.000Z' },
        };
      },
    });
    const { wrapper } = await open();
    const remember = () =>
      q('[data-test="anime-season-manual-dialog"] [data-test="anime-season-remember"]');

    // Décocher « Castle in the Clouds » : ce choix survit au nouvel aperçu.
    click('[data-test="anime-season-row-3"] button[aria-pressed]');
    await settle();
    // « Mémoriser », dans la fenêtre du choix, s'active une fois la série choisie.
    click('[data-test="anime-season-row-4"] [data-test="anime-season-manual-open"]');
    await settle();
    expect(remember()?.hasAttribute('disabled')).toBe(true);
    click('[data-test="anime-season-manual-dialog"] [data-test="anime-season-manual-close"]');
    await settle();
    await chooseCandidate(4, 91_005);
    expect(remember()?.hasAttribute('disabled')).toBe(false);
    click('[data-test="anime-season-manual-dialog"] [data-test="anime-season-remember"]');
    await settle();

    const post = calls.find(
      (call) => call.method === 'POST' && call.url === '/api/decouverte/animes/anime/mappings',
    );
    expect(post?.body).toEqual({
      anilistId: 4,
      tvdbId: 91_005,
      title: 'Hoshizora Kitchen',
      tvdbTitle: 'Hoshizora Kitchen Deluxe',
      tvdbYear: 2027,
      season: 'WINTER',
      year: 2027,
    });
    expect(post?.headers['x-csrf-token']).toBe('csrf-1');
    // Mémorisée : la fenêtre se ferme.
    expect(wrapper.findComponent(AnimeManualMatchDialog).props('modelValue')).toBe(false);
    expect(q('[data-test="toast-region"]')?.textContent).toContain('Match saved');
    // Aperçu relu : la ligne est passée dans « Nouvelles séries », cochée, avec son badge.
    const fresh = q('[data-test="anime-season-group-new"] [data-test="anime-season-row-4"]');
    expect(fresh?.querySelector('[data-test="anime-season-manual-badge"]')).not.toBeNull();
    const pressed = (id: number) =>
      q(`[data-test="anime-season-row-${String(id)}"] button[aria-pressed]`)?.getAttribute(
        'aria-pressed',
      );
    expect(pressed(4)).toBe('true');
    expect(pressed(3)).toBe('false');
    expect(pressed(1)).toBe('true');
  });

  it('ligne mémorisée : badge, série Sonarr retenue, « Oublier »', async () => {
    let items = [MAPPING];
    const { calls } = routes({
      'GET /api/decouverte/animes/anime': () => ({
        body: items.length > 0 ? WITH_MANUAL : PREVIEW,
      }),
      'GET /api/decouverte/animes/anime/mappings': () => ({ body: { items } }),
      'POST /api/decouverte/animes/anime/mappings/8/delete': () => {
        items = [];
        return { body: { ok: true } };
      },
    });
    await open();
    const line = '[data-test="anime-season-row-8"]';
    expect(q(`${line} [data-test="anime-season-manual-badge"]`)?.textContent).toContain('Saved');
    expect(q(`${line} [data-test="anime-season-manual-target"]`)?.textContent).toContain(
      'Sonarr series: Moonlit Bakery Story (2027)',
    );
    expect(q('[data-test="anime-season-mappings-open"]')?.textContent).toContain('1');

    click(`${line} [data-test="anime-season-forget"]`);
    await settle();
    expect(calls.some((call) => call.url.endsWith('/mappings/8/delete'))).toBe(true);
    expect(q('[data-test="toast-region"]')?.textContent).toContain('Match forgotten');
    expect(q(line)).toBeNull();
  });

  it('liste des correspondances : saison, série retenue, « Oublier »', async () => {
    let items = [MAPPING];
    const { calls } = routes({
      'GET /api/decouverte/animes/anime/mappings': () => ({ body: { items } }),
      'POST /api/decouverte/animes/anime/mappings/8/delete': () => {
        items = [];
        return { body: { ok: true } };
      },
    });
    await open();
    click('[data-test="anime-season-mappings-open"]');
    await settle();
    const entry = q('[data-test="anime-season-mapping-8"]');
    expect(entry?.textContent).toContain('Moonlit Bakery');
    expect(entry?.textContent).toContain('Sonarr series: Moonlit Bakery Story (2027)');
    expect(entry?.textContent).toContain('Winter 2027');

    click('[data-test="anime-season-mapping-8"] [data-test="anime-season-mapping-forget"]');
    await settle();
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
    expect(q('[data-test="anime-season-mappings-empty"]')).not.toBeNull();
  });

  it('lecture seule : ni rapprochement manuel, ni « Oublier »', async () => {
    routes({
      'GET /api/decouverte/animes/anime': () => ({ body: WITH_MANUAL }),
      'GET /api/decouverte/animes/anime/mappings': () => ({ body: { items: [MAPPING] } }),
    });
    await open({ ...ADMIN, role: 'user', permissions: { 'sonarr:anime': 'read' } });
    expect(q('[data-test="anime-season-manual-open"]')).toBeNull();
    expect(q('[data-test="anime-season-forget"]')).toBeNull();
    expect(q('[data-test="anime-season-manual-badge"]')).not.toBeNull();
    click('[data-test="anime-season-mappings-open"]');
    await settle();
    expect(q('[data-test="anime-season-mapping-8"]')).not.toBeNull();
    expect(q('[data-test="anime-season-mapping-forget"]')).toBeNull();
  });
});

describe('groupes affichés', () => {
  it('« Masquer ce qui est déjà dans Sonarr » : suites suivies retirées, les autres gardées', () => {
    const groups = rowsByStatus([
      row(5, { status: 'existing' }),
      row(2, { status: 'sequel', sequelReason: 'mapping', sequelFollowed: true }),
      row(6, { status: 'sequel', sequelReason: 'mapping', sequelFollowed: false }),
      row(7, { status: 'sequel', sequelReason: 'prequel', sequelFollowed: null }),
    ]);
    expect(visibleGroups(groups, false)).toBe(groups);
    const shown = visibleGroups(groups, true);
    expect(shown.existing).toEqual([]);
    expect(shown.sequel.map((item) => item.anilistId)).toEqual([6, 7]);
  });
});
