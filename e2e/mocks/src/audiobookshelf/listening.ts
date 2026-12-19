// SPDX-License-Identifier: AGPL-3.0-or-later
// Sessions d'écoute du faux Audiobookshelf (#619), à la forme relevée sur
// Audiobookshelf 2.39.0 (`GET /api/me/listening-sessions`) : sessions du
// simple utilisateur sur les 400 derniers jours, la plus récemment mise à
// jour d'abord, paginées par `itemsPerPage` et `page`. Elles suivent un
// motif fixe à partir d'aujourd'hui (pas de hasard) : écoute presque tous
// les jours (série en cours de 5 jours), le matin et le soir, sur quatre
// livres audio, plus un épisode de podcast que Hubarr écarte.

import { ITEMS } from './fixtures';
import type { AudiobookshelfKeyUser } from './fixtures';

const DAY = 86_400_000;
const HISTORY_DAYS = 400;

/** Livres écoutés, avec leur genre (relevé dans `mediaMetadata.genres`). */
const LISTENED: { id: string; genre: string | null }[] = [
  { id: '198bc113-49b2-40bd-9c40-e80ff514eb6a', genre: 'Science Fiction' },
  { id: '7d0e3c3a-5a8f-4b0e-9a34-0c2f1f7d6e11', genre: 'Classics' },
  { id: 'd6a4f5e7-9e0b-4fb0-8b3c-4d5e6f708192', genre: 'Fantasy' },
  { id: 'c5f3e4d6-8d9a-4eaf-9a2b-3c4d5e6f7081', genre: null },
];

function itemAt(index: number) {
  const item = LISTENED[index % LISTENED.length];
  if (item === undefined) throw new Error('no listened book');
  return item;
}

function session(item: (typeof LISTENED)[number], startedAt: number, seconds: number, n: number) {
  const book = ITEMS.find((entry) => entry.id === item.id);
  const date = new Date(startedAt);
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    id: `session-${String(n)}`,
    userId: '979095ee-69c1-4e54-bbbe-f9498c17b365',
    libraryId: book?.libraryId ?? 'lib-audiobooks',
    libraryItemId: item.id,
    bookId: `book-${item.id.slice(0, 8)}`,
    episodeId: null,
    mediaType: 'book',
    mediaMetadata: {
      title: book?.title ?? 'Unknown',
      subtitle: null,
      authors: book?.author === null || book === undefined ? [] : [{ id: 'a', name: book.author }],
      narrators: [],
      series: [],
      genres: item.genre === null ? [] : [item.genre],
      description: 'A long description that Hubarr never reads.',
    },
    chapters: [],
    displayTitle: book?.title ?? 'Unknown',
    displayAuthor: book?.author ?? '',
    coverPath: '/metadata/items/cover.jpg',
    duration: 58_000,
    playMethod: 0,
    mediaPlayer: 'html5',
    deviceInfo: { id: 'device', clientName: 'Abs Web', ipAddress: '10.0.0.2' },
    serverVersion: '2.39.0',
    date: `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    dayOfWeek: date.toLocaleDateString('en-US', { weekday: 'long' }),
    timeListening: seconds,
    startTime: 0,
    currentTime: seconds,
    startedAt,
    updatedAt: startedAt + seconds * 1000,
  };
}

/** Toutes les sessions du simple utilisateur, la plus récente d'abord. */
export function listeningSessions(now = Date.now()) {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const sessions = [];
  let n = 0;
  for (let ago = 0; ago < HISTORY_DAYS; ago += 1) {
    // Jours sans écoute : le 6e jour (série en cours de 5 jours), puis un sur trois.
    if (ago === 5 || (ago > 5 && ago % 3 === 0)) continue;
    const day = midnight.getTime() - ago * DAY;
    const item = itemAt(ago);
    // Aujourd'hui : une seule session, à minuit et quart, pour qu'elle soit déjà passée.
    if (ago === 0) {
      sessions.push(session(item, day + 15 * 60_000, 20 * 60, n++));
      continue;
    }
    sessions.push(session(item, day + 7 * 3_600_000 + 30 * 60_000, 25 * 60, n++));
    if (ago % 2 === 0) sessions.push(session(item, day + 21 * 3_600_000, 75 * 60, n++));
  }
  sessions.push({ ...session(itemAt(0), midnight.getTime() - DAY, 600, n), mediaType: 'podcast' });
  return sessions.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Réponse de `GET /api/me/listening-sessions` : sessions du simple utilisateur seulement. */
export function listeningSessionsPage(
  user: AudiobookshelfKeyUser,
  itemsPerPage: number,
  page: number,
) {
  const all = user === 'read' ? listeningSessions() : [];
  const size = itemsPerPage > 0 ? itemsPerPage : 10;
  return {
    total: all.length,
    numPages: Math.ceil(all.length / size),
    page,
    itemsPerPage: size,
    sessions: all.slice(page * size, page * size + size),
  };
}
