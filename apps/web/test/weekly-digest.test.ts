// SPDX-License-Identifier: AGPL-3.0-or-later
// Résumé de la semaine (lot 39) : cible du clic (aperçu rapide d'un film ou
// d'une série, fiche d'un album ou d'un livre), sections montrées selon les
// droits, écran (totaux, rangées, plus regardés, instance en panne) et entrée
// du menu proposée dès qu'un service du résumé est configuré.
import type { BootstrapServices, WeeklyDigest } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections } from '../src/app/drawer';
import { weeklyDigestVisible } from '../src/app/home-tabs';
import { setLocale } from '../src/app/plugins/i18n';
import {
  digestSummary,
  digestTarget,
  visibleSections,
} from '../src/features/weekly-digest/weekly-digest-api';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const item = (
  id: number,
  title: string,
  overrides: Partial<WeeklyDigest['additions']['movies']['items'][number]> = {},
) => ({
  id,
  slug: 'films',
  title,
  subtitle: null,
  poster: null,
  count: 1,
  importedAt: '2026-11-21T10:00:00.000Z',
  ...overrides,
});
const unavailable = { available: false, total: 0, items: [], failed: [] };

const DIGEST: WeeklyDigest = {
  from: '2026-11-15T12:00:00.000Z',
  to: '2026-11-22T12:00:00.000Z',
  additions: {
    movies: { available: true, total: 1, items: [item(1, 'Dune')], failed: ['Films 4K'] },
    episodes: {
      available: true,
      total: 3,
      items: [item(4, 'Severance', { slug: 'series', count: 3 })],
      failed: [],
    },
    albums: { available: true, total: 0, items: [], failed: [] },
    books: unavailable,
  },
  watched: {
    source: 'tracearr',
    summary: {
      range: 7,
      available: true,
      totals: { plays: 12, watchTimeMs: 7_200_000, viewers: 2, transcodePercent: 10 },
      topUsers: [],
      topMovies: [
        { id: 'm1', label: 'Dune', poster: null, userKey: null, plays: 4, watchTimeMs: 3_600_000 },
      ],
      topShows: [],
      topClients: [],
      daily: [],
      truncated: false,
    },
  },
};

describe('logique', () => {
  it('cible du clic selon la section', () => {
    expect(digestTarget('movies', item(1, 'Dune'))).toEqual({
      kind: 'quick-look',
      ref: { kind: 'library', type: 'movie', slug: 'films', id: 1 },
    });
    expect(digestTarget('episodes', item(4, 'Severance', { slug: 'series' }))).toMatchObject({
      ref: { type: 'series', slug: 'series', id: 4 },
    });
    expect(digestTarget('albums', item(12, 'Album', { slug: 'musique' }))).toEqual({
      kind: 'route',
      to: { name: 'lidarr-album', params: { slug: 'musique', id: '12' } },
    });
    expect(digestTarget('books', item(7, 'Livre', { slug: null }))).toEqual({
      kind: 'route',
      to: { name: 'chaptarr-book', params: { id: '7' } },
    });
  });

  it('sections des services lisibles, dans l’ordre', () => {
    expect(visibleSections(DIGEST)).toEqual(['movies', 'episodes', 'albums']);
  });

  it('menu : proposé dès qu’un service du résumé est configuré', () => {
    const services = (states: BootstrapServices['states']): BootstrapServices => ({
      states,
      instances: { radarr: [], sonarr: [] },
      sidebar: {},
    });
    expect(weeklyDigestVisible(services({}))).toBe(false);
    const plex = services({ plex: { configured: true, disabled: false } });
    expect(weeklyDigestVisible(plex)).toBe(true);
    const keys = buildDrawerSections(plex).flatMap((section) => section.items.map((i) => i.key));
    expect(keys).toContain('weekly-digest');
  });
});

describe('écran', () => {
  it('totaux, rangées, section vide, instance en panne et plus regardés', async () => {
    fakeFetch({ 'GET /api/resume-semaine': () => ({ body: DIGEST }) });
    const { wrapper } = await mountApp(
      '/resume-semaine',
      bootstrapOf({
        user: ADMIN,
        services: {
          states: { radarr: { configured: true, disabled: false } },
          instances: {
            radarr: [{ slug: 'films', name: 'Films', enabled: true, isDefault: true }],
            sonarr: [],
          },
          sidebar: {},
        },
      }),
    );
    mounted.push(wrapper);
    await settle();

    const totals = wrapper.get('[data-test="weekly-digest-totals"]');
    expect(totals.get('[data-tile="movies"]').text()).toContain('1');
    expect(totals.get('[data-tile="episodes"]').text()).toContain('3');
    expect(totals.find('[data-tile="books"]').exists()).toBe(false);

    const movies = wrapper.get('[data-test="weekly-digest-movies"]');
    expect(movies.get('[data-test="weekly-digest-failed"]').text()).toContain('Films 4K');
    expect(movies.findAll('[data-test="weekly-digest-item"]')).toHaveLength(1);
    expect(wrapper.get('[data-test="weekly-digest-episodes"]').text()).toContain('3 episodes');
    expect(wrapper.get('[data-test="weekly-digest-albums"]').text()).toContain(
      'Nothing new this week.',
    );
    expect(wrapper.find('[data-test="weekly-digest-books"]').exists()).toBe(false);

    const watched = wrapper.get('[data-test="weekly-digest-watched"]');
    expect(watched.text()).toContain('Tracearr');
    expect(watched.get('[data-test="weekly-digest-top-movies"]').text()).toContain('Dune');
  });
});

describe('bilan de la semaine sur l’accueil (#378)', () => {
  it('ajouts des sections lisibles, heures regardées, ajouts du plus récent au plus ancien', () => {
    const digest: WeeklyDigest = {
      ...DIGEST,
      additions: {
        ...DIGEST.additions,
        movies: {
          available: true,
          total: 2,
          items: [
            item(1, 'Dune', { importedAt: '2026-11-20T10:00:00.000Z' }),
            item(2, 'Alien', { importedAt: '2026-11-18T10:00:00.000Z' }),
          ],
          failed: [],
        },
        books: { available: false, total: 9, items: [item(7, 'Caché')], failed: [] },
      },
    };
    const summary = digestSummary(digest);
    expect(summary.sections).toEqual(['movies', 'episodes', 'albums']);
    expect(summary.additions).toBe(5);
    expect(summary.watchSeconds).toBe(7200);
    expect(summary.recent.map(({ section, item }) => `${section}:${item.title}`)).toEqual([
      'episodes:Severance',
      'movies:Dune',
      'movies:Alien',
    ]);
  });

  it('sans source de visionnage ou source sans réponse : pas de temps', () => {
    expect(digestSummary({ ...DIGEST, watched: null }).watchSeconds).toBeNull();
    const watched = DIGEST.watched;
    if (watched === null) throw new Error('fixture');
    expect(
      digestSummary({
        ...DIGEST,
        watched: { ...watched, summary: { ...watched.summary, available: false } },
      }).watchSeconds,
    ).toBeNull();
  });
});
