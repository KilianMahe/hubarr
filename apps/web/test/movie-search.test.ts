// SPDX-License-Identifier: AGPL-3.0-or-later
// Fiche film : recherche, releases et renommage (P2.5).

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { settle } from './helpers';
import { cleanupMovies, clickIn, detailOf, mountMovies } from './movies-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMovies);

describe('Recherche, releases et renommage (P2.5)', () => {
  const release = (guid: string, approved: boolean, extra: Record<string, unknown> = {}) => ({
    guid,
    indexerId: 4,
    title: `Release ${guid}`,
    indexer: 'Idx',
    quality: 'Bluray-1080p',
    sizeMb: 2048,
    seeders: 10,
    leechers: 1,
    protocol: 'torrent',
    age: 3,
    approved,
    rejections: approved ? [] : ['Not wanted in profile'],
    customFormatScore: 0,
    scoreDetails: [],
    customFormats: [],
    languages: ['French'],
    infoUrl: null,
    ...extra,
  });
  const base = {
    'GET /api/medias/radarr/films/1/detail': () => ({ body: detailOf(1) }),
    'GET /api/medias/radarr/films/1/credits': () => ({ body: [] }),
  };

  it('recherche interactive : liste des releases, grab avec le jeton CSRF', async () => {
    const { fetch } = await mountMovies('/medias/radarr/films?open=1', {
      ...base,
      'GET /api/medias/radarr/films/1/releases': () => ({
        body: [release('ok', true), release('ko', false)],
      }),
      'POST /api/medias/radarr/films/1/grab': () => ({ body: { ok: true } }),
    });
    clickIn('[data-test="movie-interactive"]');
    await settle();
    expect(document.querySelectorAll('[data-test="release-row"]')).toHaveLength(2);
    document.querySelector<HTMLElement>('[data-test="release-grab"]')?.click();
    await settle();
    const call = fetch.calls.find((c) => c.url === '/api/medias/radarr/films/1/grab');
    expect(call?.body).toEqual({ guid: 'ok', indexerId: 4 });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
    expect(document.querySelector('[data-test="movie-feedback"]')?.textContent).toContain(
      t('media.films.detail.grab_launched', { title: 'Release ok' }),
    );
  });

  it('recherche interactive : ordre du serveur (pertinence), tri en trois clics, formats résumés', async () => {
    const formats = ['HDR', 'x265', 'FR', 'MULTI'].map((name) => ({ name, score: 10 }));
    await mountMovies('/medias/radarr/films?open=1', {
      ...base,
      'GET /api/medias/radarr/films/1/releases': () => ({
        body: [
          release('a', true, { customFormatScore: 10, scoreDetails: formats }),
          release('b', true, { customFormatScore: 90 }),
          release('c', false, { customFormatScore: 50 }),
        ],
      }),
    });
    clickIn('[data-test="movie-interactive"]');
    await settle();
    const order = () =>
      [...document.querySelectorAll('[data-test="release-row"] .release-list__title')].map((cell) =>
        cell.textContent.trim(),
      );
    const toolbar = () => document.querySelector('[data-test="release-toolbar"]')?.textContent;
    expect(order()).toEqual(['Release a', 'Release b', 'Release c']);
    expect(toolbar()).toContain(t('media.films.detail.sorted_by_relevance'));
    expect(toolbar()).toContain(t('media.films.detail.releases_count', { count: 3 }));
    expect(document.querySelector('[data-test="release-more-formats"]')?.textContent).toBe('+2');

    const scoreHeader = () =>
      [...document.querySelectorAll<HTMLElement>('.release-list__table th')].find(
        (th) => th.textContent.trim() === t('media.films.detail.score_col'),
      );
    scoreHeader()?.click();
    await settle();
    expect(order()).toEqual(['Release b', 'Release c', 'Release a']);
    scoreHeader()?.click();
    await settle();
    expect(order()).toEqual(['Release a', 'Release c', 'Release b']);
    scoreHeader()?.click();
    await settle();
    expect(order()).toEqual(['Release a', 'Release b', 'Release c']);

    scoreHeader()?.click();
    await settle();
    clickIn('[data-test="release-sort-relevance"]');
    await settle();
    expect(order()).toEqual(['Release a', 'Release b', 'Release c']);
  });

  it('recherche automatique sans résultat : interrogation directe puis grab de la meilleure', async () => {
    const { fetch } = await mountMovies('/medias/radarr/films?open=1', {
      ...base,
      'POST /api/medias/radarr/films/1/search': () => ({ body: { ok: true, cmdId: 5 } }),
      'GET /api/medias/radarr/films/command/5': () => ({
        body: {
          id: 5,
          name: 'MoviesSearch',
          status: 'completed',
          message: null,
          queued: null,
          started: null,
          ended: null,
        },
      }),
      'GET /api/medias/radarr/films/1/history': () => ({ body: [] }),
      'GET /api/medias/radarr/films/queue': () => ({ body: [] }),
      'GET /api/medias/radarr/films/1/releases': () => ({
        body: [release('ko', false), release('best', true)],
      }),
      'POST /api/medias/radarr/films/1/grab': () => ({ body: { ok: true } }),
    });
    clickIn('[data-test="movie-search"]');
    await vi.waitFor(
      () => {
        expect(fetch.calls.some((c) => c.url === '/api/medias/radarr/films/1/grab')).toBe(true);
      },
      { timeout: 6_000 },
    );
    await settle();
    expect(fetch.calls.find((c) => c.url === '/api/medias/radarr/films/1/grab')?.body).toEqual({
      guid: 'best',
      indexerId: 4,
    });
    expect(document.querySelector('[data-test="movie-feedback"]')?.textContent).toContain(
      t('media.films.detail.search_grab_started', { indexer: 'Idx', title: 'Release best' }),
    );
  });

  it('renommage en masse : prévisualisation puis RenameMovie pour les films à renommer', async () => {
    const { wrapper, fetch } = await mountMovies(
      '/medias/radarr/films',
      {
        'GET /api/medias/radarr/films/1/rename-preview': () => ({
          body: [{ movieFileId: 1, existingPath: 'a/old.mkv', newPath: 'a/The Matrix (1999).mkv' }],
        }),
        'GET /api/medias/radarr/films/2/rename-preview': () => ({ body: [] }),
        'POST /api/medias/radarr/films/1/rename': () => ({ body: { ok: true, cmdId: 8 } }),
      },
      { moviesView: 'extended' },
    );
    await wrapper.find('[data-test="movies-select-mode"]').trigger('click');
    await settle();
    const rows = wrapper.findAll('.movie-row .media-item__hit');
    await rows[0]?.trigger('click');
    await rows[1]?.trigger('click');
    await wrapper.find('[data-test="bulk-rename"]').trigger('click');
    await settle();
    const changes = document.querySelector('[data-test="bulk-rename-changes"]')?.textContent ?? '';
    expect(changes).toContain('old.mkv');
    expect(changes).toContain('The Matrix (1999).mkv');
    expect(document.body.textContent).toContain(
      t('media.films.bulk.films_correctly_named', { count: 1 }),
    );
    clickIn('[data-test="bulk-rename-go"]');
    await settle();
    expect(
      fetch.calls.filter((c) => c.method === 'POST' && c.url.endsWith('/rename')).map((c) => c.url),
    ).toEqual(['/api/medias/radarr/films/1/rename']);
    expect(wrapper.find('[data-test="movies-banner"]').text()).toBe(
      t('media.films.warnings_bulk_rename_ok', { count: 1 }),
    );
  });

  it('commandes en cours au chargement : bandeau de suivi', async () => {
    const { wrapper } = await mountMovies('/medias/radarr/films', {
      'GET /api/medias/radarr/films/commands/active': () => ({
        body: [
          {
            id: 3,
            name: 'MissingMoviesSearch',
            status: 'started',
            message: null,
            queued: null,
            started: null,
            ended: null,
          },
          {
            id: 4,
            name: 'RssSync',
            status: 'started',
            message: null,
            queued: null,
            started: null,
            ended: null,
          },
        ],
      }),
    });
    expect(wrapper.find('[data-test="movies-banner"]').text()).toBe(
      t('media.films.warnings_cmd_in_progress', {
        label: t('media.films.warnings_cmd_missing_search'),
      }),
    );
  });
});
