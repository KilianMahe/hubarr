// SPDX-License-Identifier: AGPL-3.0-or-later
// Changement de fiche TVDB d'une série (Vikunja #297) : ordre des appels,
// réglages repris, refus sans modification, retour arrière.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rematchSeasons } from '../../../src/modules/series/rematch';
import { rawSeries, sonarrEnv, warmSeries, type SonarrEnv } from './sonarr-env';

const OLD = rawSeries(1, {
  title: 'Mauvaise fiche',
  path: '/tv/Ma série',
  qualityProfileId: 4,
  monitorNewItems: 'none',
  seasonFolder: true,
  seriesType: 'anime',
  tags: [7],
  seasons: [
    { seasonNumber: 0, monitored: false },
    { seasonNumber: 1, monitored: true },
    { seasonNumber: 2, monitored: false },
  ],
});
/** Résultat de recherche : pas d'id, réglages par défaut de Sonarr. */
const TARGET = {
  title: 'Bonne fiche',
  tvdbId: 5000,
  year: 2020,
  qualityProfileId: 0,
  seasons: [0, 1, 2, 3].map((seasonNumber) => ({ seasonNumber, monitored: true })),
};

describe('suivi des saisons', () => {
  it('repris par numéro ; saison inconnue selon « nouvelles saisons », jamais les spéciaux', () => {
    const flags = (monitorNewItems: 'all' | 'none', seasons = OLD.seasons) =>
      rematchSeasons({ seasons, monitorNewItems }, TARGET).map((season) => season.monitored);
    expect(flags('all')).toEqual([false, true, false, true]);
    expect(flags('none')).toEqual([false, true, false, false]);
    expect(flags('all', [])).toEqual([false, true, true, true]);
  });
});

describe('route', () => {
  let env: SonarrEnv;
  beforeEach(async () => {
    env = await sonarrEnv();
    await warmSeries(env, [OLD]);
    env.sonarr.on('GET', '/api/v3/series/1', OLD);
    env.sonarr.on('GET', '/api/v3/series/lookup', [TARGET]);
    env.sonarr.on('DELETE', '/api/v3/series/1', {});
  });
  afterEach(() => env.close());

  const rematch = (tvdbId = 5000) => env.browser.post(env.url('/1/rematch'), { tvdbId });
  const writes = () =>
    env.sonarr.calls.filter((call) => call.method !== 'GET').map((call) => call.method);
  const posts = () =>
    env.sonarr
      .callsTo('POST', '/api/v3/series')
      .map((call) => call.body as Record<string, unknown>);

  it('retire sans les fichiers, puis ajoute sur le même dossier avec les mêmes réglages', async () => {
    env.sonarr.on('POST', '/api/v3/series', { ...TARGET, id: 9, path: '/tv/Ma série' });
    const response = await rematch();
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ ok: true, series: { id: 9, title: 'Bonne fiche' } });
    expect(writes()).toEqual(['DELETE', 'POST']);
    const query = env.sonarr.callsTo('DELETE', '/api/v3/series/1')[0]?.query;
    expect(query?.get('deleteFiles')).toBe('false');
    expect(query?.get('addImportListExclusion')).toBe('false');
    expect(posts()[0]).toMatchObject({
      tvdbId: 5000,
      path: '/tv/Ma série',
      qualityProfileId: 4,
      monitored: true,
      monitorNewItems: 'none',
      seasonFolder: true,
      seriesType: 'anime',
      tags: [7],
      addOptions: { monitor: 'skip', searchForMissingEpisodes: false },
    });
    expect(posts()[0]).not.toHaveProperty('id');
    expect(env.libraryCached()).toBe(false);
  });

  it('refus sans rien modifier : même fiche, déjà présente, introuvable, série absente', async () => {
    const same = await rematch(1001);
    expect(same.statusCode).toBe(400);
    expect(same.json()).toMatchObject({ details: { reason: 'same_series' } });

    env.sonarr.on('GET', '/api/v3/series', [OLD, rawSeries(2, { tvdbId: 5000 })]);
    expect((await rematch()).json()).toMatchObject({ details: { reason: 'already_in_library' } });

    env.sonarr.on('GET', '/api/v3/series', [OLD]);
    env.sonarr.on('GET', '/api/v3/series/lookup', []);
    const unknown = await rematch();
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toMatchObject({ details: { reason: 'not_found' } });

    expect((await env.browser.post(env.url('/99/rematch'), { tvdbId: 5000 })).statusCode).toBe(404);
    expect(writes()).toEqual([]);
  });

  it('retrait refusé par Sonarr, série toujours là : aucun ajout', async () => {
    env.sonarr.on('DELETE', '/api/v3/series/1', { message: 'non' }, 500);
    expect((await rematch()).statusCode).toBe(502);
    expect(posts()).toEqual([]);
  });

  it('ajout refusé : ancienne fiche remise, nouvel id renvoyé', async () => {
    env.sonarr.onCall('POST', '/api/v3/series', (call) =>
      (call.body as { tvdbId: number }).tvdbId === 5000
        ? { status: 400, body: [{ errorMessage: 'Refusé' }] }
        : { status: 201, body: { ...OLD, id: 12 } },
    );
    const response = await rematch();
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({ details: { reason: 'restored', seriesId: 12 } });
    expect(posts()[1]).toMatchObject({
      tvdbId: 1001,
      path: '/tv/Ma série',
      seasons: OLD.seasons,
    });
    expect(posts()[1]).not.toHaveProperty('id');
  });

  it('ajout en erreur mais série bien ajoutée : succès, sans retour arrière', async () => {
    env.sonarr.onCall('POST', '/api/v3/series', () => {
      env.sonarr.on('GET', '/api/v3/series', [{ ...TARGET, id: 9 }]);
      return { status: 500, body: { message: 'délai' } };
    });
    const response = await rematch();
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ series: { id: 9 } });
    expect(posts()).toHaveLength(1);
  });

  it('ni ajout ni retour arrière : dossier et identifiant donnés', async () => {
    env.sonarr.on('GET', '/api/v3/series', []);
    env.sonarr.on('POST', '/api/v3/series', { message: 'non' }, 500);
    expect((await rematch()).json()).toMatchObject({
      details: { reason: 'lost', path: '/tv/Ma série', tvdbId: 1001 },
    });
  });
});
