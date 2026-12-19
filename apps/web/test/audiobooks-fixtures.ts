// SPDX-License-Identifier: AGPL-3.0-or-later
// Données communes des tests de la chaîne « Livres audio » sur la page Audible
// (#510, #531, #628) : une série (un tome sorti, un tome annoncé), les
// versions d'un tome, un téléchargement, et l'ouverture de la fiche du suivi
// avec les réponses simulées. Le montage est démonté par l'appelant
// (`mounted`).

import type {
  AudibleFollow,
  AudibleFollowsResponse,
  AudiobookDownload,
  AudiobookSearchResponse,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';
import { must } from './settings-fixtures';

/** Montages à démonter après chaque test. */
export const mounted: VueWrapper[] = [];

export const SERIES: AudibleFollow = {
  id: 1,
  kind: 'series',
  asin: 'B0PHARE001',
  market: 'fr',
  title: 'Les Chroniques du Phare',
  authors: 'Maëlle Kerbrat',
  image: null,
  url: 'https://www.audible.fr/pd/B0PHARE001',
  books: [
    {
      asin: 'B0PHARE101',
      title: 'La Lanterne',
      subtitle: null,
      sequence: '1',
      releaseDate: '2024-03-01',
      state: 'released',
      image: null,
      url: 'https://www.audible.fr/pd/B0PHARE101',
    },
    {
      asin: 'B0PHARE103',
      title: 'Le Dernier Gardien',
      subtitle: null,
      sequence: '3',
      releaseDate: '2027-02-01',
      state: 'announced',
      image: null,
      url: 'https://www.audible.fr/pd/B0PHARE103',
    },
  ],
  nextAsin: 'B0PHARE103',
  lastCheckedAt: null,
  lastError: null,
  createdAt: '2026-12-01T08:00:00.000Z',
};

export const FOLLOWS: AudibleFollowsResponse = {
  follows: [SERIES],
  market: 'fr',
  chaptarr: false,
  recipients: { devices: 1, channels: 0 },
  checking: false,
  audiobooks: true,
};

export const release = (
  guid: string,
  overrides: Partial<AudiobookSearchResponse['releases'][number]>,
) => ({
  guid,
  title: guid,
  indexerId: 1,
  indexer: 'Audio',
  protocol: 'torrent',
  size: 400_000_000,
  ageHours: 48,
  seeders: 12,
  leechers: 1,
  format: null,
  language: null,
  authorMatch: false,
  unabridged: false,
  score: 40,
  rejections: [],
  excludedWord: null,
  ...overrides,
});

export const VERSIONS: AudiobookSearchResponse = {
  query: 'La Lanterne',
  indexers: 2,
  releases: [
    release('Maelle Kerbrat - La Lanterne T01 m4b', {
      format: 'm4b',
      language: 'fr',
      authorMatch: true,
      score: 89,
    }),
    release('La Lanterne SAMPLE', { rejections: ['excluded'], excludedWord: 'sample' }),
  ],
};

export const services = {
  states: { audible: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

/** Clic sur l'élément (dans `root`, sinon le document) ; échec s'il est absent. */
export function clickOn(selector: string, root: ParentNode | undefined = document): void {
  must(root.querySelector<HTMLElement>(selector)).click();
}

export async function openFollow(
  body: AudibleFollowsResponse,
  versions: () => { status?: number; body?: unknown },
  extra: Parameters<typeof fakeFetch>[0] = {},
) {
  const fetched = fakeFetch({
    'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
    'GET /api/audible': () => ({ body }),
    'GET /api/audible/1/livres/B0PHARE101/versions': versions,
    ...extra,
  });
  const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
  mounted.push(wrapper);
  await settle();
  await wrapper.get('[data-test="audible-follow"] button').trigger('click');
  await settle();
  return fetched;
}

export const DOWNLOADABLE: AudiobookSearchResponse = {
  ...VERSIONS,
  client: 'qbittorrent',
  canDownload: true,
  releases: [
    ...VERSIONS.releases,
    release('La Lanterne NZB', { protocol: 'usenet', rejections: ['protocol'] }),
  ],
};

export const DOWNLOAD: AudiobookDownload = {
  id: 3,
  state: 'downloading',
  client: 'qbittorrent',
  release: 'Maelle Kerbrat - La Lanterne T01 m4b',
  indexer: 'Audio',
  size: 400_000_000,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
  error: null,
};

/** Boîte des versions ouverte (une boîte fermée reste dans le DOM le temps de sa transition). */
export function versionsOpen(): boolean {
  return (
    document.querySelector('[data-test="audiobook-versions"]')?.closest('.v-overlay--active') !=
    null
  );
}

/** Suivis dont le tome 1 porte ce téléchargement. */
export function withDownload(download: AudiobookDownload | null): AudibleFollowsResponse {
  const [first, ...rest] = SERIES.books;
  return {
    ...FOLLOWS,
    follows: [{ ...SERIES, books: [{ ...must(first), download }, ...rest] }],
  };
}
