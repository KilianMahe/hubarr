// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Sonarr (P3a.3) : logique de la file d'attente (séries sorties) et vues
// montées (file et ses actions par ligne, manquants, cutoff, historique, liste
// de blocage, système).

import type { SeriesQueueItem } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { seriesLeftQueue } from '../src/features/series/series-queue';
import { settle } from './helpers';
import { cleanupMounted, clickIn, mountSeries, release } from './series-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMounted);

function queueItem(id: number, overrides: Partial<SeriesQueueItem> = {}): SeriesQueueItem {
  return {
    id,
    seriesId: 2,
    episodeId: 20 + id,
    seriesTitle: 'Severance',
    episode: `S01E0${id} — Episode`,
    size: 1_000,
    sizeleft: 250,
    status: 'downloading',
    trackedStatus: 'ok',
    trackedState: 'downloading',
    quality: 'WEBDL-1080p',
    protocol: 'torrent',
    eta: null,
    indexer: null,
    downloadId: `hash${id}`,
    outputPath: `/dl/${id}`,
    downloadClient: null,
    statusMessages: [],
    infoUrl: null,
    ...overrides,
  };
}

describe('logique de la file', () => {
  it('séries sorties de la file', () => {
    expect(seriesLeftQueue(new Set([1, 2]), [queueItem(1, { seriesId: 2 })])).toEqual([1]);
  });
});

describe('File d’attente', () => {
  it('éléments sans action groupée ; « Gérer l’import » sur chaque ligne ouvre la gestion', async () => {
    const { wrapper } = await mountSeries('/medias/sonarr/series', {
      'GET /api/medias/sonarr/series/queue': () => ({
        body: [
          queueItem(1),
          queueItem(2, {
            trackedStatus: 'warning',
            statusMessages: [{ title: 'E02.mkv', messages: ['No match'] }],
          }),
        ],
      }),
      'GET /api/medias/sonarr/series/queue/1/manual-import': () => ({ body: { files: [] } }),
    });
    expect(wrapper.find('[data-test="series-queue-count"]').text()).toBe('2');
    await wrapper.find('[data-test="series-queue-toggle"]').trigger('click');
    expect(wrapper.findAll('[data-test="series-queue-row"]')).toHaveLength(2);
    // Plus d'import ni de nettoyage groupés.
    expect(wrapper.find('[data-test="series-queue-warnings"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="series-queue-import"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="series-queue-clean"]').exists()).toBe(false);
    // Gestion de l'import sur toutes les lignes, y compris sans problème.
    const manage = wrapper.findAll('[data-test="queue-row-manage"]');
    expect(manage).toHaveLength(2);
    await manage[0]?.trigger('click');
    await settle();
    expect(document.querySelector('[data-test="queue-manage"]')).not.toBeNull();
  });

  it('torrent sans source : motif affiché, fichiers non demandés à Sonarr', async () => {
    const reason = 'The download is stalled with no connections';
    const { wrapper, fetch } = await mountSeries('/medias/sonarr/series/file-attente', {
      'GET /api/medias/sonarr/series/queue': () => ({
        body: [
          queueItem(1, { status: 'warning', statusMessages: [{ title: '', messages: [reason] }] }),
        ],
      }),
    });
    expect(wrapper.get('[data-test="series-queue-row"]').text()).toContain(reason);
    await wrapper.get('[data-test="queue-row-manage"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="queue-manage-reasons"]')?.textContent).toContain(
      reason,
    );
    expect(
      document.querySelector('[data-test="queue-manage-unfinished"]')?.textContent.trim(),
    ).toBe(t('dashboard.queue.manage.not_downloaded'));
    expect(document.querySelector('[data-test="queue-manage-preview-error"]')).toBeNull();
    expect(
      document.querySelector<HTMLButtonElement>('[data-test="queue-manage-import"]')?.disabled,
    ).toBe(true);
    expect(fetch.calls.some((call) => call.url.endsWith('/manual-import'))).toBe(false);
  });

  it('onglet « File d’attente » (V18) : dépliée, fiche de la série, actualiser et scanner en un bouton', async () => {
    const { wrapper, fetch } = await mountSeries('/medias/sonarr/series/file-attente', {
      'GET /api/medias/sonarr/series/queue': () => ({ body: [queueItem(1)] }),
      'POST /api/medias/sonarr/series/2/refresh': () => ({ body: { ok: true, cmdId: 5 } }),
    });
    expect(wrapper.find('[data-test="series-queue-toggle"]').exists()).toBe(false);
    expect(wrapper.findAll('[data-test="series-queue-row"]')).toHaveLength(1);
    expect(wrapper.get('[data-test="series-queue-open"]').attributes('href')).toBe(
      '/medias/sonarr/series/2',
    );
    await wrapper.get('[data-test="queue-refresh-scan"]').trigger('click');
    await settle();
    const posts = fetch.calls.filter((call) => call.method === 'POST').map((call) => call.url);
    expect(posts).toContain('/api/medias/sonarr/series/2/refresh');
    expect(posts).not.toContain('/api/medias/sonarr/series/2/rescan');
  });

  it('onglet « File d’attente » vide : message dédié', async () => {
    const { wrapper } = await mountSeries('/medias/sonarr/series/file-attente', {
      'GET /api/medias/sonarr/series/queue': () => ({ body: [] }),
    });
    expect(wrapper.text()).toContain(t('media.queue_page.empty'));
  });

  it('suppression après confirmation : client vidé, sans liste de blocage', async () => {
    const { wrapper, fetch } = await mountSeries('/medias/sonarr/series', {
      'GET /api/medias/sonarr/series/queue': () => ({ body: [queueItem(1)] }),
      'POST /api/medias/sonarr/series/queue/1/delete': () => ({ body: { ok: true } }),
    });
    await wrapper.find('[data-test="series-queue-toggle"]').trigger('click');
    await wrapper.find('[data-test="series-queue-delete"]').trigger('click');
    await settle();
    clickIn('[data-test="confirm"]');
    await settle();
    expect(fetch.calls.find((c) => c.url.endsWith('/queue/1/delete'))?.body).toEqual({
      removeFromClient: true,
      blocklist: false,
    });
  });
});

describe('Pages de l’instance', () => {
  it('manquants : lignes, navigation, recherche d’un épisode et de tous', async () => {
    const { wrapper, fetch } = await mountSeries('/medias/sonarr/series/manquants', {
      'GET /api/medias/sonarr/series/manquants': () => ({
        body: {
          records: [
            {
              id: 7,
              seriesId: 2,
              seriesTitle: 'Severance',
              poster: 'https://artworks.thetvdb.com/severance.jpg',
              seasonNumber: 2,
              episodeNumber: 5,
              title: 'Trojan’s Horse',
              airDate: '2025-02-14',
              airDateUtc: null,
              quality: null,
            },
          ],
          totalRecords: 120,
          page: 1,
          pageSize: 50,
        },
      }),
      'POST /api/medias/sonarr/series/episode/search': () => ({ body: { ok: true, cmdId: 1 } }),
      'POST /api/medias/sonarr/series/command/missing-search': () => ({
        body: { ok: true, cmdId: 2 },
      }),
    });
    expect(wrapper.find('[data-test="sonarr-nav"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="missing-row"]').text()).toContain('S02E05');
    // Affiche de la série à côté de son titre.
    expect(
      wrapper.find('[data-test="missing-row"] [data-test="series-poster"]').attributes('src'),
    ).toBe('https://artworks.thetvdb.com/severance.jpg');
    expect(wrapper.find('[data-test="arr-pager"]').text()).toContain(
      t('media.series_missing.pagination_summary_tpl', { page: 1, total: 3 }),
    );
    await wrapper.find('[data-test="missing-search"]').trigger('click');
    await settle();
    expect(fetch.calls.find((c) => c.url.endsWith('/episode/search'))?.body).toEqual({
      episodeIds: [7],
    });
    await wrapper.find('[data-test="search-all-missing"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-test="missing-banner"]').text()).toBe(
      t('media.series_missing.search_launched'),
    );
  });

  describe('manquants par série', () => {
    const episode = (id: number, seasonNumber: number, episodeNumber: number) => ({
      id,
      seasonNumber,
      episodeNumber,
      title: `Episode ${id}`,
      airDate: '2025-02-14',
    });
    const severance = {
      seriesId: 2,
      seriesTitle: 'Severance',
      year: 2022,
      poster: null,
      episodes: [episode(7, 2, 5), episode(6, 1, 4), episode(5, 0, 1)],
    };
    async function mountMissing(url = '/medias/sonarr/series/manquants') {
      const mounted = await mountSeries(url, {
        'GET /api/medias/sonarr/series/manquants': () => ({
          body: { records: [], totalRecords: 0, page: 1, pageSize: 50 },
        }),
        'GET /api/medias/sonarr/series/manquants/series': () => ({
          body: {
            records: [severance],
            totalRecords: 120,
            totalEpisodes: 3,
            allRecords: 130,
            page: 1,
            pageSize: 50,
          },
        }),
        'POST /api/medias/sonarr/series/2/search': () => ({
          body: { ok: true, cmdId: 1, count: 2 },
        }),
        'POST /api/medias/sonarr/series/episode/search': () => ({ body: { ok: true, cmdId: 2 } }),
        'GET /api/medias/sonarr/series/episode/7/releases': () => ({ body: [] }),
        'GET /api/medias/sonarr/series/2/season/2/releases': () => ({ body: [release()] }),
        'POST /api/medias/sonarr/series/release/grab': () => ({ body: { ok: true } }),
      });
      await mounted.wrapper.get('[data-test="missing-view-series"]').trigger('click');
      await settle();
      return mounted;
    }

    it('liste : dépliage, recherche de la série et d’un épisode, choix mémorisé', async () => {
      const { wrapper, fetch } = await mountMissing();
      expect(localStorage.getItem('hubarr.sonarr-missing-view')).toBe('series');
      await wrapper.get('[data-test="view-extended"]').trigger('click');
      const row = wrapper.get('[data-test="missing-series-row"]');
      expect(row.text()).toContain(t('media.series_missing.count', { count: 3 }));
      expect(row.text()).toContain('S02, S01, S00 · 2022');

      expect(wrapper.findAll('[data-test="missing-series-episode"]')).toHaveLength(0);
      await wrapper.get('[data-test="missing-series-toggle"]').trigger('click');
      expect(wrapper.get('[data-test="missing-series-toggle"]').attributes('aria-expanded')).toBe(
        'true',
      );
      const rows = wrapper.findAll('[data-test="missing-series-episode"]');
      expect(rows.map((entry) => entry.text().slice(0, 6))).toEqual(['S02E05', 'S01E04', 'S00E01']);

      // Série entière : recherche de Sonarr, et les spéciaux qu'elle ignore à part.
      await wrapper.get('[data-test="missing-series-search"]').trigger('click');
      await settle();
      const searches = () => fetch.calls.filter((call) => call.method === 'POST');
      expect(searches().map((call) => call.url)).toEqual([
        '/api/medias/sonarr/series/2/search',
        '/api/medias/sonarr/series/episode/search',
      ]);
      expect(searches()[1]?.body).toEqual({ episodeIds: [5] });
      // La recherche ne replie pas la ligne.
      expect(wrapper.findAll('[data-test="missing-series-episode"]')).toHaveLength(3);

      await rows[0]?.get('[data-test="missing-search"]').trigger('click');
      await settle();
      expect(searches().at(-1)?.body).toEqual({ episodeIds: [7] });
    });

    it('grille, mur et tableau : les épisodes s’ouvrent dans une fenêtre', async () => {
      const { wrapper } = await mountMissing();
      const view = () =>
        wrapper.get('[data-test="missing-series-content"]').attributes('data-view');
      // Préférence « auto » du compte sur grand écran, comme la page Séries.
      expect(view()).toBe('grid');
      expect(wrapper.get('[data-test="missing-series"]').text()).toContain('Severance');
      expect(wrapper.get('[data-test="missing-series"]').text()).toContain('2022 · ');
      await wrapper.get('[data-test="missing-series"] .poster-card__hit').trigger('click');
      await settle();
      const dialog = document.querySelector('[data-test="missing-series-dialog"]');
      expect(dialog?.querySelectorAll('[data-test="missing-series-episode"]')).toHaveLength(3);
      expect(dialog?.querySelector('[data-test="missing-series-open"]')?.getAttribute('href')).toBe(
        '/medias/sonarr/series/2',
      );
      await wrapper.get('[data-test="view-wall"]').trigger('click');
      expect(view()).toBe('wall');
      await wrapper.get('[data-test="view-table"]').trigger('click');
      expect(wrapper.get('tbody [data-test="missing-series"]').text()).toContain('2025-02-14');
    });

    it('recherche interactive d’une saison puis d’un épisode : releases, téléchargement', async () => {
      const { wrapper, fetch } = await mountMissing();
      await wrapper.get('[data-test="missing-series"] .poster-card__hit').trigger('click');
      await settle();
      const inDialog = (id: string) =>
        document.querySelector(`[data-test="missing-releases-dialog"] [data-test="${id}"]`);
      expect(document.querySelectorAll('[data-test="missing-series-season"]')).toHaveLength(3);
      clickIn('[data-test="missing-season-interactive"]');
      await settle();
      expect(
        document.querySelector('[data-test="missing-releases-dialog"]')?.textContent,
      ).toContain(`Severance · ${t('media.series.detail.releases_season_tpl', { n: 2 })}`);
      expect(inDialog('release-label')).not.toBeNull();
      // Ouvrir la recherche ne lance aucun téléchargement.
      expect(fetch.calls.filter((call) => call.method === 'POST')).toHaveLength(0);
      clickIn('[data-test="release-row"] button');
      await settle();
      const posts = fetch.calls.filter((call) => call.method === 'POST');
      expect(posts.map((call) => call.url)).toEqual(['/api/medias/sonarr/series/release/grab']);
      expect(posts[0]?.body).toEqual({ guid: 'g1', indexerId: 1 });
      expect(inDialog('missing-releases-result')?.textContent).toContain(
        t('media.series.detail.download_started'),
      );
      clickIn('[data-test="missing-releases-close"]');
      await settle();

      clickIn('[data-test="missing-interactive"]');
      await settle();
      expect(
        document.querySelector('[data-test="missing-releases-dialog"]')?.textContent,
      ).toContain('S02E05');
      expect(inDialog('missing-releases-result')).toBeNull();
      expect(inDialog('series-releases')?.textContent).toContain(
        t('media.series.detail.no_release_found'),
      );
    });

    it('recherche et page dans l’URL et à l’API ; pagination de la page Séries', async () => {
      const { wrapper, fetch, router } = await mountMissing(
        '/medias/sonarr/series/manquants?q=sev',
      );
      const calls = () =>
        fetch.calls.filter((call) => call.url.includes('/manquants/series')).map(({ url }) => url);
      expect(calls().at(-1)).toContain('q=sev');
      const range = wrapper.get('[data-test="pagination-range"]').text();
      expect(range).toContain(
        t('media.series.pagination.range', { first: 1, last: 50, total: 120 }),
      );
      expect(range).toContain(t('media.series.pagination.filtered_from', { total: 130 }));
      const next = t('media.series.pagination.next');
      await wrapper.get(`[aria-label="${next}"]`).trigger('click');
      await settle();
      expect(router.currentRoute.value.query).toEqual({ q: 'sev', page: '2' });
      expect(calls().at(-1)).toContain('page=2');
      // L'autre affichage garde la recherche et repart de la première page.
      await wrapper.get('[data-test="missing-view-episodes"]').trigger('click');
      await settle();
      expect(router.currentRoute.value.query).toEqual({ q: 'sev' });
    });

    it('filtre par nombre et tri : URL, API et première page', async () => {
      const { wrapper, fetch, router } = await mountMissing(
        '/medias/sonarr/series/manquants?q=sev&page=2',
      );
      const chips = wrapper.findAll('[data-test^="missing-count-"]');
      expect(chips.map((chip) => chip.text())).toEqual([
        'All',
        '1 episode',
        '2 to 5 episodes',
        '6 to 20 episodes',
        '21 episodes or more',
      ]);
      await wrapper.get('[data-test="missing-count-2-5"]').trigger('click');
      await settle();
      expect(router.currentRoute.value.query).toEqual({ q: 'sev', count: '2-5' });
      expect(fetch.calls.at(-1)?.url).toContain('/manquants/series?q=sev&count=2-5');
      expect(wrapper.get('[data-test="missing-count-2-5"]').attributes('aria-pressed')).toBe(
        'true',
      );
      await wrapper.findComponent({ name: 'VFilterSelect' }).setValue('release-desc');
      await settle();
      expect(router.currentRoute.value.query).toEqual({
        q: 'sev',
        count: '2-5',
        sort: 'release-desc',
      });
      expect(fetch.calls.at(-1)?.url).toContain('count=2-5&sort=release-desc');
      // Ils ne valent que par série : l'autre affichage les oublie.
      await wrapper.get('[data-test="missing-view-episodes"]').trigger('click');
      await settle();
      expect(router.currentRoute.value.query).toEqual({ q: 'sev' });
      expect(wrapper.findAll('[data-test^="missing-count-"]')).toHaveLength(0);
      expect(wrapper.find('[data-test="missing-sort"]').exists()).toBe(false);
    });
  });

  it('cutoff et historique : qualité actuelle, évènement traduit', async () => {
    const { wrapper, router } = await mountSeries('/medias/sonarr/series/cutoff', {
      'GET /api/medias/sonarr/series/cutoff': () => ({
        body: {
          records: [
            {
              id: 8,
              seriesId: 2,
              seriesTitle: 'Severance',
              seasonNumber: 1,
              episodeNumber: 1,
              title: 'Good News About Hell',
              airDate: null,
              airDateUtc: null,
              quality: 'HDTV-720p',
            },
          ],
          totalRecords: 1,
          page: 1,
          pageSize: 50,
        },
      }),
      'GET /api/medias/sonarr/series/historique': () => ({
        body: {
          records: [
            {
              id: 1,
              seriesId: 2,
              episodeId: 3,
              eventType: 'downloadFolderImported',
              date: null,
              quality: null,
              sourceTitle: 'Severance.S01E01',
              episode: { seasonNumber: 1, episodeNumber: 1, title: null },
              series: { title: 'Severance' },
              indexer: null,
              releaseTitle: null,
              importedPath: null,
              downloadId: null,
              infoUrl: null,
              downloadClient: null,
              protocol: null,
              reason: null,
            },
          ],
          totalRecords: 1,
          page: 1,
          pageSize: 50,
        },
      }),
    });
    expect(wrapper.find('[data-test="cutoff-row"]').text()).toContain('HDTV-720p');
    await router.push('/medias/sonarr/series/historique');
    await settle();
    expect(wrapper.find('[data-test="history-row"]').text()).toContain(
      t('media.series_history.event_imported'),
    );
  });

  it('cutoff : profil de qualité et recherche dans l’URL et à l’API (V6)', async () => {
    const { wrapper, router, fetch } = await mountSeries('/medias/sonarr/series/cutoff', {
      'GET /api/medias/sonarr/series/cutoff': () => ({
        body: { records: [], totalRecords: 0, page: 1, pageSize: 50 },
      }),
      'GET /api/medias/sonarr/series/config': () => ({
        body: {
          qualityProfiles: [{ id: 4, name: 'HD-1080p' }],
          rootFolders: [],
          tags: [],
          defaultQualityProfileId: null,
        },
      }),
    });
    expect(wrapper.text()).toContain(t('media.series_cutoff.empty'));
    await router.push({ query: { profile: '4' } });
    await settle();
    expect(fetch.calls.map((call) => call.url)).toContain(
      '/api/medias/sonarr/series/cutoff?profile=4',
    );
    expect(wrapper.text()).toContain(t('media.arr_lists.no_match_filters'));
    await wrapper.get('[data-test="cutoff-search"] input').setValue('sev');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await settle();
    expect(router.currentRoute.value.query).toEqual({ profile: '4', q: 'sev' });
    expect(fetch.calls.at(-1)?.url).toBe('/api/medias/sonarr/series/cutoff?q=sev&profile=4');
  });

  it('liste de blocage : tout cocher puis supprimer la sélection', async () => {
    const { wrapper, fetch } = await mountSeries('/medias/sonarr/series/blocklist', {
      'GET /api/medias/sonarr/series/blocklist': () => ({
        body: {
          records: [4, 5].map((id) => ({
            id,
            seriesId: 2,
            seriesTitle: 'Severance',
            sourceTitle: `Release ${id}`,
            quality: 'SD',
            date: null,
            protocol: 'torrent',
            indexer: null,
            message: null,
            languages: [],
          })),
          totalRecords: 2,
          page: 1,
          pageSize: 50,
        },
      }),
      'POST /api/medias/sonarr/series/blocklist/bulk-delete': () => ({ body: { ok: true } }),
    });
    await wrapper.find('[data-test="blocklist-check-all"] input').trigger('click');
    await settle();
    await wrapper.find('[data-test="blocklist-bulk-delete"]').trigger('click');
    await settle();
    expect(document.body.textContent).toContain(
      t('media.series_blocklist.confirm_bulk_delete_tpl', { count: 2 }),
    );
    clickIn('[data-test="confirm"]');
    await settle();
    expect(fetch.calls.find((c) => c.url.endsWith('/blocklist/bulk-delete'))?.body).toEqual({
      ids: [4, 5],
    });
  });

  it('système : statut et section indisponible', async () => {
    const { wrapper } = await mountSeries('/medias/sonarr/series/systeme', {
      'GET /api/medias/sonarr/series/systeme': () => ({
        body: {
          status: {
            version: '4.0.20.3014',
            osName: 'linux',
            osVersion: null,
            runtimeVersion: null,
            databaseVersion: null,
            startTime: null,
            urlBase: null,
            isDocker: true,
          },
          health: [],
          diskSpace: null,
          downloadClients: [],
          indexers: [],
          logs: [],
        },
      }),
    });
    expect(wrapper.text()).toContain(t('media.arr_system.title_sonarr'));
    expect(wrapper.find('[data-test="system-status"]').text()).toContain('4.0.20.3014');
  });
});
