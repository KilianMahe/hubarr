// SPDX-License-Identifier: AGPL-3.0-or-later
// Analyseur de noms de release simulé (`GET /api/v3/parse`) des faux Radarr
// et Sonarr : titre et année d'un film, titre de série, saison et épisodes ou
// date de diffusion, qualité et groupe ; le film ou la série est rapproché de
// la bibliothèque du faux service par titre exact (sans accents ni
// ponctuation), comme le ferait l'application.

const EXTENSION = /\.(mkv|mp4|avi|m4v|ts)$/i;

export const normalize = (title: string): string =>
  title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

const words = (raw: string): string => raw.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();

function qualityOf(title: string): { quality: { id: number; name: string } } {
  const resolution = /2160p/i.test(title) ? '2160p' : /720p/i.test(title) ? '720p' : '1080p';
  const source = /blu-?ray/i.test(title) ? 'Bluray' : /hdtv/i.test(title) ? 'HDTV' : 'WEBDL';
  const ids: Record<string, number> = {
    'WEBDL-1080p': 3,
    'HDTV-720p': 4,
    'Bluray-1080p': 7,
    'Bluray-2160p': 19,
    'WEBDL-2160p': 18,
  };
  const name = `${source}-${resolution}`;
  return { quality: { id: ids[name] ?? 3, name } };
}

const groupOf = (title: string): string | null =>
  /WEB-DL$/i.test(title) ? null : (/-([A-Za-z0-9]+)$/.exec(title)?.[1] ?? null);

const baseName = (title: string): string =>
  (title.split(/[\\/]/).pop() ?? title).replace(EXTENSION, '');

export function parseMovie(
  raw: string,
  movies: readonly { id: number; title: string; year: number }[],
) {
  const title = baseName(raw);
  const match = /^(.+?)[ ._-]\(?((?:19|20)\d{2})\)?(?:[ ._-]|$)/.exec(title);
  const name = match ? words(match[1] ?? '') : words(title);
  const year = match ? Number(match[2]) : 0;
  const movie =
    year === 0
      ? undefined
      : movies.find((entry) => normalize(entry.title) === normalize(name) && entry.year === year);
  return {
    title: raw,
    parsedMovieInfo: {
      movieTitles: name === '' ? [] : [name],
      primaryMovieTitle: name,
      movieTitle: name,
      year,
      quality: qualityOf(title),
      languages: [{ id: 2, name: 'French' }],
      releaseGroup: groupOf(title),
    },
    movie: movie === undefined ? null : { id: movie.id, title: movie.title, year: movie.year },
  };
}

export function parseEpisode(
  raw: string,
  series: readonly { id: number; title: string; year: number }[],
  episodes: readonly {
    id: number;
    seriesId: number;
    seasonNumber: number;
    episodeNumber: number;
    airDate: string;
  }[],
) {
  const title = baseName(raw);
  const numbered = /^(.*?)[ ._-]*S(\d{1,2})E(\d{1,3})(?:-?E(\d{1,3}))?/i.exec(title);
  const daily = /^(.*?)[ ._-]+(\d{4})[.-](\d{2})[.-](\d{2})(?:[ ._-]|$)/.exec(title);
  if (numbered === null && daily === null) return { title: raw, parsedEpisodeInfo: null };
  const name = words((numbered ?? daily)?.[1] ?? '');
  const seasonNumber = numbered ? Number(numbered[2]) : 0;
  const episodeNumbers = numbered
    ? [Number(numbered[3]), ...(numbered[4] ? [Number(numbered[4])] : [])]
    : [];
  const airDate = numbered === null && daily ? `${daily[2]}-${daily[3]}-${daily[4]}` : null;
  const found =
    name === '' ? undefined : series.find((entry) => normalize(entry.title) === normalize(name));
  const matched =
    found === undefined
      ? []
      : episodes.filter(
          (episode) =>
            episode.seriesId === found.id &&
            (airDate === null
              ? episode.seasonNumber === seasonNumber &&
                episodeNumbers.includes(episode.episodeNumber)
              : episode.airDate === airDate),
        );
  return {
    title: raw,
    parsedEpisodeInfo: {
      seriesTitle: name,
      seriesTitleInfo: { title: name, year: 0 },
      seasonNumber,
      episodeNumbers,
      absoluteEpisodeNumbers: [],
      airDate,
      quality: qualityOf(title),
      languages: [],
      releaseGroup: groupOf(title),
    },
    series: found === undefined ? null : { id: found.id, title: found.title },
    episodes: matched.map((episode) => ({
      id: episode.id,
      seasonNumber: episode.seasonNumber,
      episodeNumber: episode.episodeNumber,
    })),
  };
}
