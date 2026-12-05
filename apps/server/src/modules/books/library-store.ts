// SPDX-License-Identifier: AGPL-3.0-or-later
// Bibliothèque de Chaptarr en mémoire (page Livres, lot 36 ; recherche
// globale, lot 37) : livres et auteurs lus ensemble, gardés une minute dans
// `app.cache.books` pour que filtres, tris et pages ne relisent pas toute
// l'instance, et partagés entre les requêtes simultanées. Une mutation
// l'invalide, pour que l'action soit visible aussitôt. Un échec
// n'est jamais gardé.

import type { Book, BookAuthor } from '@hubarr/shared';

export const BOOK_LIBRARY_TTL_MS = 60_000;

export interface BookLibrary {
  books: Book[];
  authors: BookAuthor[];
}

export class BookLibraryStore {
  #value: { at: number; library: BookLibrary } | null = null;
  #pending: Promise<BookLibrary> | null = null;
  #generation = 0;

  constructor(
    readonly load: () => Promise<BookLibrary>,
    readonly now: () => number = Date.now,
  ) {}

  async get(): Promise<BookLibrary> {
    const cached = this.#value;
    if (cached !== null && this.now() - cached.at < BOOK_LIBRARY_TTL_MS) return cached.library;
    if (this.#pending !== null) return this.#pending;
    const generation = this.#generation;
    const pending = this.load()
      .then((library) => {
        // Une invalidation pendant la lecture l'emporte sur son résultat.
        if (generation === this.#generation) this.#value = { at: this.now(), library };
        return library;
      })
      .finally(() => {
        if (this.#pending === pending) this.#pending = null;
      });
    this.#pending = pending;
    return pending;
  }

  invalidate(): void {
    this.#generation += 1;
    this.#value = null;
    this.#pending = null;
  }
}
