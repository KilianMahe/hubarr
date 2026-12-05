// SPDX-License-Identifier: AGPL-3.0-or-later
// Recommandations personnelles (lot 31) : derniers titres regardés, toutes
// sources confondues (Tracearr, serveurs média).

import { describe, expect, it } from 'vitest';
import { latestWatched } from '../../../src/modules/discover/recommendations';

describe('latestWatched', () => {
  it('toutes sources, du plus récent au plus ancien, un titre une seule fois', () => {
    const titles = latestWatched(
      [
        { mediaType: 'movie', tmdbId: 603, tvdbId: null, at: '2026-11-20T00:00:00.000Z' },
        { mediaType: 'tv', tmdbId: null, tvdbId: 121361, at: '2026-11-18T00:00:00.000Z' },
      ],
      [
        [
          // Même film, vu plus tard sur Plex : compte une fois, à sa date la plus récente.
          {
            kind: 'movie',
            ids: ['tmdb://603', 'imdb://tt0133093'],
            at: '2026-11-22T00:00:00.000Z',
          },
          // Même série que Tracearr, reconnue par TVDB.
          { kind: 'show', ids: ['tvdb://121361', 'tmdb://1399'], at: '2026-11-21T00:00:00.000Z' },
          // Film sans identifiant TMDB : pas de recommandations possibles.
          { kind: 'movie', ids: ['imdb://tt1'], at: '2026-11-23T00:00:00.000Z' },
        ],
        [{ kind: 'show', ids: ['tmdb://1396'], at: '2026-11-19T00:00:00.000Z' }],
      ],
      20,
    );
    expect(titles).toEqual([
      { type: 'movie', tmdbId: 603, tvdbId: null, at: '2026-11-22T00:00:00.000Z' },
      { type: 'tv', tmdbId: 1399, tvdbId: 121361, at: '2026-11-21T00:00:00.000Z' },
      { type: 'tv', tmdbId: 1396, tvdbId: null, at: '2026-11-19T00:00:00.000Z' },
    ]);
  });

  it('borné au nombre demandé', () => {
    const servers = [
      Array.from({ length: 30 }, (_, i) => ({
        kind: 'movie' as const,
        ids: [`tmdb://${i + 1}`],
        at: `2026-11-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`,
      })),
    ];
    const titles = latestWatched([], servers, 20);
    expect(titles).toHaveLength(20);
    expect(titles[0]?.tmdbId).toBe(30);
  });

  it('film et série de même id TMDB : deux titres', () => {
    const titles = latestWatched(
      [],
      [
        [
          { kind: 'movie', ids: ['tmdb://5'], at: '2026-11-02T00:00:00.000Z' },
          { kind: 'show', ids: ['tmdb://5'], at: '2026-11-01T00:00:00.000Z' },
        ],
      ],
      20,
    );
    expect(titles.map((t) => t.type)).toEqual(['movie', 'tv']);
  });
});
