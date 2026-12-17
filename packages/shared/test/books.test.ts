// SPDX-License-Identifier: AGPL-3.0-or-later
// Chemin des images de Livres servies par le proxy (#499) : taille ajoutée
// une seule fois, nom de fichier strict.

import { describe, expect, it } from 'vitest';
import { BOOK_IMAGE_FILE, bookImagePath } from '../src/schemas/books';

describe('bookImagePath', () => {
  it('ajoute la taille demandée au nom de base', () => {
    expect(bookImagePath('book', 1, 'cover.jpg', 250)).toBe(
      'api/livres/images/book/1/cover-250.jpg',
    );
    expect(bookImagePath('book', 1, 'cover.jpg')).toBe('api/livres/images/book/1/cover.jpg');
    expect(bookImagePath('book', 1, null, 250)).toBeNull();
  });

  it('remplace une taille déjà présente au lieu de la doubler', () => {
    expect(bookImagePath('author', 1, 'poster-250.jpg', 250)).toBe(
      'api/livres/images/author/1/poster-250.jpg',
    );
    expect(bookImagePath('author', 1, 'poster-250.jpg', 500)).toBe(
      'api/livres/images/author/1/poster-500.jpg',
    );
  });

  it('produit toujours un nom accepté par le proxy', () => {
    for (const file of ['poster.jpg', 'poster-250.jpg', 'poster-500.webp', 'cover.png']) {
      for (const size of [250, 500] as const) {
        const path = bookImagePath('author', 1, file, size) ?? '';
        expect(BOOK_IMAGE_FILE.test(decodeURIComponent(path.split('/').pop() ?? ''))).toBe(true);
      }
    }
  });
});

describe('BOOK_IMAGE_FILE', () => {
  it('refuse les tailles doublées et la traversée de chemin', () => {
    expect(BOOK_IMAGE_FILE.test('poster-250.jpg')).toBe(true);
    expect(BOOK_IMAGE_FILE.test('poster-250-250.jpg')).toBe(false);
    expect(BOOK_IMAGE_FILE.test('../poster.jpg')).toBe(false);
  });
});
