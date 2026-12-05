// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâche « plex_metadata_refresh » (lot 42) : films et épisodes ajoutés depuis
// le dernier passage réussi (24 h au premier, 7 jours au plus), actualisés un
// par un ; un Plex injoignable ne fait pas avancer la fenêtre.

import { scheduledTaskSchema } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  FIRST_WINDOW_S,
  MAX_WINDOW_S,
  PLEX_METADATA_CURSOR_KEY,
  windowStart,
} from '../../../src/modules/plex-metadata/refresh';
import { applyServicePatch } from '../../../src/modules/services/config';
import { getSetting, setSetting } from '../../../src/modules/settings/settings';
import { NOW, mediaEnv, type MediaEnv } from '../media-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

const PLEX = 'http://plex.test:32400';
const RUN = '/api/admin/settings/tasks/plex_metadata_refresh/run';
const NOW_S = Math.floor(NOW / 1000);

describe('windowStart', () => {
  it('part du dernier passage réussi, 24 h au premier, 7 jours au plus', () => {
    expect(windowStart(NOW_S, undefined)).toBe(NOW_S - FIRST_WINDOW_S);
    expect(windowStart(NOW_S, NOW_S - 3600)).toBe(NOW_S - 3600);
    expect(windowStart(NOW_S, NOW_S - 30 * 86_400)).toBe(NOW_S - MAX_WINDOW_S);
    // Repère dans le futur (horloge reculée) ou illisible : première fenêtre.
    expect(windowStart(NOW_S, NOW_S + 60)).toBe(NOW_S - FIRST_WINDOW_S);
    expect(windowStart(NOW_S, 'x')).toBe(NOW_S - FIRST_WINDOW_S);
  });
});

describe('actualisation des métadonnées des derniers ajouts Plex', () => {
  let env: MediaEnv;
  let plex: FakeUpstream;

  beforeEach(async () => {
    env = await mediaEnv();
    plex = fakeUpstream(env.agent, PLEX);
    plex.on('GET /library/sections', {
      body: {
        MediaContainer: {
          Directory: [
            { key: '1', type: 'movie', title: 'Films' },
            { key: '2', type: 'show', title: 'Séries' },
            { key: '3', type: 'artist', title: 'Musique' },
          ],
        },
      },
    });
    plex.on('GET /library/sections/1/all', {
      body: { MediaContainer: { Metadata: [{ ratingKey: '11', type: 'movie' }] } },
    });
    plex.on('GET /library/sections/2/all', {
      body: {
        MediaContainer: {
          Metadata: [
            { ratingKey: '21', type: 'episode' },
            { ratingKey: '22', type: 'episode' },
          ],
        },
      },
    });
    for (const key of ['11', '21', '22']) plex.on(`PUT /library/metadata/${key}/refresh`, {});
    applyServicePatch(env.database.db, 'plex', { url: PLEX, apiKey: 'token' });
  });

  afterEach(async () => {
    await env.close();
  });

  const refreshed = () =>
    plex.calls.filter((call) => call.method === 'PUT').map((call) => call.path.split('/')[3]);

  it('actualise films et épisodes ajoutés dans la fenêtre, puis l’avance', async () => {
    const response = await env.browser.post(RUN);
    expect(response.statusCode).toBe(200);
    expect(scheduledTaskSchema.parse(response.json()).lastRun).toMatchObject({
      processed: 3,
      failed: [],
    });
    expect(refreshed()).toEqual(['11', '21', '22']);

    // Films (`type=1`) et épisodes (`type=4`) ajoutés depuis 24 h ; pas la musique.
    const lists = plex.calls.filter((call) => call.path.endsWith('/all'));
    expect(lists.map((call) => [call.path, call.query.get('type')])).toEqual([
      ['/library/sections/1/all', '1'],
      ['/library/sections/2/all', '4'],
    ]);
    for (const call of lists) {
      expect(call.query.get('addedAt>>')).toBe(String(NOW_S - FIRST_WINDOW_S));
    }
    expect(getSetting(env.database.db, PLEX_METADATA_CURSOR_KEY)).toBe(NOW_S);
  });

  it('repart du dernier passage réussi', async () => {
    setSetting(env.database.db, PLEX_METADATA_CURSOR_KEY, NOW_S - 7200);
    await env.browser.post(RUN);
    expect(plex.callsTo('GET /library/sections/1/all')[0]?.query.get('addedAt>>')).toBe(
      String(NOW_S - 7200),
    );
  });

  it('Plex injoignable : échec signalé, fenêtre inchangée', async () => {
    setSetting(env.database.db, PLEX_METADATA_CURSOR_KEY, NOW_S - 7200);
    plex.on('GET /library/sections/2/all', { status: 500, text: 'boom' });
    const response = await env.browser.post(RUN);
    expect(scheduledTaskSchema.parse(response.json()).lastRun).toMatchObject({
      processed: 0,
      failed: ['Plex'],
    });
    expect(refreshed()).toEqual([]);
    expect(getSetting(env.database.db, PLEX_METADATA_CURSOR_KEY)).toBe(NOW_S - 7200);
  });

  it('sans Plex configuré : rien à faire', async () => {
    applyServicePatch(env.database.db, 'plex', { enabled: false });
    const response = await env.browser.post(RUN);
    expect(scheduledTaskSchema.parse(response.json()).lastRun).toMatchObject({
      processed: 0,
      failed: [],
    });
    expect(plex.calls).toEqual([]);
  });
});
