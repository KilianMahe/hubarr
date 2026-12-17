// SPDX-License-Identifier: AGPL-3.0-or-later
// Classement des versions d'un livre audio (#510) : titre, auteur, tome,
// format, intégrale et mots exclus, taille, sources, langue, protocole du
// client (#531), ordre final.

import type { ProwlarrRelease } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  MAX_SIZE,
  bookSequence,
  indexerLanguage,
  rankRelease,
  rankReleases,
  releaseSequences,
  searchQuery,
  type AudiobookTarget,
  type RankOptions,
} from '../../../src/modules/audiobooks/ranking';

const MB = 1024 * 1024;

function release(title: string, overrides: Partial<ProwlarrRelease> = {}): ProwlarrRelease {
  return {
    guid: title,
    title,
    size: 500 * MB,
    age: 1,
    ageHours: 24,
    indexerId: 1,
    indexer: 'Audio',
    seeders: 20,
    leechers: 1,
    protocol: 'torrent',
    imdbId: null,
    tmdbId: null,
    tvdbId: null,
    categories: [],
    infoUrl: null,
    publishDate: null,
    indexerFlags: [],
    fileName: null,
    ...overrides,
  };
}

const target: AudiobookTarget = {
  title: 'The Way of Kings',
  sequence: '1',
  authors: 'Brandon Sanderson',
};
const options: RankOptions = { languages: [], indexerLanguages: new Map([[1, 'en-US']]) };

describe('briques du classement', () => {
  it('texte cherché : titre sans ponctuation', () => {
    expect(searchQuery({ title: 'Dune: Messiah (Book 2)' })).toBe('Dune Messiah Book 2');
    expect(searchQuery({ title: "L'Assassin royal" })).toBe("L'Assassin royal");
  });

  it('numéros de tome reconnus, années et résolutions ignorées', () => {
    expect(releaseSequences('Stormlight.Archive.Book.01.The.Way.of.Kings')).toEqual(['1']);
    expect(releaseSequences('Le Sorceleur T03 - 2019 [mp3]')).toEqual(['3']);
    expect(releaseSequences('Series #2.5 Novella')).toEqual(['2.5']);
    expect(releaseSequences('Tome 4 - Vol. 4')).toEqual(['4']);
    expect(releaseSequences('The Hobbit 2012 1080p')).toEqual([]);
    expect(bookSequence('Livre 3')).toBe('3');
    expect(bookSequence('02')).toBe('2');
    expect(bookSequence(null)).toBeNull();
  });

  it('langue d’un indexeur', () => {
    expect(indexerLanguage('fr-FR')).toBe('fr');
    expect(indexerLanguage('en')).toBe('en');
    expect(indexerLanguage(null)).toBeNull();
    expect(indexerLanguage('')).toBeNull();
  });
});

describe('rankRelease', () => {
  it('bonne version : titre, auteur, tome, m4b, intégrale', () => {
    const ranked = rankRelease(
      release('Brandon Sanderson - The Way of Kings (Book 1) [Unabridged] m4b'),
      target,
      options,
    );
    expect(ranked).toMatchObject({
      rejections: [],
      format: 'm4b',
      authorMatch: true,
      unabridged: true,
      language: 'en',
      excludedWord: null,
    });
    // 40 titre + 20 auteur + 10 tome + 15 m4b + 5 intégrale + 4 (20 sources).
    expect(ranked.score).toBe(94);
  });

  it('titre absent, autre tome, livre numérique, mot exclu', () => {
    expect(rankRelease(release('Words of Radiance m4b'), target, options).rejections).toEqual([
      'title',
    ]);
    expect(rankRelease(release('The Way of Kings Book 2 mp3'), target, options).rejections).toEqual(
      ['sequence'],
    );
    expect(rankRelease(release('The Way of Kings epub'), target, options).rejections).toEqual([
      'ebook',
    ]);
    const sample = rankRelease(release('The Way of Kings SAMPLE mp3'), target, options);
    expect(sample.rejections).toEqual(['excluded']);
    expect(sample.excludedWord).toBe('sample');
    // « Unabridged » ne vaut pas « abridged ».
    expect(
      rankRelease(release('The Way of Kings Unabridged mp3'), target, options).rejections,
    ).toEqual([]);
  });

  it('titre de plusieurs mots couvert aux trois quarts : accepté, moins bien noté', () => {
    const partial = rankRelease(release('Way of Kings mp3'), target, options);
    expect(partial.rejections).toEqual([]);
    const full = rankRelease(release('The Way of Kings mp3'), target, options);
    expect(full.score - partial.score).toBe(15);
  });

  it('taille et sources', () => {
    expect(
      rankRelease(release('The Way of Kings mp3', { size: 5 * MB }), target, options).rejections,
    ).toEqual(['size_small']);
    expect(
      rankRelease(release('The Way of Kings mp3', { size: MAX_SIZE + 1 }), target, options)
        .rejections,
    ).toEqual(['size_large']);
    // Taille inconnue : rien.
    expect(
      rankRelease(release('The Way of Kings mp3', { size: 0 }), target, options).rejections,
    ).toEqual([]);
    expect(
      rankRelease(release('The Way of Kings mp3', { seeders: 0 }), target, options).rejections,
    ).toEqual(['no_seeders']);
    const usenet = rankRelease(
      release('The Way of Kings mp3', { protocol: 'usenet', seeders: null }),
      target,
      options,
    );
    expect(usenet.rejections).toEqual([]);
  });

  it('langue : nom d’abord, indexeur ensuite, liste vide = toutes', () => {
    const fr: RankOptions = { ...options, languages: ['fr'] };
    expect(rankRelease(release('The Way of Kings FRENCH mp3'), target, fr)).toMatchObject({
      language: 'fr',
      rejections: [],
    });
    // Sans langue dans le nom : celle de l'indexeur (en-US) → refusée.
    expect(rankRelease(release('The Way of Kings mp3'), target, fr)).toMatchObject({
      language: 'en',
      rejections: ['language'],
    });
    // Langue inconnue (indexeur sans langue) : acceptée.
    expect(
      rankRelease(release('The Way of Kings mp3', { indexerId: 9 }), target, fr).rejections,
    ).toEqual([]);
    expect(rankRelease(release('The Way of Kings GERMAN mp3'), target, options).language).toBe(
      'de',
    );
  });

  it('livre sans numéro : le tome du nom est ignoré', () => {
    const single = { ...target, sequence: null };
    expect(rankRelease(release('The Way of Kings Book 2 mp3'), single, options).rejections).toEqual(
      [],
    );
  });
});

describe('protocole du client (#531)', () => {
  it('torrent pour un client usenet, ou l’inverse : rejet `protocol`', () => {
    const torrent = release('The Way of Kings m4b');
    const usenet = release('The Way of Kings m4b', { protocol: 'usenet', seeders: null });
    const usenetClient = { ...options, protocol: 'usenet' as const };
    expect(rankRelease(torrent, target, usenetClient).rejections).toEqual(['protocol']);
    expect(rankRelease(usenet, target, usenetClient).rejections).toEqual([]);
    expect(rankRelease(usenet, target, { ...options, protocol: 'torrent' }).rejections).toEqual([
      'protocol',
    ]);
    // Sans client connu : pas de contrôle.
    expect(rankRelease(torrent, target, options).rejections).toEqual([]);
  });
});

describe('rankReleases', () => {
  it('acceptées d’abord par score, puis sources ; rejetées à la fin', () => {
    const ranked = rankReleases(
      [
        release('The Way of Kings SAMPLE m4b', { guid: 'sample' }),
        release('The Way of Kings mp3', { guid: 'mp3-few', seeders: 5 }),
        release('The Way of Kings mp3', { guid: 'mp3-many', seeders: 45 }),
        release('Brandon Sanderson The Way of Kings m4b', { guid: 'best' }),
      ],
      target,
      options,
    );
    expect(ranked.map((item) => item.guid)).toEqual(['best', 'mp3-many', 'mp3-few', 'sample']);
  });
});
