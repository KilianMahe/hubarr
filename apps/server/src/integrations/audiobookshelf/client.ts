// SPDX-License-Identifier: AGPL-3.0-or-later
// Client de l'API REST d'Audiobookshelf (#616), sur `integrations/http` : clé
// d'API (Audiobookshelf 2.26 et après) en `Authorization: Bearer`. Une clé
// porte les droits de l'utilisateur auquel elle est liée : Hubarr ne fait que
// lire, la clé d'un simple utilisateur (ni administrateur, ni droit de
// modifier, supprimer ou envoyer des livres) suffit, et elle peut être limitée
// aux bibliothèques de cet utilisateur.
//
// Relevé sur Audiobookshelf 2.39 : `GET /api/me` valide la clé (401 pour une
// clé inconnue, désactivée ou expirée) et donne le type et les droits de
// l'utilisateur ; `GET /status`, public, donne la version ; `GET
// /api/items/{id}/cover` sert la couverture d'un livre (WebP réduit avec
// `width`, 404 sans couverture).
//
// `/api/me` renvoie aussi l'ancien jeton de session de l'utilisateur
// (`token`) : il n'est jamais lu, ni journalisé, ni renvoyé.
//
// Widgets de l'accueil (#617) : bibliothèques (`/api/libraries`), derniers
// livres ajoutés (`/api/libraries/{id}/items` triés par date d'ajout), écoutes
// en cours (`/api/me/items-in-progress`, progression dans `mediaProgress` de
// `/api/me`), toujours pour l'utilisateur de la clé (normalisation dans
// `normalize.ts`).
//
// Pages de la famille Livres (#618) : toute la bibliothèque au format réduit
// (filtres, tris et pages calculés par Hubarr, `library.ts`), rayons
// personnalisés (`/api/libraries/{id}/personalized`), auteurs et séries de
// chaque bibliothèque, fiches d'un livre (`/api/items/{id}?expanded=1`), d'une
// série (`/api/series/{id}` puis ses livres, `filter=series.<id en base64>`)
// et d'un auteur (`/api/authors/{id}?include=items`), portrait d'un auteur
// (`/api/authors/{id}/image`, 404 sans portrait).
//
// « Mon Audiobookshelf » (#619), avec la clé personnelle d'un compte :
// utilisateur de la clé (`/api/me`), toutes ses sessions d'écoute
// (`/api/me/listening-sessions`, statistiques calculées dans `listening.ts`)
// et livres qu'il a terminés (`/api/libraries/{id}/items`, filtre
// `progress.<« finished » en base64>`).

import type {
  AudiobookshelfAuthor,
  AudiobookshelfBook,
  AudiobookshelfFinishedBook,
  AudiobookshelfBookDetail,
  AudiobookshelfSeries,
  AudiobookshelfShelves,
  AudiobookshelfStats,
  ServiceTestWarning,
} from '@hubarr/shared';
import { fetchImage, type ProxiedImage } from '../activity/common';
import type { HttpClient } from '../http';
import {
  authorRows,
  catalogEntries,
  normalizeAuthorDetail,
  normalizeBookDetail,
  normalizeSeriesDetail,
  normalizeShelves,
  seriesHeader,
  seriesRows,
  seriesTotal,
  type AudiobookshelfCatalog,
} from './library';
import { finishedBooks, normalizeSessionsPage, type ListeningSession } from './listening';
import {
  AUDIOBOOKSHELF_SHELF_LIMIT,
  bookLibraries,
  mergeRecent,
  normalizeInProgress,
  normalizeItemsPage,
  progressByItem,
  type AudiobookshelfLibraryInfo,
  type ItemProgress,
} from './normalize';

/** Délai par défaut des appels à Audiobookshelf. */
export const AUDIOBOOKSHELF_DEFAULT_TIMEOUT_MS = 10_000;

/** Délai des lectures d'une bibliothèque entière (pages de la famille Livres). */
export const AUDIOBOOKSHELF_LIST_TIMEOUT_MS = 60_000;

/** Largeur des couvertures demandées à Audiobookshelf (affiches de Hubarr). */
export const AUDIOBOOKSHELF_COVER_WIDTH = 400;

/** Séries lues par page de `/api/libraries/{id}/series`, et pages lues au plus. */
const SERIES_PAGE_SIZE = 500;
const SERIES_MAX_PAGES = 20;

/** Sessions d'écoute lues par page, et pages lues au plus (20 000 sessions). */
const SESSIONS_PAGE_SIZE = 500;
const SESSIONS_MAX_PAGES = 40;

/** Droits d'un utilisateur d'Audiobookshelf qui écrivent dans la bibliothèque. */
const WRITE_PERMISSIONS = ['update', 'delete', 'upload'] as const;

/** Types d'utilisateurs d'Audiobookshelf qui administrent le serveur. */
const ADMIN_TYPES: ReadonlySet<string> = new Set(['root', 'admin']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Avertissements sur l'utilisateur d'une clé, d'après `GET /api/me` :
 * administrateur (qui a d'office tous les droits), sinon droits d'écriture.
 * Réponse illisible : aucun avertissement.
 */
export function keyWarningsOf(me: unknown): ServiceTestWarning[] {
  if (!isRecord(me)) return [];
  if (typeof me.type === 'string' && ADMIN_TYPES.has(me.type)) return ['audiobookshelf_admin'];
  const permissions = isRecord(me.permissions) ? me.permissions : {};
  return WRITE_PERMISSIONS.some((name) => permissions[name] === true)
    ? ['audiobookshelf_write']
    : [];
}

/** Version (`2.39.0`) de la réponse de `/status`, `null` si elle n'y est pas. */
export function versionOf(status: unknown): string | null {
  if (!isRecord(status)) return null;
  const version = status.serverVersion;
  return typeof version === 'string' && version.trim() !== '' ? version.trim() : null;
}

export class AudiobookshelfClient {
  constructor(private readonly http: HttpClient) {}

  /** Version installée, `null` si Audiobookshelf ne la donne pas. */
  async version(): Promise<string | null> {
    return versionOf(await this.http.get('/status'));
  }

  /** Avertissements sur la clé (utilisateur administrateur ou qui peut écrire). */
  async keyWarnings(): Promise<ServiceTestWarning[]> {
    return keyWarningsOf(await this.http.get('/api/me'));
  }

  /**
   * Utilisateur de la clé, pour la clé personnelle du Profil (#619) :
   * `invalid_key` si Audiobookshelf la refuse (401, 403), `unreachable` s'il
   * ne répond pas comme prévu.
   */
  async account(): Promise<
    { status: 'ok'; name: string | null } | { status: 'invalid_key' | 'unreachable' }
  > {
    const me = await this.http.probe({ path: '/api/me' });
    if (me.status === 401 || me.status === 403) return { status: 'invalid_key' };
    if (me.status !== 200 || me.body === null) return { status: 'unreachable' };
    let profile: unknown;
    try {
      profile = JSON.parse(me.body);
    } catch {
      return { status: 'unreachable' };
    }
    if (!isRecord(profile)) return { status: 'unreachable' };
    const name = profile.username;
    return {
      status: 'ok',
      name: typeof name === 'string' && name.trim() !== '' ? name.trim() : null,
    };
  }

  /**
   * Sessions d'écoute de livres audio de l'utilisateur de la clé (#619), la
   * plus récemment mise à jour d'abord ; au plus `SESSIONS_MAX_PAGES` pages.
   */
  async listeningSessions(): Promise<ListeningSession[]> {
    const path = '/api/me/listening-sessions';
    const sessions: ListeningSession[] = [];
    for (let page = 0; page < SESSIONS_MAX_PAGES; page += 1) {
      const result = normalizeSessionsPage(
        await this.http.get(
          path,
          { itemsPerPage: SESSIONS_PAGE_SIZE, page },
          { timeoutMs: AUDIOBOOKSHELF_LIST_TIMEOUT_MS },
        ),
        path,
      );
      sessions.push(...result.sessions);
      if (page + 1 >= result.pages) break;
    }
    return sessions;
  }

  /** Livres audio terminés par l'utilisateur de la clé (#619), le plus récent d'abord. */
  async finished(sessions: readonly ListeningSession[]): Promise<AudiobookshelfFinishedBook[]> {
    const [libraries, progress] = await Promise.all([this.libraries(), this.progress()]);
    const filter = `progress.${Buffer.from('finished').toString('base64')}`;
    const pages = await Promise.all(
      libraries.map(async ({ id }) => {
        const path = `/api/libraries/${encodeURIComponent(id)}/items`;
        const raw = await this.http.get(
          path,
          { minified: 1, limit: 0, filter },
          { timeoutMs: AUDIOBOOKSHELF_LIST_TIMEOUT_MS },
        );
        return catalogEntries(raw, progress, path).map(({ book }) => ({
          id: book.id,
          title: book.title,
          author: book.author,
          progress: book.progress,
          hasCover: book.hasCover,
          coverVersion: book.coverVersion,
          addedAt: book.addedAt,
          listenedAt: book.listenedAt,
          durationSeconds: book.durationSeconds,
        }));
      }),
    );
    return finishedBooks(pages.flat(), progress, sessions);
  }

  /** Bibliothèques de livres visibles par la clé (podcasts exclus). */
  async libraries(): Promise<AudiobookshelfLibraryInfo[]> {
    const path = '/api/libraries';
    return bookLibraries(await this.http.get(path), path);
  }

  /** Progression de l'utilisateur de la clé, par livre. */
  async progress(): Promise<Map<string, ItemProgress>> {
    return progressByItem(await this.http.get('/api/me'));
  }

  /**
   * Derniers livres audio ajoutés à chaque bibliothèque et nombre de livres
   * de chacune. Le double de livres est demandé : les livres sans fichier
   * audio ou dont les fichiers manquent sont écartés ensuite.
   */
  async #libraryPages(limit: number) {
    const libraries = await this.libraries();
    return Promise.all(
      libraries.map(async ({ id }) => {
        const path = `/api/libraries/${encodeURIComponent(id)}/items`;
        return normalizeItemsPage(
          await this.http.get(path, { sort: 'addedAt', desc: 1, limit: limit * 2, minified: 1 }),
          path,
        );
      }),
    );
  }

  /** Derniers livres audio ajoutés, le plus récent d'abord. */
  async recent(limit = AUDIOBOOKSHELF_SHELF_LIMIT): Promise<AudiobookshelfBook[]> {
    const pages = await this.#libraryPages(limit);
    return mergeRecent(
      pages.map((page) => page.books),
      limit,
    );
  }

  /** Écoutes en cours de l'utilisateur de la clé, la plus récente d'abord. */
  async listening(limit = AUDIOBOOKSHELF_SHELF_LIMIT): Promise<AudiobookshelfBook[]> {
    const path = '/api/me/items-in-progress';
    const [items, me] = await Promise.all([
      this.http.get(path, { limit: limit * 2 }),
      this.http.get('/api/me'),
    ]);
    return normalizeInProgress(items, progressByItem(me), path, limit);
  }

  /** Chiffres des bibliothèques de livres visibles par la clé. */
  async stats(): Promise<AudiobookshelfStats> {
    const pages = await this.#libraryPages(1);
    return {
      libraries: pages.length,
      audiobooks: pages.reduce((sum, page) => sum + page.total, 0),
    };
  }

  /** Livres audio de toutes les bibliothèques, avec la progression de l'utilisateur de la clé. */
  async catalog(): Promise<AudiobookshelfCatalog> {
    const [libraries, progress] = await Promise.all([this.libraries(), this.progress()]);
    const pages = await Promise.all(
      libraries.map(async ({ id }) => {
        const path = `/api/libraries/${encodeURIComponent(id)}/items`;
        const raw = await this.http.get(
          path,
          { minified: 1, limit: 0 },
          {
            timeoutMs: AUDIOBOOKSHELF_LIST_TIMEOUT_MS,
          },
        );
        return catalogEntries(raw, progress, path);
      }),
    );
    return { libraries, entries: pages.flat() };
  }

  /** Onglet Écoute : écoutes en cours et suite des séries commencées. */
  async shelves(): Promise<AudiobookshelfShelves> {
    const [libraries, progress] = await Promise.all([this.libraries(), this.progress()]);
    const path = '/api/libraries/{id}/personalized';
    const responses = await Promise.all(
      libraries.map(({ id }) =>
        this.http.get(`/api/libraries/${encodeURIComponent(id)}/personalized`, {
          limit: AUDIOBOOKSHELF_SHELF_LIMIT,
        }),
      ),
    );
    return normalizeShelves(responses, progress, path);
  }

  /** Auteurs de toutes les bibliothèques, comptés sur les livres audio du catalogue. */
  async authors(catalog: AudiobookshelfCatalog) {
    const path = '/api/libraries/{id}/authors';
    const responses = await Promise.all(
      catalog.libraries.map(async ({ id }) => ({
        libraryId: id,
        raw: await this.http.get(`/api/libraries/${encodeURIComponent(id)}/authors`, undefined, {
          timeoutMs: AUDIOBOOKSHELF_LIST_TIMEOUT_MS,
        }),
      })),
    );
    return authorRows(responses, catalog, path);
  }

  /** Séries de toutes les bibliothèques (pages de `SERIES_PAGE_SIZE`). */
  async seriesList() {
    const [libraries, progress] = await Promise.all([this.libraries(), this.progress()]);
    const perLibrary = await Promise.all(
      libraries.map(async ({ id }) => {
        const path = `/api/libraries/${encodeURIComponent(id)}/series`;
        const rows = [];
        for (let page = 0; page < SERIES_MAX_PAGES; page += 1) {
          const raw = await this.http.get(
            path,
            { minified: 1, limit: SERIES_PAGE_SIZE, page },
            { timeoutMs: AUDIOBOOKSHELF_LIST_TIMEOUT_MS },
          );
          rows.push(...seriesRows(raw, progress, path));
          if ((page + 1) * SERIES_PAGE_SIZE >= seriesTotal(raw)) break;
        }
        return rows;
      }),
    );
    return perLibrary.flat();
  }

  /** Fiche d'un livre ; `null` pour un podcast, un ebook seul ou des fichiers manquants. */
  async book(id: string): Promise<AudiobookshelfBookDetail | null> {
    const [raw, libraries] = await Promise.all([
      this.http.get(`/api/items/${encodeURIComponent(id)}`, { expanded: 1, include: 'progress' }),
      this.libraries(),
    ]);
    return normalizeBookDetail(raw, libraries);
  }

  /** Fiche d'une série : ses livres audio dans l'ordre des tomes. */
  async series(id: string): Promise<AudiobookshelfSeries> {
    const path = `/api/series/${encodeURIComponent(id)}`;
    const [header, progress] = await Promise.all([
      this.http.get(path).then((raw) => seriesHeader(raw, path)),
      this.progress(),
    ]);
    const itemsPath = `/api/libraries/${encodeURIComponent(header.libraryId)}/items`;
    const items = await this.http.get(
      itemsPath,
      {
        minified: 1,
        limit: 0,
        filter: `series.${Buffer.from(header.id).toString('base64')}`,
      },
      { timeoutMs: AUDIOBOOKSHELF_LIST_TIMEOUT_MS },
    );
    return normalizeSeriesDetail(header, items, progress, itemsPath);
  }

  /** Fiche d'un auteur : présentation, portrait et livres audio. */
  async author(id: string): Promise<AudiobookshelfAuthor> {
    const path = `/api/authors/${encodeURIComponent(id)}`;
    const [raw, progress] = await Promise.all([
      this.http.get(path, { include: 'items' }),
      this.progress(),
    ]);
    return normalizeAuthorDetail(raw, progress, path);
  }

  /** Portrait d'un auteur, `null` s'il n'en a pas. */
  authorImage(id: string, version?: string): Promise<ProxiedImage | null> {
    return fetchImage(this.http, `/api/authors/${encodeURIComponent(id)}/image`, {
      width: AUDIOBOOKSHELF_COVER_WIDTH,
      ...(version === undefined || version === '' ? {} : { ts: version }),
    });
  }

  /**
   * Couverture d'un livre, réduite à `AUDIOBOOKSHELF_COVER_WIDTH` ; `null` si
   * le livre n'en a pas ou n'est pas visible par la clé. `version` (date de
   * mise à jour du livre) ne sert qu'à distinguer deux versions dans les caches.
   */
  cover(id: string, version?: string): Promise<ProxiedImage | null> {
    return fetchImage(this.http, `/api/items/${encodeURIComponent(id)}/cover`, {
      width: AUDIOBOOKSHELF_COVER_WIDTH,
      ...(version === undefined || version === '' ? {} : { ts: version }),
    });
  }
}
