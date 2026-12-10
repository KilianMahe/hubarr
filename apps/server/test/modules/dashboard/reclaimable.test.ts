// SPDX-License-Identifier: AGPL-3.0-or-later
// Widget « Place récupérable » (ticket #377) : synthèse des derniers résultats
// du Nettoyage et des Fichiers orphelins, sans nouveau calcul ; réservé aux
// admins.

import type { CleanupSuggestion, DashboardReclaimable, OrphanEntry } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { setSetting } from '../../../src/modules/settings/settings';
import { createUser, TestBrowser } from '../../helpers';
import { mediaEnv, type MediaEnv } from '../media-env';

const GB = 1024 ** 3;
const AT = '2026-12-01T08:00:00.000Z';

const suggestion = (id: number, sizeBytes: number): CleanupSuggestion => ({
  key: `movie:radarr:${String(id)}`,
  kind: 'movie',
  service: 'radarr',
  slug: 'radarr',
  instance: 'Radarr',
  id,
  season: null,
  title: `Film ${String(id)}`,
  year: 2020,
  poster: null,
  sizeBytes,
  addedAt: null,
  lastWatchedAt: null,
  reasons: ['unwatched'],
  viewers: [],
  seerrRequestIds: [],
  monitored: true,
});

const orphan = (name: string, sizeBytes: number): OrphanEntry => ({
  key: `radarr:radarr:/movies/${name}`,
  kind: 'untracked',
  service: 'radarr',
  slug: 'radarr',
  instance: 'Radarr',
  path: `/movies/${name}`,
  name,
  folder: false,
  fileCount: 1,
  sizeBytes,
  modifiedAt: null,
  title: null,
  inMediaServer: null,
  missingFrom: [],
});

let env: MediaEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

const read = async (browser: TestBrowser) =>
  (await browser.get('/api/tableau-de-bord/widget/reclaimable')).json<DashboardReclaimable>();

describe('place récupérable', () => {
  it('rien de calculé : totaux à zéro, sans date', async () => {
    env = await mediaEnv();
    const body = await read(env.browser);
    expect(body.cleanup).toEqual({
      computedAt: null,
      running: false,
      error: null,
      count: 0,
      bytes: 0,
    });
    expect(body.orphans.computedAt).toBeNull();
    expect(body.top).toEqual([]);
  });

  it('totaux des deux calculs, plus gros titres du nettoyage d’abord, erreur signalée', async () => {
    env = await mediaEnv();
    const db = env.database.db;
    const items = Array.from({ length: 12 }, (_, i) => suggestion(i + 1, (i + 1) * GB));
    setSetting(db, 'task_cleanup_suggestions_result', {
      computedAt: AT,
      sources: { plex: 'ok', tracearr: 'unconfigured', seerr: 'unconfigured' },
      failed: [],
      unlinkedUsers: [],
      items,
    });
    setSetting(db, 'task_orphan_files_result', {
      computedAt: AT,
      servers: { plex: 'ok', emby: 'unconfigured', jellyfin: 'unconfigured' },
      mappings: [],
      failed: [],
      scannedFolders: 3,
      items: [orphan('a.mkv', 2 * GB), orphan('b.mkv', GB)],
    });
    setSetting(db, 'task_orphan_files_error', 'no_instance');

    const body = await read(env.browser);
    expect(body.cleanup).toMatchObject({ computedAt: AT, count: 12, bytes: 78 * GB, error: null });
    expect(body.orphans).toMatchObject({ count: 2, bytes: 3 * GB, error: 'no_instance' });
    expect(body.top).toHaveLength(10);
    expect(body.top[0]).toEqual({
      key: 'movie:radarr:12',
      service: 'radarr',
      slug: 'radarr',
      id: 12,
      season: null,
      title: 'Film 12',
      year: 2020,
      poster: null,
      sizeBytes: 12 * GB,
      reasons: ['unwatched'],
    });
    expect(body.top.at(-1)?.id).toBe(3);
  });

  it('refusée aux comptes non admins', async () => {
    env = await mediaEnv();
    await createUser(env.database, {
      email: 'autre@example.com',
      password: 'motdepasse2',
      role: 'user',
    });
    const { app } = env;
    const other = new TestBrowser(() => app);
    await other.login({ email: 'autre@example.com', password: 'motdepasse2' });
    expect((await other.get('/api/tableau-de-bord/widget/reclaimable')).statusCode).toBe(403);
  });
});
