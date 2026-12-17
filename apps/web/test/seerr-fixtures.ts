// SPDX-License-Identifier: AGPL-3.0-or-later
// Montage et données communs aux tests des pages Seerr (`seerr.test.ts`,
// `seerr-admin.test.ts`).

import type { BootstrapResponse, SeerrDestinationServer, SeerrRequest } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { vi } from 'vitest';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

const mounted: VueWrapper[] = [];
/** À passer à `afterEach` : démonte les pages montées par `mount`. */
export function unmountSeerr(): void {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
}

export const request = (id: number, overrides: Partial<SeerrRequest> = {}): SeerrRequest => ({
  id,
  status: 1,
  type: 'movie',
  tmdb: {
    title: `Film ${id}`,
    overview: '',
    posterPath: null,
    backdropPath: null,
    releaseDate: '2019-01-01',
    voteAverage: null,
    genres: [],
  },
  displayStatus: 'pending',
  requestedBy: { id: 2, displayName: 'bob' },
  ...overrides,
});

export const SERVERS: SeerrDestinationServer[] = [
  {
    id: 0,
    name: 'Radarr',
    is4k: false,
    isDefault: true,
    activeProfileId: 1,
    activeDirectory: '/films',
    profiles: [
      { id: 1, name: 'HD-1080p' },
      { id: 2, name: 'Any' },
    ],
    rootFolders: ['/films'],
  },
  {
    id: 1,
    name: 'Radarr 4K',
    is4k: true,
    isDefault: true,
    activeProfileId: 5,
    activeDirectory: '/films-4k',
    profiles: [
      { id: 5, name: 'UHD-2160p' },
      { id: 6, name: 'Remux' },
    ],
    rootFolders: ['/films-4k'],
  },
];

export async function mount(
  path: string,
  routes: Parameters<typeof fakeFetch>[0],
  user: BootstrapResponse['user'] = ADMIN,
) {
  const fetch = fakeFetch({
    'GET /api/health/services': () => ({
      body: {
        services: { seerr: true },
        instances: { radarr: [], sonarr: [] },
        ok: 1,
        total: 1,
        timestamp: '2026-11-21T12:00:00Z',
      },
    }),
    ...routes,
  });
  const services = {
    states: {
      seerr: { configured: true, disabled: false },
      tmdb: { configured: true, disabled: false },
    },
    instances: { radarr: [], sonarr: [] },
    sidebar: {},
  };
  const app = await mountApp(path, bootstrapOf({ user, services }));
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fetch };
}
