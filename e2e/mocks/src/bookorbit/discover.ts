// SPDX-License-Identifier: AGPL-3.0-or-later
// Découvrir du faux BookOrbit (Vikunja #298), au format de BookOrbit 3.14
// (`/api/v1/discover/*`) : aucune suggestion gardée pour le compte (il faut
// lancer la recherche, avec le curseur), deux pages de suggestions ensuite ;
// sorties Audible déjà gardées, datées autour du jour ; suggestions d'un
// livre. Curseur d'un autre jeu de lectures : `null` (409).
// Actions (Vikunja #302) : livres enregistrés, livres, auteurs et séries
// masqués, et demandes, gardés en mémoire jusqu'à `resetDiscover`.

type Source = 'audible' | 'goodreads';

interface Seed {
  key: string;
  title: string;
  authors: string[];
  source: Source;
  image: string | null;
  reason: { bookId: number; title: string; kind: 'book' | 'favorite' | 'finished' | 'library' };
  narrators?: string[];
  series?: { name: string; index: string };
  durationSeconds?: number;
  rating?: number;
  ratingCount?: number;
  description?: string;
  releaseDate?: string;
}

const DRACULA = { bookId: 11, title: 'Dracula', kind: 'favorite' } as const;
const FRANKENSTEIN = {
  bookId: 7,
  title: 'Frankenstein; or, The modern Prometheus',
  kind: 'finished',
} as const;

function suggestion(seed: Seed) {
  const audible = seed.source === 'audible';
  return {
    title: seed.title,
    authors: seed.authors,
    coverUrl: seed.image === null ? null : `/api/v1/discover/covers/${seed.source}/${seed.image}`,
    coverShape: audible ? 'square' : 'portrait',
    links: [
      audible
        ? { source: 'audible', id: seed.key, url: `https://www.audible.com/pd/${seed.key}` }
        : {
            source: 'goodreads',
            id: seed.key,
            url: `https://www.goodreads.com/book/show/${seed.key}`,
          },
    ],
    narrators: seed.narrators ?? [],
    ...(seed.series === undefined
      ? {}
      : { seriesName: seed.series.name, seriesIndex: seed.series.index }),
    ...(seed.description === undefined ? {} : { description: seed.description }),
    ...(seed.durationSeconds === undefined ? {} : { durationSeconds: seed.durationSeconds }),
    ...(seed.rating === undefined
      ? {}
      : {
          rating: seed.rating,
          ratingCount: seed.ratingCount ?? 0,
          ratingSource: seed.source,
          ratings: [{ source: seed.source, rating: seed.rating, count: seed.ratingCount ?? 0 }],
        }),
    ...(seed.releaseDate === undefined ? {} : { releaseDate: seed.releaseDate }),
    reasons: [seed.reason],
    score: 1,
    sourceScores: { [seed.source]: 1 },
    workKey: seed.key,
  };
}

const FIRST: Seed[] = [
  {
    key: 'B0MOCK0001',
    title: 'Carmilla',
    authors: ['Sheridan Le Fanu'],
    source: 'audible',
    image: '51carmilla',
    reason: DRACULA,
    narrators: ['Megan Follows'],
    durationSeconds: 11_520,
    rating: 4.4,
    ratingCount: 1280,
    description:
      'A lonely young woman welcomes a mysterious guest to her castle in Styria. The nights grow strange, and the portraits on the walls begin to look familiar.',
  },
  {
    key: '89717',
    title: 'The Haunting of Hill House',
    authors: ['Shirley Jackson'],
    source: 'goodreads',
    image: '1327871336l-89717',
    reason: FRANKENSTEIN,
    rating: 3.8,
    ratingCount: 302_411,
    description: 'Four seekers arrive at a notoriously unfriendly pile called Hill House.',
  },
];

const SECOND: Seed[] = [
  {
    key: 'B0MOCK0002',
    title: 'The Castle of Otranto',
    authors: ['Horace Walpole'],
    source: 'audible',
    image: null,
    reason: DRACULA,
    narrators: ['Tony Jay', 'Simon Prebble'],
    durationSeconds: 14_400,
    rating: 3.6,
    ratingCount: 212,
  },
];

const SET = 'a1b2c3d4e5f60718';
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

interface Work {
  workKey: string;
  title: string;
}
const saved = new Map<string, Work>();
const hidden = new Map<string, Work & { reason: string }>();
const mutes: { kind: string; name: string }[] = [];
const requests: { id: number; title: string; mediaKind: string }[] = [];

export function resetDiscover(): void {
  saved.clear();
  hidden.clear();
  mutes.length = 0;
  requests.length = 0;
}

const shown = (seed: Seed) =>
  !hidden.has(seed.key) &&
  !mutes.some(({ kind, name }) =>
    kind === 'author' ? seed.authors.includes(name) : seed.series?.name === name,
  );

const page = (seeds: readonly Seed[], nextCursor?: string) => ({
  suggestions: seeds.filter(shown).map((seed) => ({
    ...suggestion(seed),
    ...(saved.has(seed.key) ? { saved: true } : {}),
  })),
  outcome: seeds.length > 0 ? 'ok' : 'noMatch',
  partial: false,
  ...(nextCursor === undefined ? {} : { nextCursor }),
});

export interface DiscoverParams {
  cursor?: string;
  cached?: string;
}

export const DISCOVER_STATUS = {
  enabled: true,
  book: true,
  dashboard: true,
  sources: ['audible', 'goodreads'],
};

/** Suggestions du compte : rien de gardé, puis deux pages. */
export function discoverLibrary({ cursor, cached }: DiscoverParams) {
  if (cached === 'true') return page([], `${SET}.0`);
  if (cursor === undefined || cursor === `${SET}.0`) return page(FIRST, `${SET}.1`);
  return cursor === `${SET}.1` ? page(SECOND) : null;
}

/** Sorties des auteurs appréciés : une à venir, une récente. */
export function discoverReleases() {
  return page([
    {
      key: 'B0MOCK0011',
      title: 'Gothic Tales: The Lost Letters',
      authors: ['Bram Stoker'],
      source: 'audible',
      image: '51letters',
      reason: DRACULA,
      narrators: ['Simon Vance'],
      series: { name: 'Gothic Tales', index: '4' },
      durationSeconds: 30_600,
      releaseDate: day(30),
    },
    {
      key: 'B0MOCK0012',
      title: 'The Last Man',
      authors: ['Mary Shelley'],
      source: 'audible',
      image: '51lastman',
      reason: FRANKENSTEIN,
      narrators: ['Matt Bates'],
      durationSeconds: 66_600,
      rating: 4.1,
      ratingCount: 57,
      releaseDate: day(-20),
    },
  ]);
}

/** Suggestions à partir d'un livre de la bibliothèque. */
export function discoverBook(bookId: number, title: string) {
  return page(FIRST.map((seed) => ({ ...seed, reason: { bookId, title, kind: 'book' } })));
}

export const discoverHasCover = (image: string) =>
  [...FIRST, ...SECOND].some((seed) => seed.image === image) ||
  ['51letters', '51lastman'].includes(image);

const isWork = (work: unknown, workKey: unknown): work is Work =>
  typeof work === 'object' &&
  work !== null &&
  (work as Partial<Work>).workKey === workKey &&
  typeof (work as Partial<Work>).title === 'string' &&
  Array.isArray((work as { links?: unknown }).links);

/** Corps reçu par les actions ; `false` : refusé par la validation (400). */
type Body = Record<string, unknown> | null | undefined;

export function setSaved(body: Body): boolean {
  if (typeof body?.workKey !== 'string' || typeof body.saved !== 'boolean') return false;
  if (!body.saved) {
    saved.delete(body.workKey);
    return true;
  }
  if (!isWork(body.work, body.workKey)) return false;
  saved.set(body.workKey, body.work);
  hidden.delete(body.workKey);
  return true;
}

export function setDismissal(body: Body): boolean {
  if (typeof body?.workKey !== 'string' || typeof body.dismissed !== 'boolean') return false;
  if (!body.dismissed) {
    hidden.delete(body.workKey);
    return true;
  }
  if (!isWork(body.work, body.workKey)) return false;
  hidden.set(body.workKey, {
    ...body.work,
    reason: typeof body.reason === 'string' ? body.reason : 'hidden',
  });
  saved.delete(body.workKey);
  return true;
}

export function setMute(body: Body): boolean {
  const { kind, name, muted } = body ?? {};
  if ((kind !== 'author' && kind !== 'series') || typeof name !== 'string') return false;
  const index = mutes.findIndex((mute) => mute.kind === kind && mute.name === name);
  if (index >= 0) mutes.splice(index, 1);
  if (muted === true) mutes.push({ kind, name });
  return true;
}

export const savedWorks = () => ({
  works: [...saved.values()].reverse().map((work) => ({ ...work, savedAt: `${day(0)}T10:00:00Z` })),
});
export const hiddenWorks = () => ({
  works: [...hidden.values()]
    .reverse()
    .map((work) => ({ ...work, hiddenAt: `${day(0)}T10:00:00Z` })),
});
export const mutedNames = () => mutes;

/** `book-requests/availability` : une réponse par ligne, dans l'ordre. */
export const availability = (items: { title?: string; mediaKind?: string }[]) =>
  items.map((item) => {
    const request = requests.find(
      ({ title, mediaKind }) => title === item.title && mediaKind === item.mediaKind,
    );
    return {
      ownedBookId: null,
      existingRequestId: request?.id ?? null,
      existingRequestStatus: request === undefined ? null : 'pending',
      alreadySubscribed: request !== undefined,
    };
  });

/** `POST book-requests` : demande en attente, ou celle qui existe déjà. */
export function createRequest(body: Body) {
  const { title, mediaKind } = body ?? {};
  if (typeof title !== 'string' || (mediaKind !== 'ebook' && mediaKind !== 'audiobook')) {
    return null;
  }
  const known = requests.find((entry) => entry.title === title && entry.mediaKind === mediaKind);
  const request = known ?? { id: 900 + requests.length, title, mediaKind };
  if (known === undefined) requests.push(request);
  return {
    request: { ...request, status: 'pending', createdAt: `${day(0)}T10:00:00Z` },
    subscribed: known !== undefined,
  };
}
