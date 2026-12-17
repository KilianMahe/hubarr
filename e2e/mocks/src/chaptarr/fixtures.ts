// SPDX-License-Identifier: AGPL-3.0-or-later
// Fixtures du faux Chaptarr (lot 36) : trois auteurs fictifs, leurs livres et
// livres audio (un même titre dans les deux formats), fichiers, profils et
// dossiers racine par type de média, livres proposés par la recherche et
// séries (#500, une par type de média, comme Chaptarr). Les
// dates sont relatives au jour de l'essai pour que les sorties à venir le
// restent.

export type MockMediaType = 'ebook' | 'audiobook';

export interface MockAuthor {
  id: number;
  authorName: string;
  sortName: string;
  foreignAuthorId: string;
  disambiguation: string;
  status: 'continuing' | 'ended';
  overview: string;
  genres: string[];
  path: string;
  ebookMonitored: boolean | null;
  audiobookMonitored: boolean | null;
  added: string;
}

export interface MockBook {
  id: number;
  authorId: number;
  title: string;
  foreignBookId: string;
  seriesTitle: string;
  mediaType: MockMediaType;
  monitored: boolean;
  releaseDate: string;
  pageCount: number;
  durationMinutes: number | null;
  narrator: string | null;
  overview: string;
  genres: string[];
  added: string;
  /** ASIN Audible du livre audio (#461 : « Suivre sur Audible » par ASIN). */
  audibleASIN?: string;
}

export interface MockBookFile {
  id: number;
  bookId: number;
  authorId: number;
  path: string;
  size: number;
  quality: string;
  mediaType: MockMediaType;
}

/** Résultat de recherche : un titre que l'instance n'a pas encore. */
export interface MockLookupBook {
  foreignBookId: string;
  title: string;
  authorName: string;
  foreignAuthorId: string;
  seriesTitle: string;
  releaseDate: string;
  pageCount: number;
  overview: string;
  /**
   * Réponse simulée à l'ajout : `ok` (livre créé), `pending` (202, métadonnées
   * en préparation), `ambiguous` (409, plusieurs exemplaires), `refused`
   * (422, refus du serveur de métadonnées).
   */
  outcome: 'ok' | 'pending' | 'ambiguous' | 'refused';
}

const DAY = 86_400_000;
const isoDay = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10) + 'T00:00:00Z';

export function seedLibrary(): {
  authors: MockAuthor[];
  books: MockBook[];
  files: MockBookFile[];
} {
  const added = new Date(Date.now() - 30 * DAY).toISOString();
  const authors: MockAuthor[] = [
    {
      id: 1,
      authorName: 'Adèle Marronnier',
      sortName: 'marronnier, adèle',
      foreignAuthorId: 'hc:9001',
      disambiguation: '',
      status: 'continuing',
      overview: 'Romancière fictive des côtes bretonnes.',
      genres: ['Roman', 'Mer'],
      path: '/books/Adèle Marronnier',
      ebookMonitored: true,
      audiobookMonitored: true,
      added,
    },
    {
      id: 2,
      authorName: 'Bastien Ardoise',
      sortName: 'ardoise, bastien',
      foreignAuthorId: 'hc:9002',
      disambiguation: '',
      status: 'continuing',
      overview: "Auteur fictif de romans d'anticipation.",
      genres: ['Science-fiction'],
      path: '/books/Bastien Ardoise',
      ebookMonitored: true,
      audiobookMonitored: null,
      added,
    },
    {
      id: 3,
      authorName: 'Céleste Vigneron',
      sortName: 'vigneron, céleste',
      foreignAuthorId: 'hc:9003',
      disambiguation: '',
      status: 'ended',
      overview: 'Essayiste fictive.',
      genres: ['Essai'],
      path: '/audiobooks/Céleste Vigneron',
      ebookMonitored: null,
      audiobookMonitored: false,
      added,
    },
  ];
  const book = (
    id: number,
    authorId: number,
    title: string,
    mediaType: MockMediaType,
    extra: Partial<MockBook> = {},
  ): MockBook => ({
    id,
    authorId,
    title,
    foreignBookId: `hc:${String(8000 + id)}`,
    seriesTitle: '',
    mediaType,
    monitored: true,
    releaseDate: isoDay(-400),
    pageCount: mediaType === 'ebook' ? 320 : 0,
    durationMinutes: mediaType === 'audiobook' ? 540 : null,
    narrator: mediaType === 'audiobook' ? 'Jeanne Lecteur' : null,
    overview: `Résumé fictif de « ${title} ».`,
    genres: ['Roman'],
    added,
    ...extra,
  });
  const books: MockBook[] = [
    book(11, 1, 'Les Marées de septembre', 'ebook', {
      foreignBookId: 'hc:8011',
      seriesTitle: 'Saga des côtes #1',
    }),
    // Même titre en livre audio : une ligne par format, même identifiant fournisseur.
    book(12, 1, 'Les Marées de septembre', 'audiobook', {
      foreignBookId: 'hc:8011',
      seriesTitle: 'Saga des côtes #1',
      audibleASIN: 'B0COTES101',
    }),
    book(13, 1, 'Le Phare des brumes', 'ebook', {
      seriesTitle: 'Saga des côtes #2',
      releaseDate: isoDay(20),
    }),
    book(21, 2, 'Orbite basse', 'ebook', { genres: ['Science-fiction'] }),
    book(22, 2, 'Station Vesper', 'ebook', {
      monitored: false,
      genres: ['Science-fiction'],
      releaseDate: isoDay(-5),
    }),
    book(31, 3, 'Éloge de la lenteur numérique', 'audiobook', {
      monitored: false,
      genres: ['Essai'],
      narrator: 'Paul Récitant',
    }),
  ];
  const files: MockBookFile[] = [
    {
      id: 101,
      bookId: 11,
      authorId: 1,
      path: '/books/Adèle Marronnier/Les Marées de septembre/Les Marées de septembre.epub',
      size: 2_400_000,
      quality: 'EPUB',
      mediaType: 'ebook',
    },
    {
      id: 102,
      bookId: 12,
      authorId: 1,
      path: '/audiobooks/Adèle Marronnier/Les Marées de septembre/Les Marées de septembre.m4b',
      size: 480_000_000,
      quality: 'M4B',
      mediaType: 'audiobook',
    },
    {
      id: 103,
      bookId: 31,
      authorId: 3,
      path: '/audiobooks/Céleste Vigneron/Éloge de la lenteur numérique/Éloge.m4b',
      size: 310_000_000,
      quality: 'M4B',
      mediaType: 'audiobook',
    },
  ];
  return { authors, books, files };
}

/** Livres proposés par la recherche (`/api/v1/book/lookup`), avec la réponse simulée à l'ajout. */
export const LOOKUP_BOOKS: MockLookupBook[] = [
  {
    foreignBookId: 'hc:7001',
    title: 'Le Jardin des sémaphores',
    authorName: 'Adèle Marronnier',
    foreignAuthorId: 'hc:9001',
    seriesTitle: 'Saga des côtes #3',
    releaseDate: '2024-03-14T00:00:00Z',
    pageCount: 288,
    overview: 'Troisième tome fictif de la saga.',
    outcome: 'ok',
  },
  {
    foreignBookId: 'hc:7002',
    title: 'La Bibliothèque en attente',
    authorName: 'Damien Encre',
    foreignAuthorId: 'hc:9004',
    seriesTitle: '',
    releaseDate: '2023-09-01T00:00:00Z',
    pageCount: 410,
    overview: 'Titre fictif dont les métadonnées sont encore en préparation.',
    outcome: 'pending',
  },
  {
    foreignBookId: 'hc:7003',
    title: 'Le Double exemplaire',
    authorName: 'Adèle Marronnier',
    foreignAuthorId: 'hc:9001',
    seriesTitle: '',
    releaseDate: '2022-05-10T00:00:00Z',
    pageCount: 150,
    overview: 'Titre fictif présent en plusieurs exemplaires.',
    outcome: 'ambiguous',
  },
  {
    foreignBookId: 'hc:7004',
    title: 'Le Recueil refusé',
    authorName: 'Damien Encre',
    foreignAuthorId: 'hc:9004',
    seriesTitle: '',
    releaseDate: '2021-01-01T00:00:00Z',
    pageCount: 90,
    overview: 'Titre fictif que le serveur de métadonnées refuse.',
    outcome: 'refused',
  },
  // Autrice absente de la bibliothèque (série suivie sur Audible) : son ajout
  // importe aussi l'autre tome, non suivi, et Chaptarr ignore `monitored` (#502).
  {
    foreignBookId: 'hc:7005',
    title: 'La Lanterne',
    authorName: 'Maëlle Kerbrat',
    foreignAuthorId: 'hc:9005',
    seriesTitle: 'Les Chroniques du Phare #1',
    releaseDate: '2024-03-01T00:00:00Z',
    pageCount: 320,
    overview: 'Premier tome fictif des Chroniques du Phare.',
    outcome: 'ok',
  },
  {
    foreignBookId: 'hc:7006',
    title: 'La Tempête',
    authorName: 'Maëlle Kerbrat',
    foreignAuthorId: 'hc:9005',
    seriesTitle: 'Les Chroniques du Phare #2',
    releaseDate: '2025-02-01T00:00:00Z',
    pageCount: 340,
    overview: 'Deuxième tome fictif des Chroniques du Phare.',
    outcome: 'ok',
  },
];

// ── Séries (#500) ───────────────────────────────────────────────────────────

/**
 * Série de Chaptarr : une ligne par type de média. Ses livres sont ceux de la
 * bibliothèque dont `seriesTitle` vaut `<title> #<position>` dans ce format ;
 * `primaryWorkCount` compte aussi les tomes absents (le n° 3 de
 * `LOOKUP_BOOKS`).
 */
export interface MockSeries {
  id: number;
  title: string;
  foreignSeriesId: string;
  mediaType: MockMediaType;
  description: string;
  primaryWorkCount: number;
  workCount: number;
}

export const SERIES: MockSeries[] = [
  {
    id: 1,
    title: 'Saga des côtes',
    foreignSeriesId: 'hc:s7001',
    mediaType: 'ebook',
    description: 'Saga fictive des côtes bretonnes, de phare en phare.',
    primaryWorkCount: 3,
    workCount: 4,
  },
  {
    id: 2,
    title: 'Saga des côtes',
    foreignSeriesId: 'hc:s7001',
    mediaType: 'audiobook',
    description: 'Saga fictive des côtes bretonnes, de phare en phare.',
    primaryWorkCount: 3,
    workCount: 4,
  },
];

// ── Administration (lot 36b) ────────────────────────────────────────────────

/** Qualités des livres et des livres audio (ids de Chaptarr). */
export const EBOOK_QUALITIES = [
  { id: 1, name: 'PDF' },
  { id: 2, name: 'MOBI' },
  { id: 3, name: 'EPUB' },
  { id: 4, name: 'AZW3' },
];
export const AUDIOBOOK_QUALITIES = [
  { id: 10, name: 'MP3' },
  { id: 11, name: 'M4B' },
  { id: 12, name: 'FLAC' },
];

/** Qualités d'un profil, cochées si leur nom est dans `allowed`. */
export const qualityItems = (
  qualities: readonly { id: number; name: string }[],
  allowed: readonly string[],
) => qualities.map((quality) => ({ quality, allowed: allowed.includes(quality.name), items: [] }));

export const QUALITY_PROFILES = [
  {
    id: 1,
    name: 'eBook',
    profileType: 'ebook',
    upgradeAllowed: false,
    cutoff: 3,
    items: qualityItems(EBOOK_QUALITIES, ['EPUB', 'AZW3']),
    formatItems: [],
    minFormatScore: 0,
    cutoffFormatScore: 0,
  },
  {
    id: 2,
    name: 'Livre audio',
    profileType: 'audiobook',
    upgradeAllowed: false,
    cutoff: 11,
    items: qualityItems(AUDIOBOOK_QUALITIES, ['M4B']),
    formatItems: [],
    minFormatScore: 0,
    cutoffFormatScore: 0,
  },
];

/** Définitions de qualité (toutes les qualités, livres puis livres audio). */
export const QUALITY_DEFINITIONS = [...EBOOK_QUALITIES, ...AUDIOBOOK_QUALITIES].map(
  (quality, index) => ({
    id: index + 1,
    quality,
    title: quality.name,
    weight: index + 1,
    minSize: 0,
    maxSize: 350,
    preferredSize: 95,
  }),
);

/** Profils de métadonnées (`profileType` : 0 général, 1 livre audio, 2 livre). */
export const METADATA_PROFILES = [
  {
    id: 1,
    name: 'Standard',
    profileType: 2,
    minPopularity: 0,
    minPages: 0,
    allowedLanguages: 'fre, eng',
    ignored: [],
    skipMissingDate: true,
    skipMissingIsbn: false,
    skipMissingAsin: false,
    skipMissingIdentifierOmnibus: false,
    skipOmnibus: true,
    skipPartsAndSets: true,
    skipSeriesSecondary: false,
  },
  {
    id: 2,
    name: 'Audio',
    profileType: 1,
    minPopularity: 0,
    minPages: 0,
    allowedLanguages: '',
    ignored: [],
    skipMissingDate: false,
    skipMissingIsbn: false,
    skipMissingAsin: true,
    skipMissingIdentifierOmnibus: false,
    skipOmnibus: false,
    skipPartsAndSets: false,
    skipSeriesSecondary: false,
  },
];
export const METADATA_PROFILE_SCHEMA = {
  name: '',
  profileType: 0,
  minPopularity: 0,
  minPages: 0,
  allowedLanguages: '',
  ignored: [],
  skipMissingDate: false,
  skipMissingIsbn: false,
  skipMissingAsin: false,
  skipMissingIdentifierOmnibus: false,
  skipOmnibus: false,
  skipPartsAndSets: false,
  skipSeriesSecondary: false,
};

/** Dossiers racine (`folderType` : 0 mixte, 1 livre audio, 2 livre). */
export const ROOT_FOLDERS = [
  {
    id: 1,
    name: 'books',
    path: '/books',
    folderType: 2,
    ebookQualityProfileId: 1,
    ebookMetadataProfileId: 1,
    isCalibreLibrary: false,
    accessible: true,
    freeSpace: 500_000_000_000,
    totalSpace: 1_000_000_000_000,
  },
  {
    id: 2,
    name: 'audiobooks',
    path: '/audiobooks',
    folderType: 1,
    audiobookQualityProfileId: 2,
    audiobookMetadataProfileId: 2,
    isCalibreLibrary: false,
    accessible: true,
    freeSpace: 900_000_000_000,
    totalSpace: 1_800_000_000_000,
  },
];
