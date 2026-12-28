// SPDX-License-Identifier: AGPL-3.0-or-later
// Critères des listes *arr (P5c.5, V5, V6) : lecture tolérante, URL sans les
// valeurs par défaut, recherche par titre insensible à la casse et aux accents.

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ARR_LIST_QUERY,
  arrListParams,
  arrListQueryFrom,
  cutoffFiltered,
  cutoffParams,
  cutoffQueryFrom,
  foldTitle,
  missingFiltered,
  missingCountMatches,
  missingEpisodesParams,
  missingEpisodesQueryFrom,
  missingParams,
  missingQueryFrom,
  MISSING_COUNTS,
  titleMatches,
} from '../src';

describe('critères des listes *arr', () => {
  it('défaut : date décroissante, page 1, sans recherche', () => {
    expect(arrListQueryFrom('history', {})).toEqual(DEFAULT_ARR_LIST_QUERY);
    expect(arrListParams(DEFAULT_ARR_LIST_QUERY)).toEqual({});
  });

  it('manquants de Sonarr : recherche par titre, nombre d’épisodes et tri', () => {
    const query = missingEpisodesQueryFrom({
      page: '2',
      q: '  dark ',
      count: '2-5',
      sort: 'release-desc',
    });
    expect(query).toEqual({ page: 2, q: 'dark', count: '2-5', sort: 'release-desc' });
    expect(missingEpisodesParams(query)).toEqual({
      page: '2',
      q: 'dark',
      count: '2-5',
      sort: 'release-desc',
    });
    expect(
      missingEpisodesParams(missingEpisodesQueryFrom({ page: 'x', count: '3', sort: 'title' })),
    ).toEqual({});
  });

  it('nombre d’épisodes manquants : chaque nombre dans une seule tranche', () => {
    const tierOf = (episodes: number) =>
      MISSING_COUNTS.filter((count) => count !== 'all' && missingCountMatches(episodes, count));
    expect([1, 2, 5, 6, 20, 21, 500].map(tierOf)).toEqual([
      ['1'],
      ['2-5'],
      ['2-5'],
      ['6-20'],
      ['6-20'],
      ['21-plus'],
      ['21-plus'],
    ]);
    expect(missingCountMatches(500, 'all')).toBe(true);
  });

  it('colonnes propres à chaque liste ; sens par défaut selon la colonne', () => {
    expect(arrListQueryFrom('history', { sort: 'source' }).sort).toBe('date');
    expect(arrListQueryFrom('blocklist', { sort: 'source' })).toMatchObject({
      sort: 'source',
      dir: 'asc',
    });
    expect(arrListQueryFrom('blocklist', { sort: 'date', dir: 'asc' }).dir).toBe('asc');
    expect(arrListQueryFrom('history', { sort: ['title', 'date'], dir: 'up' }).dir).toBe('asc');
  });

  it('URL : seules les valeurs différentes du défaut', () => {
    const query = arrListQueryFrom('history', {
      sort: 'title',
      dir: 'asc',
      q: '  dune ',
      page: '3',
    });
    expect(arrListParams(query)).toEqual({ sort: 'title', page: '3', q: 'dune' });
    expect(arrListParams({ ...query, dir: 'desc' })).toMatchObject({ dir: 'desc' });
    expect(arrListQueryFrom('history', { q: 'x'.repeat(300) }).q).toHaveLength(100);
  });

  it('cutoff : recherche et profil ; filtré seulement si l’un est posé', () => {
    const query = cutoffQueryFrom({ q: 'star', profile: '4', page: '-2' });
    expect(query).toEqual({ page: 1, q: 'star', profile: 4 });
    expect(cutoffParams(query)).toEqual({ q: 'star', profile: '4' });
    expect(cutoffFiltered(query)).toBe(true);
    expect(cutoffFiltered(cutoffQueryFrom({ profile: 'abc' }))).toBe(false);
  });

  it('manquants : état et tri en plus ; défauts omis de l’URL', () => {
    const query = missingQueryFrom({ status: 'announced', sort: 'title-asc', profile: '2' });
    expect(query).toEqual({ page: 1, q: '', profile: 2, status: 'announced', sort: 'title-asc' });
    expect(missingParams(query)).toEqual({ profile: '2', status: 'announced', sort: 'title-asc' });
    const plain = missingQueryFrom({ status: 'deleted', sort: 'size', page: '2' });
    expect(plain).toMatchObject({ status: 'all', sort: 'release-desc', page: 2 });
    expect(missingParams(plain)).toEqual({ page: '2' });
    expect(missingFiltered(plain)).toBe(false);
    expect(missingFiltered({ ...plain, sort: 'release-asc' })).toBe(true);
    expect(missingFiltered({ ...plain, status: 'released' })).toBe(true);
  });

  it('titres comparés sans casse ni accents', () => {
    expect(foldTitle('  Amélie   Poulain ')).toBe('amelie poulain');
    expect(titleMatches('Le Fabuleux Destin d’Amélie', 'AMELIE')).toBe(true);
    expect(titleMatches('Dune', 'dunes')).toBe(false);
    expect(titleMatches('Dune', '')).toBe(true);
  });
});
