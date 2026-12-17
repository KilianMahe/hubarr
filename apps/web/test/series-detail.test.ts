// SPDX-License-Identifier: AGPL-3.0-or-later
// Fiche série (P3a.2) : logique pure (saisons, étiquettes des releases,
// historique, gestionnaire de fichiers) et dialogue monté contre une API
// simulée (lien profond, suivi, épisodes, recherche interactive, renommage,
// fichiers, édition, suppression, page n° 195 et redirection de `?open=`).

import type { Episode, EpisodeFile, SeriesDetail, SeriesRelease } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { defaultDisplayValues } from '@hubarr/shared';
import {
  episodeInfoRows,
  episodeStatus,
  fileRowsOf,
  historyEventLabel,
  monitorRange,
  queuedEpisodes,
  releaseLabels,
  rowChanges,
  seasonGroups,
} from '../src/features/series/series-detail';
import { settle } from './helpers';
import {
  SERIES,
  SONARR_BAZARR_SERVICES,
  SONARR_READER,
  cleanupMounted,
  clickIn,
  hiddenByWrite,
  mountSeries,
  seriesItem,
} from './series-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMounted);

function episode(id: number, overrides: Partial<Episode> = {}): Episode {
  return {
    id,
    seriesId: 2,
    seasonNumber: 1,
    episodeNumber: id,
    title: `Episode ${id}`,
    airDate: '2024-01-01',
    airDateUtc: '2024-01-01T20:00:00.000Z',
    overview: null,
    hasFile: false,
    monitored: true,
    episodeFileId: 0,
    runtime: 50,
    ...overrides,
  };
}

function file(id: number, overrides: Partial<EpisodeFile> = {}): EpisodeFile {
  return {
    id,
    seriesId: 2,
    seasonNumber: 1,
    relativePath: `Season 01/E${id}.mkv`,
    path: null,
    size: 1_073_741_824,
    dateAdded: null,
    quality: { id: 3, name: 'WEBDL-1080p' },
    qualityVersion: 1,
    languages: [{ id: 2, name: 'French' }],
    releaseGroup: 'GRP',
    releaseType: 'singleEpisode',
    indexerFlags: 0,
    customFormats: [],
    customFormatScore: 15,
    mediaInfo: null,
    ...overrides,
  };
}

function release(overrides: Partial<SeriesRelease> = {}): SeriesRelease {
  return {
    guid: 'g1',
    indexerId: 1,
    title: 'Severance.S01.1080p',
    indexer: 'Idx',
    quality: 'WEBDL-1080p',
    sizeMb: 2048,
    seeders: 12,
    leechers: 1,
    protocol: 'torrent',
    age: 3,
    approved: true,
    rejections: [],
    customFormatScore: 0,
    scoreDetails: [],
    customFormats: [],
    languages: ['English'],
    infoUrl: null,
    fullSeason: true,
    episodeRequested: true,
    seasonNumber: 1,
    episodeNumbers: [],
    mappedSeasonNumber: null,
    mappedEpisodeNumbers: [],
    releaseGroup: 'GRP',
    ...overrides,
  };
}

describe('logique de la fiche', () => {
  it('état d’un épisode : présent, manquant, à venir, non suivi', () => {
    const now = Date.parse('2024-06-01T00:00:00Z');
    expect(episodeStatus(episode(1, { hasFile: true }), now)).toBe('downloaded');
    expect(episodeStatus(episode(2), now)).toBe('missing');
    expect(episodeStatus(episode(3, { airDateUtc: '2024-07-01T20:00:00Z' }), now)).toBe('upcoming');
    expect(episodeStatus(episode(4, { airDateUtc: null }), now)).toBe('upcoming');
    expect(episodeStatus(episode(5, { monitored: false }), now)).toBe('unmonitored');
    // Dans la file de Sonarr : en téléchargement, même non suivi ou à venir.
    expect(episodeStatus(episode(6), now, true)).toBe('downloading');
    expect(episodeStatus(episode(7, { monitored: false }), now, true)).toBe('downloading');
    expect(episodeStatus(episode(8, { hasFile: true }), now, true)).toBe('downloaded');
  });

  it('épisodes en file : ceux de la série, progression la plus avancée', () => {
    const item = (seriesId: number, episodeId: number | null, size: number, sizeleft: number) => ({
      seriesId,
      episodeId,
      size,
      sizeleft,
    });
    const queued = queuedEpisodes(
      [
        item(2, 1, 100, 58),
        item(2, 1, 100, 10),
        item(2, 2, 0, 0),
        item(3, 4, 100, 0),
        item(2, null, 1, 0),
      ],
      2,
    );
    expect([...queued]).toEqual([
      [1, 90],
      [2, null],
    ]);
  });

  it('saisons : la plus récente d’abord, progression et suivi', () => {
    const groups = seasonGroups([
      episode(1, { hasFile: true }),
      episode(2),
      episode(3, { seasonNumber: 2, monitored: false }),
    ]);
    expect(
      groups.map((group) => [group.seasonNumber, group.files, group.total, group.monitored]),
    ).toEqual([
      [2, 0, 1, false],
      [1, 1, 2, true],
    ]);
    expect(groups[1]?.percent).toBe(50);
  });

  it('épisodes d’une saison : le dernier en premier, spéciaux compris (V20)', () => {
    const groups = seasonGroups([
      episode(1, { episodeNumber: 1 }),
      episode(2, { episodeNumber: 3 }),
      episode(3, { episodeNumber: 2 }),
      episode(4, { seasonNumber: 0, episodeNumber: 1 }),
      episode(5, { seasonNumber: 0, episodeNumber: 2 }),
    ]);
    expect(groups.map((group) => group.episodes.map((item) => item.episodeNumber))).toEqual([
      [3, 2, 1],
      [2, 1],
    ]);
  });

  it('plage de suivi au Maj+clic', () => {
    expect(monitorRange([1, 2, 3, 4], 1, 3)).toEqual([1, 2, 3]);
    expect(monitorRange([1, 2, 3, 4], 4, 2)).toEqual([2, 3, 4]);
    expect(monitorRange([1, 2, 3, 4], null, 2)).toEqual([2]);
  });

  it('étiquettes des releases : pack, épisodes, numérotation TVDB', () => {
    const labels = releaseLabels(t, [
      release(),
      release({ guid: 'g2', fullSeason: false, episodeNumbers: [2, 3] }),
      release({
        guid: 'g3',
        fullSeason: false,
        episodeNumbers: [1],
        mappedSeasonNumber: 2,
        mappedEpisodeNumbers: [5, 6, 7, 8],
      }),
    ]);
    expect(labels).toEqual({
      g1: t('media.label.season_prefix', { number: 1 }),
      g2: '1x2, 1x3',
      g3: '1x1 · TVDB 2x5-8',
    });
  });

  it('évènements de Sonarr v4 traduits, inconnus rendus tels quels', () => {
    expect(historyEventLabel(t, 'downloadFolderImported')).toBe(
      t('media.series_history.event_imported'),
    );
    expect(historyEventLabel(t, 'weird')).toBe('weird');
  });

  it('informations d’un épisode : chemin complet, médias, formats signés', () => {
    const rows = episodeInfoRows(
      file(10, {
        path: '/tv/Severance/Season 01/E10.mkv',
        qualityVersion: 2,
        customFormats: ['FR'],
        customFormatScore: -20,
        dateAdded: '2024-01-02T10:00:00Z',
        mediaInfo: {
          videoCodec: 'x265',
          videoBitDepth: 10,
          videoDynamicRange: 'HDR',
          videoFps: 23.976,
          resolution: '1920x1080',
          runTime: '52:10',
          scanType: null,
          audioCodec: 'EAC3',
          audioChannels: 5.1,
          audioLanguages: 'French / English',
          subtitles: 'French',
        },
      }),
    );
    const byKey = new Map(rows.map((row) => [row.key, row]));
    expect(rows[0]).toEqual({ key: 'path', text: '/tv/Severance/Season 01/E10.mkv' });
    expect(byKey.get('quality')?.chips).toEqual(['WEBDL-1080p v2']);
    expect(byKey.get('video')?.text).toBe('x265 · 1920x1080 · 24fps · 10bit · HDR');
    expect(byKey.get('audio')?.text).toBe('EAC3 · 5.1ch');
    expect(byKey.get('languages')?.chips).toEqual(['French']);
    expect(byKey.get('formats')).toEqual({ key: 'formats', chips: ['FR'], score: -20 });
    expect(byKey.get('size')?.bytes).toBe(1_073_741_824);
    expect(byKey.get('added')?.text).toBe('2024-01-02T10:00:00Z');
    // Sans chemin absolu : le chemin relatif ; sans infos média : pas de ligne vidéo.
    const minimal = episodeInfoRows(file(11, { customFormatScore: 0, languages: [] }));
    expect(minimal.map((row) => row.key)).toEqual(['path', 'quality', 'size', 'group']);
    expect(minimal[0]?.text).toBe('Season 01/E11.mkv');
  });

  it('gestionnaire : métadonnées et réattribution distinguées ; saison sans épisode refusée', () => {
    const episodes = [episode(1, { hasFile: true, episodeFileId: 10 }), episode(2)];
    const [original] = fileRowsOf([file(10)], episodes);
    if (original === undefined) throw new Error('ligne absente');
    expect(original.episodeNumber).toBe(1);
    expect(rowChanges(original, { ...original }, episodes)).toEqual({
      update: null,
      reassign: null,
    });
    expect(
      rowChanges(original, { ...original, releaseGroup: 'NEW', episodeNumber: 2 }, episodes),
    ).toEqual({ update: { fileId: 10, releaseGroup: 'NEW' }, reassign: { episodeId: 2 } });
    expect(
      rowChanges(original, { ...original, seasonNumber: 2, episodeNumber: null }, episodes)
        .reassign,
    ).toBe('missing');
  });
});

// ── Dialogue monté ──────────────────────────────────────────────────────────

function detailOf(overrides: Partial<SeriesDetail> = {}): SeriesDetail {
  return {
    ...seriesItem(2, { title: 'Severance', network: 'Apple TV+' }),
    tmdbId: null,
    imdbId: null,
    fanart: null,
    banner: null,
    certification: 'TV-MA',
    airTime: null,
    path: '/tv/Severance',
    rootFolderPath: '/tv',
    seasonFolder: true,
    monitorNewItems: 'all',
    ratings: 8.7,
    seasons: [],
    firstAired: null,
    previousAiring: null,
    ...overrides,
  };
}

const EPISODES = [
  episode(1, { hasFile: true, episodeFileId: 10 }),
  episode(2),
  episode(3, { seasonNumber: 2 }),
];

function detailRoutes(overrides: Parameters<typeof mountSeries>[1] = {}) {
  return {
    'GET /api/medias/sonarr/series/2/info': () => ({ body: detailOf() }),
    'GET /api/medias/sonarr/series/2/episodes': () => ({ body: EPISODES }),
    'GET /api/medias/sonarr/series/2/files': () => ({ body: [file(10)] }),
    ...overrides,
  };
}

describe('Fiche série', () => {
  it('un clic sur une carte ouvre la page de la série ; saisons et épisodes', async () => {
    const { wrapper, router } = await mountSeries('/medias/sonarr/series', detailRoutes());
    await wrapper.findAll('.poster-card__hit')[1]?.trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('sonarr-series');
    expect(router.currentRoute.value.params.id).toBe('2');
    const dialog = document.querySelector('[data-test="series-detail"]');
    expect(dialog?.textContent).toContain('Severance');
    expect(dialog?.textContent).toContain('Apple TV+');
    // Saison 2 ouverte (la plus récente) : un épisode.
    expect(document.querySelectorAll('[data-test="episode-row"]')).toHaveLength(1);
    expect(dialog?.textContent).toContain(t('media.series.detail.season_tpl', { n: 1 }));
  });

  it('onglets : Saisons, Fichiers, Historique, Réglages ; sans TMDB, pas de Distribution', async () => {
    const { router } = await mountSeries(
      '/medias/sonarr/series/2',
      detailRoutes({ 'GET /api/medias/sonarr/series/2/history': () => ({ body: [] }) }),
    );
    expect(
      [...document.querySelectorAll('[data-test^="detail-tab-"]')].map((tab) =>
        tab.getAttribute('data-test'),
      ),
    ).toEqual([
      'detail-tab-saisons',
      'detail-tab-fichiers',
      'detail-tab-historique',
      'detail-tab-reglages',
    ]);
    clickIn('[data-test="detail-tab-fichiers"]');
    await settle();
    expect(router.currentRoute.value.query).toEqual({ onglet: 'fichiers' });
    expect(document.querySelector('[data-test="series-files-tab"]')).not.toBeNull();
    clickIn('[data-test="detail-tab-historique"]');
    await settle();
    expect(document.querySelector('[data-test="series-history"]')?.textContent).toContain(
      t('media.series.detail.no_history'),
    );
  });

  it('un épisode dans la file de Sonarr est « en téléchargement », pas manquant', async () => {
    let queue: unknown[] = [
      { seriesId: 2, episodeId: 3, size: 100, sizeleft: 58 },
      { seriesId: 9, episodeId: 2, size: 100, sizeleft: 0 },
    ].map((item, index) => ({
      id: index + 1,
      seriesTitle: 'Severance',
      episode: 'S02E01',
      status: 'downloading',
      trackedStatus: 'ok',
      trackedState: 'downloading',
      quality: 'WEBDL-1080p',
      protocol: 'torrent',
      eta: null,
      indexer: null,
      downloadId: null,
      outputPath: null,
      downloadClient: null,
      statusMessages: [],
      infoUrl: null,
      ...item,
    }));
    let episodesRead = 0;
    const { queryClient } = await mountSeries(
      '/medias/sonarr/series/2',
      detailRoutes({
        'GET /api/medias/sonarr/series/queue': () => ({ body: queue }),
        'GET /api/medias/sonarr/series/2/episodes': () => {
          episodesRead += 1;
          return { body: EPISODES };
        },
      }),
    );
    const status = () => document.querySelector('[data-test="episode-row"] .episode__status');
    expect(status()?.textContent.trim()).toBe(
      t('media.series_detail.episode.status_downloading_progress', { progress: 42 }),
    );
    expect(status()?.classList.contains('text-primary')).toBe(true);
    // Sorti de la file (importé) : les épisodes sont relus.
    const before = episodesRead;
    queue = [];
    await queryClient.invalidateQueries({ queryKey: ['sonarr', 'sonarr', 'queue'] });
    await settle();
    expect(episodesRead).toBeGreaterThan(before);
    expect(status()?.textContent.trim()).toBe(t('media.series_detail.episode.status_missing'));
  });

  it('mobile : barre d’actions fixe (recherche, suivi), le reste dans « Plus »', async () => {
    const happy = (window as unknown as { happyDOM: { setViewport(size: object): void } }).happyDOM;
    const width = window.innerWidth;
    happy.setViewport({ width: 412, height: 900 });
    try {
      await mountSeries('/medias/sonarr/series/2', detailRoutes());
      const bar = document.querySelector('[data-test="action-bar"]');
      for (const id of ['series-monitor', 'series-search-missing'])
        expect(bar?.querySelector(`[data-test="${id}"]`), id).not.toBeNull();
      expect(document.querySelector('[data-test="series-edit-open"]')).toBeNull();
      clickIn('[data-test="action-bar-more"]');
      await settle();
      for (const id of ['series-refresh', 'series-rename-open', 'series-files-open'])
        expect(document.querySelector(`[data-test="${id}"]`), id).not.toBeNull();
      expect(document.querySelector('[data-test="series-edit-open"]')).not.toBeNull();
      expect(document.querySelectorAll('[data-test="series-search-missing"]')).toHaveLength(1);
    } finally {
      happy.setViewport({ width, height: 900 });
    }
  });

  it('« Me notifier des sorties » : état lu, suivi puis retrait, compte en lecture seule (#458)', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series/2',
      detailRoutes({
        'GET /api/profil/suivis/etat': () => ({
          body: { following: false, recipients: { devices: 0, channels: 0 } },
        }),
        'POST /api/profil/suivis/add': () => ({
          body: { following: true, recipients: { devices: 0, channels: 0 } },
        }),
        'POST /api/profil/suivis/remove': () => ({
          body: { following: false, recipients: { devices: 0, channels: 0 } },
        }),
      }),
      {},
      SONARR_READER,
    );
    const state = fetch.calls.find((call) => call.url.includes('/api/profil/suivis/etat'));
    expect(state?.url).toContain('kind=series');
    expect(state?.url).toContain('slug=sonarr');
    expect(state?.url).toContain('itemId=2');
    const button = () => document.querySelector('[data-test="import-follow"]');
    expect(button()?.getAttribute('aria-label')).toBe(t('media.import_follow.follow'));
    expect(button()?.getAttribute('aria-pressed')).toBe('false');
    clickIn('[data-test="import-follow"]');
    await settle();
    const add = fetch.calls.find((call) => call.url.endsWith('/api/profil/suivis/add'));
    expect(add?.body).toEqual({ kind: 'series', slug: 'sonarr', itemId: 2, title: 'Severance' });
    expect(add?.headers['x-csrf-token']).toBe('csrf-1');
    expect(button()?.getAttribute('aria-label')).toBe(t('media.import_follow.unfollow'));
    expect(button()?.getAttribute('aria-pressed')).toBe('true');
    // Aucun appareil abonné : le message invite à les activer dans le Profil.
    expect(document.body.textContent).toContain(t('media.import_follow.no_device'));
    expect(document.body.textContent).not.toContain(t('media.import_follow.no_recipient_admin'));
    clickIn('[data-test="import-follow"]');
    await settle();
    expect(
      fetch.calls.find((call) => call.url.endsWith('/api/profil/suivis/remove'))?.body,
    ).toEqual({ kind: 'series', slug: 'sonarr', itemId: 2 });
    expect(button()?.getAttribute('aria-pressed')).toBe('false');
  });

  it('« Me notifier des sorties » : un canal suffit pour un admin, sinon rappel des canaux (#504)', async () => {
    let channels = 1;
    await mountSeries(
      '/medias/sonarr/series/2',
      detailRoutes({
        'GET /api/profil/suivis/etat': () => ({
          body: { following: false, recipients: { devices: 0, channels } },
        }),
        'POST /api/profil/suivis/add': () => ({
          body: { following: true, recipients: { devices: 0, channels } },
        }),
        'POST /api/profil/suivis/remove': () => ({
          body: { following: false, recipients: { devices: 0, channels } },
        }),
      }),
    );
    // Canal ntfy actif : suivi confirmé, sans rappel.
    clickIn('[data-test="import-follow"]');
    await settle();
    expect(document.body.textContent).toContain(t('media.import_follow.followed'));
    expect(document.body.textContent).not.toContain(t('media.import_follow.no_device'));
    // Ni appareil ni canal : rappel du Profil et des canaux des Paramètres.
    channels = 0;
    clickIn('[data-test="import-follow"]');
    await settle();
    clickIn('[data-test="import-follow"]');
    await settle();
    expect(document.body.textContent).toContain(t('media.import_follow.no_recipient_admin'));
  });

  it('page n° 195 : `/medias/:slug/series/:id` est la fiche (D130)', async () => {
    const { router } = await mountSeries('/medias/sonarr/series/2', detailRoutes());
    expect(router.currentRoute.value.name).toBe('sonarr-series');
    expect(document.querySelector('[data-test="series-title"]')?.textContent).toContain(
      'Severance',
    );
  });

  it('un clic sur un épisode ouvre ses informations, avec le chemin du fichier', async () => {
    await mountSeries(
      '/medias/sonarr/series/2',
      detailRoutes({
        'GET /api/medias/sonarr/series/2/episodes': () => ({
          body: [
            episode(1, {
              seasonNumber: 2,
              hasFile: true,
              episodeFileId: 10,
              overview: 'Mark découvre la vérité.',
            }),
          ],
        }),
        'GET /api/medias/sonarr/series/2/files': () => ({
          body: [file(10, { path: '/tv/Severance/Season 02/S02E01.mkv' })],
        }),
        // Historique de l'épisode : page de la release de son fichier (#407).
        'GET /api/medias/sonarr/series/2/history': (call) => ({
          body: call.url.includes('episodeId=1')
            ? [
                {
                  id: 5,
                  seriesId: 2,
                  episodeId: 1,
                  eventType: 'grabbed',
                  date: '2026-11-20T09:00:00Z',
                  quality: null,
                  sourceTitle: null,
                  episode: null,
                  series: null,
                  indexer: 'Idx',
                  releaseTitle: null,
                  importedPath: null,
                  downloadClient: null,
                  protocol: null,
                  reason: null,
                  downloadId: 'ABC',
                  infoUrl: 'https://idx.test/t/5',
                },
              ]
            : [],
        }),
      }),
    );
    expect(document.querySelector('[data-test="episode-info"]')).toBeNull();
    clickIn('[data-test="episode-open"]');
    await settle();
    const info = document.querySelector('[data-test="episode-info"]');
    expect(info?.textContent).toContain('Mark découvre la vérité.');
    expect(document.querySelector('[data-test="episode-info-path"]')?.textContent).toContain(
      '/tv/Severance/Season 02/S02E01.mkv',
    );
    expect(document.querySelector('[data-test="episode-info-quality"]')?.textContent).toContain(
      'WEBDL-1080p',
    );
    const release = document.querySelector<HTMLAnchorElement>(
      '[data-test="episode-info-release"] a',
    );
    expect(release?.href).toBe('https://idx.test/t/5');
    expect(release?.textContent).toContain('Idx');
    expect(release?.rel).toBe('noopener noreferrer');
  });

  it('suivi de la série, puis d’une saison, avec le jeton CSRF', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series?open=2',
      detailRoutes({
        'POST /api/medias/sonarr/series/2/monitor': () => ({
          body: { ok: true, monitored: false },
        }),
        'POST /api/medias/sonarr/series/season/monitor': () => ({ body: { ok: true } }),
      }),
    );
    clickIn('[data-test="series-monitor"]');
    await settle();
    const monitor = fetch.calls.find((call) => call.url.endsWith('/2/monitor'));
    expect(monitor?.body).toEqual({ monitored: false });
    expect(monitor?.headers['x-csrf-token']).toBe('csrf-1');
    clickIn('[data-test="season-monitor"]');
    await settle();
    expect(fetch.calls.find((call) => call.url.endsWith('/season/monitor'))?.body).toEqual({
      seriesId: 2,
      seasonNumber: 2,
      monitored: false,
    });
  });

  it('rechercher les manquants : rien à chercher → message traduit', async () => {
    await mountSeries(
      '/medias/sonarr/series?open=2',
      detailRoutes({
        'POST /api/medias/sonarr/series/2/search': () => ({
          body: { ok: true, cmdId: null, count: 0 },
        }),
      }),
    );
    clickIn('[data-test="series-search-missing"]');
    await settle();
    expect(document.querySelector('[data-test="series-detail-banner"]')?.textContent).toContain(
      t('media.api.no_missing_episodes'),
    );
  });

  it('recherche interactive d’une saison : étiquettes, grab avec le jeton CSRF', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series?open=2',
      detailRoutes({
        'GET /api/medias/sonarr/series/2/season/2/releases': () => ({ body: [release()] }),
        'POST /api/medias/sonarr/series/release/grab': () => ({ body: { ok: true } }),
      }),
    );
    clickIn('[data-test="season-menu"]');
    await settle();
    clickIn('[data-test="season-interactive"]');
    await settle();
    expect(document.querySelector('[data-test="release-label"]')?.textContent).toContain(
      t('media.label.season_prefix', { number: 1 }),
    );
    clickIn('[data-test="release-row"] button');
    await settle();
    const grab = fetch.calls.find((call) => call.url.endsWith('/release/grab'));
    expect(grab?.body).toEqual({ guid: 'g1', indexerId: 1 });
    expect(document.querySelector('[data-test="series-detail-banner"]')?.textContent).toContain(
      t('media.series.detail.download_started'),
    );
    clickIn('[data-test="series-panel-back"]');
    await settle();
    expect(document.querySelector('[data-test="series-seasons"]')).not.toBeNull();
  });

  it('renommage de la série : propositions cochées, `RenameFiles` suivi jusqu’au bilan', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series?open=2',
      detailRoutes({
        'GET /api/medias/sonarr/series/2/rename': () => ({
          body: [
            {
              episodeFileId: 10,
              seasonNumber: 1,
              episodeNumbers: [1],
              existingPath: 'a.mkv',
              newPath: 'b.mkv',
            },
          ],
        }),
        'POST /api/medias/sonarr/series/2/rename': () => ({ body: { ok: true, cmdId: 5 } }),
        'GET /api/medias/sonarr/series/command/5': () => ({
          body: {
            id: 5,
            name: 'RenameFiles',
            status: 'completed',
            message: null,
            queued: null,
            started: null,
            ended: null,
          },
        }),
      }),
    );
    clickIn('[data-test="series-rename-open"]');
    await settle();
    expect(document.querySelector('[data-test="series-rename"]')?.textContent).toContain('S01E01');
    clickIn('[data-test="series-rename-go"]');
    await new Promise((resolve) => setTimeout(resolve, 2_200));
    await settle();
    expect(
      fetch.calls.find((call) => call.method === 'POST' && call.url.endsWith('/2/rename'))?.body,
    ).toEqual({
      fileIds: [10],
    });
    expect(document.querySelector('[data-test="series-rename-feedback"]')?.textContent).toContain(
      t('media.series.detail.rename_done_tpl', { count: 1 }),
    );
  });

  it('édition : changements envoyés, fiche mise à jour', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series?open=2',
      detailRoutes({
        'GET /api/medias/sonarr/sonarr/quality-profiles': () => ({ body: [{ id: 1, name: 'HD' }] }),
        'GET /api/medias/sonarr/sonarr/root-folders': () => ({ body: [] }),
        'GET /api/medias/sonarr/sonarr/tags-json': () => ({ body: [] }),
        'POST /api/medias/sonarr/series/2/edit': () => ({
          body: { ok: true, series: detailOf({ seasonFolder: false }) },
        }),
      }),
    );
    clickIn('[data-test="detail-tab-reglages"]');
    await settle();
    clickIn('[data-test="series-edit-save"]');
    await settle();
    expect(fetch.calls.find((call) => call.url.endsWith('/2/edit'))?.body).toEqual({
      monitored: true,
      monitorNewItems: 'all',
      seasonFolder: true,
      qualityProfileId: 1,
      seriesType: 'standard',
      path: '/tv/Severance',
      tags: [],
    });
    expect(document.querySelector('[data-test="series-detail-banner"]')?.textContent).toContain(
      t('media.series.detail.series_updated'),
    );
  });

  it('retirer de Sonarr : confirmation, fiche fermée, bannière et bibliothèque relue', async () => {
    const { wrapper, router, fetch } = await mountSeries(
      '/medias/sonarr/series?open=2',
      detailRoutes({
        'POST /api/medias/sonarr/series/2/delete': () => ({ body: { ok: true } }),
      }),
    );
    // Suppression dans l'onglet Réglages (plan des écarts C1).
    clickIn('[data-test="detail-tab-reglages"]');
    await settle();
    clickIn('[data-test="series-delete"]');
    await settle();
    clickIn('[data-test="bulk-delete-files"] input');
    clickIn('[data-test="bulk-delete-confirm"]');
    await settle();
    expect(fetch.calls.find((call) => call.url.endsWith('/2/delete'))?.body).toEqual({
      deleteFiles: true,
      addImportExclusion: false,
    });
    expect(router.currentRoute.value.query.open).toBeUndefined();
    expect(wrapper.find('[data-test="series-banner"]').text()).toBe(
      t('media.series.warnings.delete_ok_tpl', { count: 1 }),
    );
  });

  it('série inconnue : message « Série introuvable »', async () => {
    await mountSeries(
      '/medias/sonarr/series?open=2',
      detailRoutes({
        'GET /api/medias/sonarr/series/2/info': () => ({
          status: 404,
          body: { code: 'NOT_FOUND' },
        }),
      }),
    );
    expect(document.querySelector('[data-test="series-detail"]')?.textContent).toContain(
      t('media.api.series_not_found'),
    );
  });

  it('l’ancien lien `?open=` mène à la page ; « Retour » ramène à la bibliothèque', async () => {
    const { router } = await mountSeries('/medias/sonarr/series?open=2', detailRoutes());
    expect(router.currentRoute.value.name).toBe('sonarr-series');
    expect(router.currentRoute.value.params.id).toBe('2');
    clickIn('[data-test="series-detail-close"]');
    await settle();
    expect(router.currentRoute.value.name).toBe('sonarr');
    expect(document.body.textContent).toContain(SERIES[0]?.title ?? '');
  });
});

describe('Fiche série avec Bazarr (lot 33)', () => {
  const lang = (code: string) => ({ lang: code, hi: false, forced: false });
  const subtitleRoutes = (tracked = true) =>
    detailRoutes({
      'GET /api/bazarr/subtitles/series/2': () => ({
        body: {
          tracked,
          episodes: {
            '1': { present: [lang('en')], missing: [{ lang: 'fr', hi: true, forced: false }] },
            '2': { present: [lang('en'), lang('fr')], missing: [] },
          },
        },
      }),
      'GET /api/bazarr/search/episode/1': () => ({
        body: {
          results: [
            {
              provider: 'opensubtitles',
              language: 'fr',
              hi: true,
              forced: false,
              originalFormat: false,
              score: 90,
              release: 'Severance.S01E01',
              uploader: null,
              subtitle: 'tok',
            },
          ],
        },
      }),
      'POST /api/bazarr/download/episode': () => ({ body: { ok: true } }),
    });
  const openSeason1 = async () => {
    clickIn('[data-season="1"] .season__toggle');
    await settle();
  };

  it('langues par épisode ; recherche d’un sous-titre manquant, téléchargé avec la série', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series/2',
      subtitleRoutes(),
      {},
      undefined,
      { services: SONARR_BAZARR_SERVICES },
    );
    await openSeason1();
    const rows = [...document.querySelectorAll('[data-test="episode-row"]')];
    const rowOf = (code: string) => rows.find((row) => row.textContent.includes(code));
    const first = rowOf('E01');
    expect(first?.querySelector('[data-test="subtitle-lang-present"]')?.textContent).toBe('EN');
    expect(first?.querySelector('[data-test="subtitle-lang-missing"]')?.textContent).toBe('FR HI');
    // Épisode complet : pastilles sans bouton de recherche.
    const second = rowOf('E02');
    expect(second?.querySelectorAll('[data-test="subtitle-lang-present"]')).toHaveLength(2);
    expect(second?.querySelector('[data-test="episode-subtitle-search"]')).toBeNull();

    first?.querySelector<HTMLElement>('[data-test="episode-subtitle-search"]')?.click();
    await settle();
    clickIn('[data-test="bazarr-download"]');
    await settle();
    const download = fetch.calls.find((call) => call.url.endsWith('/api/bazarr/download/episode'));
    expect(download?.body).toMatchObject({ seriesId: 2, episodeId: 1, provider: 'opensubtitles' });
    expect(download?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('série non suivie par Bazarr, ou Bazarr absent : ni pastilles ni recherche', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series/2',
      subtitleRoutes(false),
      {},
      undefined,
      {
        services: SONARR_BAZARR_SERVICES,
      },
    );
    await openSeason1();
    expect(document.querySelector('[data-test="subtitle-langs"]')).toBeNull();
    expect(document.querySelector('[data-test="episode-subtitle-search"]')).toBeNull();
    cleanupMounted();
    const second = await mountSeries('/medias/sonarr/series/2', subtitleRoutes());
    await openSeason1();
    expect(document.querySelector('[data-test="subtitle-langs"]')).toBeNull();
    expect(second.fetch.calls.some((call) => call.url.includes('/api/bazarr/'))).toBe(false);
    expect(fetch.calls.some((call) => call.url.includes('/api/bazarr/subtitles/series/2'))).toBe(
      true,
    );
  });

  it('option « Badges de sous-titres » désactivée : aucun badge dans la bibliothèque', async () => {
    const statuses = { state: 'ready', items: { '2': { state: 'missing', count: 3 } } };
    const library = (preferences: ReturnType<typeof defaultDisplayValues>) =>
      mountSeries(
        '/medias/sonarr/series',
        { 'GET /api/bazarr/status/series': () => ({ body: statuses }) },
        {},
        undefined,
        { services: SONARR_BAZARR_SERVICES, preferences },
      );
    const on = await library(defaultDisplayValues());
    expect(document.querySelectorAll('[data-test="subtitle-badge"]')).toHaveLength(1);
    cleanupMounted();
    const off = await library({ ...defaultDisplayValues(), display_subtitle_badges: '0' });
    expect(document.querySelectorAll('[data-test="subtitle-badge"]')).toHaveLength(0);
    expect(off.fetch.calls.some((call) => call.url.includes('/api/bazarr/status'))).toBe(false);
    expect(on.fetch.calls.some((call) => call.url.includes('/api/bazarr/status'))).toBe(true);
  });
});

describe('Fiche série en lecture seule (droit de lecture sur l’instance)', () => {
  it('suivi affiché sans être modifiable ; recherches, fichiers, renommage et suppression masqués', async () => {
    await mountSeries('/medias/sonarr/series/2', detailRoutes(), {}, SONARR_READER);
    const $ = (id: string) => document.querySelector(`[data-test="${id}"]`);
    expect($('read-only-chip')).toBeNull();
    for (const id of [
      'series-monitor',
      'series-search-missing',
      'series-refresh',
      'season-search',
      'episode-search',
      'episode-interactive',
    ])
      expect(hiddenByWrite($(id)), id).toBe(true);
    // Suivi de la saison et de l'épisode : visible, non modifiable.
    expect($('season-monitor')?.hasAttribute('disabled')).toBe(true);
    expect($('episode-monitor')?.hasAttribute('disabled')).toBe(true);
    // Menu de la saison : l'historique seul.
    clickIn('[data-test="season-menu"]');
    await settle();
    expect(hiddenByWrite($('season-history'))).toBe(false);
    for (const id of ['season-interactive', 'season-files', 'season-rename'])
      expect(hiddenByWrite($(id)), id).toBe(true);
    // Pas d'onglet Réglages (#415).
    expect($('detail-tab-reglages')).toBeNull();
  });

  it('onglet Fichiers : la liste en texte, sans case, suppression ni enregistrement (#415)', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series/2?onglet=fichiers',
      detailRoutes({
        'GET /api/medias/sonarr/series/quality-definitions': () => ({
          body: [{ id: 3, name: 'WEBDL-1080p' }],
        }),
      }),
      {},
      SONARR_READER,
    );
    const tab = document.querySelector('[data-test="series-files-tab"]');
    expect(hiddenByWrite(tab)).toBe(false);
    const rows = document.querySelectorAll('[data-test="series-file-row"]');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.textContent).toContain('WEBDL-1080p');
    expect(rows[0]?.querySelector('button, input')).toBeNull();
    expect(document.querySelector('[data-test="series-file-delete"]')).toBeNull();
    expect(document.querySelector('[data-test="series-files-save"]')).toBeNull();
    expect(fetch.calls.some((call) => call.method !== 'GET')).toBe(false);
  });

  it('adresse directe vers Réglages : onglet par défaut, sans configuration lue (#415)', async () => {
    const { fetch } = await mountSeries(
      '/medias/sonarr/series/2?onglet=reglages',
      detailRoutes(),
      {},
      SONARR_READER,
    );
    expect(document.querySelector('[data-test="series-settings"]')).toBeNull();
    expect(
      document.querySelector('[data-test="detail-tab-saisons"]')?.getAttribute('aria-selected'),
    ).toBe('true');
    expect(fetch.calls.some((call) => call.url.endsWith('/config'))).toBe(false);
  });
});
