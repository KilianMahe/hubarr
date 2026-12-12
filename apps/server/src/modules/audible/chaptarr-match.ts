// SPDX-License-Identifier: AGPL-3.0-or-later
// Correspondance Chaptarr → Audible (#461), sans appel réseau (testée seule) :
// - livre : parmi les résultats d'une recherche « titre auteur », les livres
//   au même titre (le titre de Chaptarr peut porter un sous-titre ou la
//   série : l'un commence par l'autre) et, si Chaptarr connaît l'auteur, qui
//   le comptent parmi leurs auteurs ;
// - auteur : séries des livres du catalogue écrits par l'auteur, une fois
//   chacune, avec le nombre de tomes trouvés et une couverture.

import type { AudibleProduct } from '@hubarr/shared';

/** Comparaison souple d'un titre (casse, accents, ponctuation). */
export function normalizeTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const authorsOf = (product: Pick<AudibleProduct, 'authors'>): string[] =>
  product.authors
    .split(',')
    .map((name) => normalizeTitle(name))
    .filter((name) => name !== '');

/** Même titre, ou l'un prolonge l'autre (sous-titre, série). */
export function sameTitle(a: string, b: string): boolean {
  const left = normalizeTitle(a);
  const right = normalizeTitle(b);
  if (left === '' || right === '') return false;
  return left === right || left.startsWith(`${right} `) || right.startsWith(`${left} `);
}

/** Mots-clés de la recherche d'un livre : titre et auteur. */
export function bookKeywords(book: { title: string; authorName: string | null }): string {
  return book.authorName === null ? book.title : `${book.title} ${book.authorName}`;
}

/** Livres du catalogue qui correspondent au livre de Chaptarr. */
export function bookMatches(
  book: { title: string; authorName: string | null },
  products: readonly AudibleProduct[],
): AudibleProduct[] {
  const author = book.authorName === null ? null : normalizeTitle(book.authorName);
  return products.filter(
    (product) =>
      product.kind === 'book' &&
      (sameTitle(product.title, book.title) ||
        (product.subtitle !== null &&
          sameTitle(`${product.title} ${product.subtitle}`, book.title))) &&
      (author === null || authorsOf(product).includes(author)),
  );
}

export interface AuthorSeries {
  asin: string;
  title: string;
  image: string | null;
  books: number;
}

/** Séries des livres de l'auteur, par titre. */
export function authorSeries(
  authorName: string,
  products: readonly AudibleProduct[],
): AuthorSeries[] {
  const author = normalizeTitle(authorName);
  const found = new Map<string, AuthorSeries & { asins: Set<string> }>();
  for (const product of products) {
    if (!authorsOf(product).includes(author)) continue;
    if (product.kind === 'series') {
      const entry = found.get(product.asin);
      if (entry === undefined) {
        found.set(product.asin, {
          asin: product.asin,
          title: product.title,
          image: product.image,
          books: 0,
          asins: new Set(),
        });
      } else {
        entry.title = product.title;
        entry.image ??= product.image;
      }
      continue;
    }
    for (const ref of product.series) {
      const entry = found.get(ref.asin) ?? {
        asin: ref.asin,
        title: ref.title ?? product.title,
        image: null,
        books: 0,
        asins: new Set<string>(),
      };
      if (!entry.asins.has(product.asin)) {
        entry.asins.add(product.asin);
        entry.books += 1;
      }
      entry.image ??= product.image;
      found.set(ref.asin, entry);
    }
  }
  return [...found.values()]
    .map(({ asins: _asins, ...series }) => series)
    .sort((a, b) => a.title.localeCompare(b.title));
}
