// SPDX-License-Identifier: AGPL-3.0-or-later
// Index des langues des fichiers d'épisode (#324) : construction hors requête,
// sous-titres externes de Bazarr rattachés par nom de fichier, échecs isolés,
// et lecture sans blocage (`pending` puis `ready`).

import type { Series } from '@hubarr/shared';
import { describe, expect, it, vi } from 'vitest';
import {
  EpisodeLanguagesRefresher,
  bazarrSubtitlesByFile,
  type EpisodeLanguagesSources,
} from '../../src/cache/refreshers/episode-languages';
import { ServiceHealthCache } from '../../src/integrations/http';
import {
  EPISODE_LANGUAGES_SOFT_TTL_MS,
  EpisodeLanguageIndex,
  episodeLanguagesKey,
  type EpisodeLanguagesIndex,
} from '../../src/modules/series/episode-languages';
import { createSwr, recordingLogger } from './helpers';

const KEY = episodeLanguagesKey('series');
const series = (id: number, episodeFileCount: number) =>
  ({ id, episodeFileCount }) as unknown as Series;
const file = (path: string, audioLanguages: string | null, subtitles: string | null) => ({
  path,
  mediaInfo: { audioLanguages, subtitles },
});

function setup(sources: Partial<EpisodeLanguagesSources> = {}) {
  const env = createSwr();
  const health = new ServiceHealthCache({ now: env.clock.now });
  const all: EpisodeLanguagesSources = {
    seriesList: vi.fn(() => Promise.resolve([series(1, 2), series(2, 0), series(3, 1)])),
    episodeFiles: vi.fn((id: number) =>
      Promise.resolve(
        id === 1
          ? [file('/tv/A/S01E01.mkv', 'eng', 'eng'), file('/tv/A/S01E02.mkv', 'fre', null)]
          : [file('/tv/C/S01E01.mkv', 'jpn', 'eng')],
      ),
    ),
    bazarrEpisodes: null,
    ...sources,
  };
  const logger = recordingLogger();
  const refresher = new EpisodeLanguagesRefresher({
    swr: env.swr,
    health,
    sources: (slug) => (slug === 'series' ? all : null),
    logger,
  });
  const read = () =>
    env.swr.read<EpisodeLanguagesIndex>(KEY, EPISODE_LANGUAGES_SOFT_TTL_MS)?.value ?? null;
  return { ...env, health, sources: all, logger, refresher, read };
}

describe('EpisodeLanguagesRefresher', () => {
  it('une lecture par série qui a des fichiers ; pistes normalisées', async () => {
    const { refresher, sources, read } = setup();
    await refresher.refresh(KEY);
    expect(sources.episodeFiles).toHaveBeenCalledTimes(2);
    expect(read()).toEqual({
      externalSubtitles: false,
      series: {
        1: [
          { audio: ['en'], subtitles: ['en'] },
          { audio: ['fr'], subtitles: [] },
        ],
        3: [{ audio: ['ja'], subtitles: ['en'] }],
      },
    });
  });

  it('sous-titres externes de Bazarr rattachés par nom de fichier', async () => {
    const bazarrEpisodes = vi.fn((id: number) =>
      Promise.resolve(
        id === 1
          ? // Chemin réécrit par Bazarr : seul le nom du fichier compte.
            [{ path: '/media/A/S01E01.mkv', subtitles: [{ code2: 'fr', hi: false }] }]
          : [],
      ),
    );
    const { refresher, read } = setup({ bazarrEpisodes });
    await refresher.refresh(KEY);
    expect(read()?.externalSubtitles).toBe(true);
    expect(read()?.series[1]?.[0]).toEqual({ audio: ['en'], subtitles: ['en', 'fr'] });
  });

  it('échec Bazarr : pistes intégrées gardées, index marqué sans sous-titres externes', async () => {
    const { refresher, read, logger } = setup({
      bazarrEpisodes: () => Promise.reject(new Error('down')),
    });
    await refresher.refresh(KEY);
    expect(read()?.externalSubtitles).toBe(false);
    expect(read()?.series[1]).toHaveLength(2);
    expect(logger.records.some((record) => record.msg === 'Bazarr episodes read failed')).toBe(
      true,
    );
  });

  it('échec d’une série : absente ; échec de la liste : index précédent gardé', async () => {
    const { refresher, read, swr, sources } = setup({
      episodeFiles: (id) =>
        id === 1 ? Promise.reject(new Error('boom')) : Promise.resolve([file('x.mkv', 'eng', '')]),
    });
    await refresher.refresh(KEY);
    expect(Object.keys(read()?.series ?? {})).toEqual(['3']);

    swr.delete(KEY);
    swr.write(KEY, { externalSubtitles: false, series: { 9: [] } }, 1);
    vi.mocked(sources.seriesList).mockRejectedValueOnce(new Error('list down'));
    await refresher.refresh(KEY);
    expect(Object.keys(read()?.series ?? {})).toEqual(['9']);
  });

  it('instance injoignable ou inconnue : rien n’est lu', async () => {
    const { refresher, sources, health } = setup();
    health.markDown('sonarr', 'series');
    await refresher.refresh(KEY);
    await refresher.refresh(episodeLanguagesKey('inconnue'));
    expect(sources.seriesList).not.toHaveBeenCalled();
  });
});

describe('EpisodeLanguageIndex', () => {
  it('sans index : `pending` et construction demandée ; ensuite `ready`', async () => {
    const { swr, dispatched, refresher } = setup();
    const index = new EpisodeLanguageIndex(swr);
    expect(index.read('series')).toEqual({ state: 'pending' });
    expect(dispatched).toContain(KEY);
    await refresher.refresh(KEY);
    expect(index.read('series').state).toBe('ready');
  });
});

describe('bazarrSubtitlesByFile', () => {
  it('chemins Unix ou Windows ; lignes sans chemin ignorées', () => {
    const map = bazarrSubtitlesByFile([
      { path: 'D:\\TV\\A\\e1.mkv', subtitles: [['fr', 'D:\\TV\\A\\e1.fr.srt']] },
      { subtitles: [{ code2: 'en' }] },
    ]);
    expect([...map.keys()]).toEqual(['e1.mkv']);
    expect(map.get('e1.mkv')?.[0]?.lang).toBe('fr');
  });
});
