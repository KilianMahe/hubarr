// SPDX-License-Identifier: AGPL-3.0-or-later
// En-tête de bibliothèque (plan des écarts A3) : version et dossiers racine,
// mis en cache 10 minutes ; une partie en échec ne bloque pas l'autre.

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LIBRARY_INFO_TTL_MS,
  forgetLibraryInfo,
  libraryInfo,
  type LibraryInfoSource,
} from '../../../src/modules/arr/library-info';

afterEach(() => {
  forgetLibraryInfo();
});

function source(overrides: Partial<LibraryInfoSource> = {}) {
  return {
    systemStatus: vi.fn(() => Promise.resolve({ version: '5.14.0' })),
    rootFolders: vi.fn(() =>
      Promise.resolve([{ id: 1, path: '/films', accessible: true, freeSpace: 1_000 }]),
    ),
    ...overrides,
  };
}

describe('libraryInfo', () => {
  it('version et dossiers, puis cache jusqu’à expiration', async () => {
    let now = 0;
    const src = source();
    const first = await libraryInfo('radarr:films', src, () => now);
    expect(first).toEqual({
      version: '5.14.0',
      rootFolders: [{ id: 1, path: '/films', accessible: true, freeSpace: 1_000 }],
    });
    now = LIBRARY_INFO_TTL_MS - 1;
    await libraryInfo('radarr:films', src, () => now);
    expect(src.systemStatus).toHaveBeenCalledTimes(1);
    now = LIBRARY_INFO_TTL_MS;
    await libraryInfo('radarr:films', src, () => now);
    expect(src.systemStatus).toHaveBeenCalledTimes(2);
  });

  it('partie en échec : valeur vide ; tout en échec : pas de cache', async () => {
    const partial = source({ systemStatus: () => Promise.reject(new Error('x')) });
    expect(await libraryInfo('radarr:a', partial)).toMatchObject({ version: null });
    const rootFolders = vi.fn(() => Promise.reject(new Error('x')));
    const down = source({ systemStatus: () => Promise.reject(new Error('x')), rootFolders });
    expect(await libraryInfo('radarr:b', down)).toEqual({ version: null, rootFolders: [] });
    await libraryInfo('radarr:b', down);
    expect(rootFolders).toHaveBeenCalledTimes(2);
  });
});
