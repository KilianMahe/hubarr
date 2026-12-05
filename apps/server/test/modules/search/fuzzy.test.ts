// SPDX-License-Identifier: AGPL-3.0-or-later
// Correspondance tolérante de la recherche globale (lot 37) : niveaux de
// correspondance, fautes de frappe selon la longueur des mots, mot en cours de
// frappe, ordre des mots libre, champs secondaires et classement.

import { describe, expect, it } from 'vitest';
import { fuzzyRank, prepareQuery, scoreTitle, tolerance } from '../../../src/modules/search/fuzzy';
import { normalize } from '../../../src/modules/search/ranker';

const match = (query: string, title: string) =>
  scoreTitle(prepareQuery(query), normalize(title))?.match ?? null;

const rows = (...titles: string[]) => titles.map((title) => ({ title, keys: [normalize(title)] }));
const rank = (query: string, ...titles: string[]) =>
  fuzzyRank(rows(...titles), query).map((row) => row.title);

describe('niveaux de correspondance', () => {
  it('identique, début, mots, contenu, fautes', () => {
    expect(match('AMÉLIE', 'Amelie')).toBe('exact');
    expect(match('spiderman', 'Spider-Man')).toBe('exact');
    expect(match('star w', 'Star Wars')).toBe('prefix');
    expect(match('ring lord', 'The Lord of the Rings')).toBe('words');
    expect(match('ete', 'Bête')).toBe('contains');
    expect(match('interstelar', 'Interstellar')).toBe('fuzzy');
    expect(match('pokumon', 'Pokémon')).toBe('fuzzy');
    expect(match('brekaing bad', 'Breaking Bad')).toBe('fuzzy');
  });

  it('mot en cours de frappe mal tapé', () => {
    expect(match('intersetl', 'Interstellar')).toBe('fuzzy');
    expect(match('game of thornes', 'Game of Thrones')).toBe('fuzzy');
  });

  it('tolérance selon la longueur, rien en dessous de 4 lettres', () => {
    expect([
      tolerance('abc'),
      tolerance('abcde'),
      tolerance('abcdefgh'),
      tolerance('abcdefghi'),
    ]).toEqual([0, 1, 2, 3]);
    expect(match('dume', 'Dune')).toBe('fuzzy');
    expect(match('dum', 'Dune')).toBeNull();
    expect(match('matrix', 'Inception')).toBeNull();
    expect(match('xyzzyx', 'Interstellar')).toBeNull();
  });
});

describe('classement', () => {
  it('meilleure correspondance d’abord, titre court avant titre long', () => {
    expect(rank('dune', 'Dune : Deuxième partie', 'Dune', 'Les Dunes', 'Dunkerque')).toEqual([
      'Dune',
      'Dune : Deuxième partie',
      'Les Dunes',
    ]);
  });

  it('contenu devant fautes, mot trop éloigné écarté', () => {
    expect(rank('matrx', 'Matrix', 'Metrex', 'La Matrxine')).toEqual(['La Matrxine', 'Matrix']);
  });

  it('champ secondaire (auteur) après un titre de même niveau', () => {
    const books = [
      { title: 'Mort', keys: [normalize('Mort')], secondary: [normalize('Terry Pratchett')] },
      { title: 'Pratchett, une vie', keys: [normalize('Pratchett, une vie')], secondary: [] },
    ];
    expect(fuzzyRank(books, 'pratchet').map((b) => [b.title, b.scored.match])).toEqual([
      ['Pratchett, une vie', 'prefix'],
      ['Mort', 'words'],
    ]);
  });
});
