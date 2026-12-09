// SPDX-License-Identifier: AGPL-3.0-or-later
// Résumé de la semaine (lot 39) : regroupement des imports, échéances
// hebdomadaires (heure locale), message de la notification, route (droits par
// instance, sections illisibles, instance en panne) et envoi par le bus
// (sans destinataire : aucun appel aux services). Réglage du jour et de
// l'heure dans Paramètres › Notifications.

import { notificationsResponseSchema, weeklyDigestSchema, type WeeklyDigest } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { translator } from '../../../src/i18n/translator';
import { groupImports, type ImportEvent } from '../../../src/modules/weekly-digest/digest';
import {
  digestMessageValues,
  nextOccurrence,
  occurrenceKey,
  previousOccurrence,
} from '../../../src/modules/weekly-digest/service';
import { TestBrowser } from '../../helpers';
import { NOW, mediaEnv, movie, series, type MediaEnv } from '../media-env';

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();

function event(key: string, date: string, overrides: Partial<ImportEvent> = {}): ImportEvent {
  return {
    key,
    id: 1,
    slug: 'films',
    title: key,
    subtitle: null,
    poster: null,
    date,
    ...overrides,
  };
}

describe('regroupement des imports', () => {
  it('compte les fichiers par titre et trie par dernier import', () => {
    const items = groupImports([
      event('a', '2026-11-20T10:00:00.000Z'),
      event('b', '2026-11-21T10:00:00.000Z'),
      event('a', '2026-11-22T08:00:00.000Z'),
    ]);
    expect(items.map((item) => [item.title, item.count, item.importedAt])).toEqual([
      ['a', 2, '2026-11-22T08:00:00.000Z'],
      ['b', 1, '2026-11-21T10:00:00.000Z'],
    ]);
  });
});

describe('échéances', () => {
  // Heure locale du serveur : les dates sont construites dans le même fuseau.
  const monday9 = { day: 1, hour: 9 };

  it('dernière et prochaine échéance', () => {
    // Mercredi 25/11/2026 15:00 : dernière le lundi 23 à 9 h, prochaine le 30.
    const now = new Date(2026, 10, 25, 15).getTime();
    expect(previousOccurrence(monday9, now)).toEqual(new Date(2026, 10, 23, 9));
    expect(nextOccurrence(monday9, now)).toEqual(new Date(2026, 10, 30, 9));
    expect(occurrenceKey(previousOccurrence(monday9, now))).toBe('2026-11-23');
  });

  it("le jour même : avant l'heure, la semaine précédente ; à l'heure, aujourd'hui", () => {
    const before = new Date(2026, 10, 23, 8, 59).getTime();
    expect(previousOccurrence(monday9, before)).toEqual(new Date(2026, 10, 16, 9));
    expect(nextOccurrence(monday9, before)).toEqual(new Date(2026, 10, 23, 9));
    const at = new Date(2026, 10, 23, 9).getTime();
    expect(previousOccurrence(monday9, at)).toEqual(new Date(2026, 10, 23, 9));
    expect(nextOccurrence(monday9, at)).toEqual(new Date(2026, 10, 30, 9));
  });

  it('dimanche (jour 7)', () => {
    const now = new Date(2026, 10, 25, 15).getTime();
    expect(nextOccurrence({ day: 7, hour: 20 }, now)).toEqual(new Date(2026, 10, 29, 20));
  });
});

describe('message de la notification', () => {
  const section = (available: boolean, total: number) => ({
    available,
    total,
    items: [],
    failed: [],
  });
  const rank = (label: string, plays: number) => ({
    id: label,
    label,
    poster: null,
    userKey: null,
    plays,
    watchTimeMs: 0,
  });
  const digest = (watched: WeeklyDigest['watched']): WeeklyDigest => ({
    from: iso(NOW - 7 * DAY),
    to: iso(NOW),
    additions: {
      movies: section(true, 3),
      episodes: section(true, 1),
      albums: section(false, 0),
      books: section(true, 0),
    },
    watched,
  });

  it('ajouts des services disponibles et titre le plus regardé', async () => {
    const t = await translator('fr');
    const summary = {
      range: 7,
      available: true,
      totals: { plays: 10, watchTimeMs: 0, viewers: 2, transcodePercent: null },
      topUsers: [],
      topMovies: [rank('Dune', 2)],
      topShows: [rank('Severance', 5)],
      topClients: [],
      daily: [],
      truncated: false,
    };
    const values = digestMessageValues(digest({ source: 'tracearr', summary }), t);
    expect(values).toEqual({ additions: '3 films, 1 épisode, 0 livre', top: 'Severance' });
    expect(t('notifications.ntfy.weekly_digest.message', values)).toBe(
      'Ajouts : 3 films, 1 épisode, 0 livre. Le plus regardé : Severance.',
    );
  });

  it('sans source de visionnage : pas de titre', async () => {
    const t = await translator('en');
    const values = digestMessageValues(digest(null), t);
    expect(t('notifications.ntfy.weekly_digest.message', values)).toBe(
      'Imported: 3 movies, 1 episode, 0 books.',
    );
  });
});

describe('route et envoi', () => {
  let env: MediaEnv;
  afterEach(async () => {
    vi.restoreAllMocks();
    await env.close();
  });

  /** Imports : un film dans la semaine, un trop ancien, un autre événement, un film retiré. */
  function seedRadarr(target: MediaEnv) {
    target.up.radarr.on('GET /api/v3/movie', {
      body: [movie(1, { title: 'Dune', hasFile: true }), movie(2, { hasFile: true })],
    });
    target.up.radarr.on('GET /api/v3/history/since', {
      body: [
        { movieId: 1, eventType: 'downloadFolderImported', date: iso(NOW - DAY) },
        { movieId: 2, eventType: 'downloadFolderImported', date: iso(NOW - 8 * DAY) },
        { movieId: 2, eventType: 'grabbed', date: iso(NOW - DAY) },
        { movieId: 99, eventType: 'downloadFolderImported', date: iso(NOW - DAY) },
      ],
    });
    target.up.radarr4k.on('GET /api/v3/history/since', { body: [] });
    target.up.sonarr.on('GET /api/v3/series', { body: [series(4, { title: 'Severance' })] });
    target.up.sonarr.on('GET /api/v3/history/since', {
      body: [1, 2, 3].map((n) => ({
        seriesId: 4,
        episodeId: n,
        eventType: 'downloadFolderImported',
        date: iso(NOW - n * DAY),
      })),
    });
  }

  it('anonyme : 401', async () => {
    env = await mediaEnv();
    const { app } = env;
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/resume-semaine')).statusCode).toBe(401);
  });

  it('admin : films et épisodes importés, sections sans service indisponibles', async () => {
    env = await mediaEnv();
    seedRadarr(env);
    const response = await env.browser.get('/api/resume-semaine');
    expect(response.statusCode).toBe(200);
    const digest = weeklyDigestSchema.parse(response.json());
    expect(digest.from).toBe(iso(NOW - 7 * DAY));
    expect(digest.additions.movies).toMatchObject({ available: true, total: 1, failed: [] });
    expect(digest.additions.movies.items).toMatchObject([
      { id: 1, slug: env.radarr.slug, title: 'Dune', subtitle: '2001', count: 1 },
    ]);
    // Trois épisodes d'une même série.
    expect(digest.additions.episodes).toMatchObject({ available: true, total: 3 });
    expect(digest.additions.episodes.items).toMatchObject([{ title: 'Severance', count: 3 }]);
    expect(digest.additions.albums.available).toBe(false);
    expect(digest.additions.books.available).toBe(false);
    expect(digest.watched).toBeNull();
    // Seuls les imports sont demandés, depuis sept jours.
    const call = env.up.radarr.callsTo('GET /api/v3/history/since')[0];
    expect(call?.query.get('eventType')).toBe('downloadFolderImported');
    expect(call?.query.get('date')).toBe(`${iso(NOW - 7 * DAY).slice(0, 19)}Z`);
  });

  it('instance en panne : nommée, sans vider la section', async () => {
    env = await mediaEnv();
    seedRadarr(env);
    env.up.radarr4k.on('GET /api/v3/history/since', { status: 500, body: {} });
    const digest = weeklyDigestSchema.parse((await env.browser.get('/api/resume-semaine')).json());
    expect(digest.additions.movies.total).toBe(1);
    expect(digest.additions.movies.failed).toEqual([env.radarr4k.name]);
  });

  it('utilisateur : seulement les instances lisibles', async () => {
    env = await mediaEnv({
      role: 'user',
      permissions: ({ sonarr }) => ({ [`sonarr:${sonarr.slug}`]: 'read' }),
    });
    seedRadarr(env);
    const digest = weeklyDigestSchema.parse((await env.browser.get('/api/resume-semaine')).json());
    expect(digest.additions.movies.available).toBe(false);
    expect(digest.additions.episodes.total).toBe(3);
    expect(env.up.radarr.callsTo('GET /api/v3/history/since')).toHaveLength(0);
  });

  it('réglage : jour, heure et prochain envoi', async () => {
    env = await mediaEnv();
    const initial = notificationsResponseSchema.parse(
      (await env.browser.get('/api/admin/settings/notifications')).json(),
    );
    expect(initial.digest).toMatchObject({ day: 1, hour: 9 });
    const saved = await env.browser.post('/api/admin/settings/notifications', {
      publicUrl: '',
      digest: { day: 5, hour: 18 },
    });
    expect(saved.statusCode).toBe(200);
    const body = notificationsResponseSchema.parse(saved.json());
    expect(body.digest).toMatchObject({ day: 5, hour: 18 });
    expect(new Date(body.digest.nextAt)).toEqual(nextOccurrence({ day: 5, hour: 18 }, NOW));
    // Adresse seule : le résumé garde son réglage.
    const again = await env.browser.post('/api/admin/settings/notifications', {
      publicUrl: 'https://hubarr.test',
    });
    expect(notificationsResponseSchema.parse(again.json()).digest).toMatchObject({
      day: 5,
      hour: 18,
    });
    // Valeurs hors bornes refusées.
    const invalid = await env.browser.post('/api/admin/settings/notifications', {
      publicUrl: '',
      digest: { day: 8, hour: 9 },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it('envoi : sans destinataire, aucun appel ; sinon notification de la semaine', async () => {
    env = await mediaEnv();
    seedRadarr(env);
    const emit = vi.spyOn(env.app.notifications, 'emit').mockResolvedValue('sent');
    const occurrence = previousOccurrence({ day: 1, hour: 9 }, NOW);

    await env.app.weeklyDigest.send(occurrence);
    expect(emit).not.toHaveBeenCalled();
    expect(env.up.radarr.callsTo('GET /api/v3/history/since')).toHaveLength(0);

    vi.spyOn(env.app.notifications, 'hasRecipients').mockReturnValue(true);
    await env.app.weeklyDigest.send(occurrence);
    expect(emit).toHaveBeenCalledWith('weekly_digest', {
      key: occurrenceKey(occurrence),
      values: { additions: '1 movie, 3 episodes', top: 'none' },
      path: '/resume-semaine',
    });
  });
});
