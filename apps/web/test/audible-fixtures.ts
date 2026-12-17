// SPDX-License-Identifier: AGPL-3.0-or-later
// Données communes des tests de la page Audible (#459, #532) : une série
// (un tome sorti, présent dans Chaptarr ; un tome annoncé), un livre suivi
// seul en échec de relevé, la réponse de `GET /api/audible` et le service
// activé.

import type { AudibleFollow, AudibleFollowsResponse, BootstrapServices } from '@hubarr/shared';

export const SERIES: AudibleFollow = {
  id: 1,
  kind: 'series',
  asin: 'B0PHARE001',
  market: 'fr',
  title: 'Les Chroniques du Phare',
  authors: 'Maëlle Kerbrat',
  image: 'B0PHARE102._SL500_.jpg',
  url: 'https://www.audible.fr/pd/B0PHARE001',
  books: [
    {
      asin: 'B0PHARE101',
      title: 'La Lanterne',
      subtitle: null,
      sequence: '1',
      releaseDate: '2024-03-01',
      state: 'released',
      image: 'B0PHARE101._SL500_.jpg',
      url: 'https://www.audible.fr/pd/B0PHARE101',
      chaptarrId: 7,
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
      chaptarrId: null,
    },
  ],
  nextAsin: 'B0PHARE103',
  lastCheckedAt: '2026-12-11T08:00:00.000Z',
  lastError: null,
  createdAt: '2026-12-01T08:00:00.000Z',
};

export const BOOK: AudibleFollow = {
  ...SERIES,
  id: 2,
  kind: 'book',
  asin: 'B0GLACE001',
  title: 'Le Silence des Glaciers',
  image: null,
  books: [],
  nextAsin: null,
  lastCheckedAt: null,
  lastError: 'unreachable',
};

export const RESPONSE: AudibleFollowsResponse = {
  follows: [SERIES, BOOK],
  market: 'fr',
  chaptarr: true,
  recipients: { devices: 0, channels: 0 },
  checking: false,
};

export const AUDIBLE_SERVICES: BootstrapServices = {
  states: { audible: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};
