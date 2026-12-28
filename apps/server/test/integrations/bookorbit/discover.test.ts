// SPDX-License-Identifier: AGPL-3.0-or-later
// Lecture de Découvrir de BookOrbit 3.14 (Vikunja #298) : état d'après les
// codes de réponse, et suggestions normalisées (liens vers les seuls sites
// connus, couverture réduite au site et au nom de l'image).

import { bookorbitDiscoverPageSchema } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  availabilityBodyOf,
  discoverStatusOf,
  normalizeAvailability,
  normalizeDiscoverPage,
  normalizeHidden,
  normalizeRequested,
  normalizeSavedPage,
  requestBodyOf,
  workBodyOf,
} from '../../../src/integrations/bookorbit/discover';
import { UpstreamError, type ProbeResult } from '../../../src/integrations/http';

const probe = (status: number | null, body: unknown = {}): ProbeResult => ({
  status,
  headers: {},
  body: JSON.stringify(body),
  error: status === null ? new UpstreamError('timeout', { service: 'bookorbit' }) : null,
  latencyMs: 1,
});
const ME = probe(200, { settings: { discoveryAcknowledged: true } });
const STATUS = { enabled: true, book: false, dashboard: true, sources: ['audible', 'autre'] };
const stateOf = (status: ProbeResult, me = ME) => discoverStatusOf(status, me, '/status').state;

describe('état de Découvrir', () => {
  it('utilisable : sites connus et emplacements permis', () => {
    expect(discoverStatusOf(probe(200, STATUS), ME, '/status')).toEqual({
      state: 'ready',
      sources: ['audible'],
      forYou: true,
      book: false,
      canMark: false,
      canRequest: false,
    });
  });

  it('actions : clé en écriture, et permission des demandes', () => {
    const rights = (account: object, canWrite = true) => {
      const me = probe(200, { settings: { discoveryAcknowledged: true }, ...account });
      const { canMark, canRequest } = discoverStatusOf(probe(200, STATUS), me, '/status', canWrite);
      return [canMark, canRequest];
    };
    const allowed = { permissions: ['book_request_access'] };
    expect(rights({})).toEqual([true, false]);
    expect(rights(allowed)).toEqual([true, true]);
    expect(rights({ isSuperuser: true })).toEqual([true, true]);
    expect(rights(allowed, false)).toEqual([false, false]);
  });

  it('chaque empêchement a son état', () => {
    expect(stateOf(probe(401))).toBe('key_refused');
    expect(stateOf(probe(403))).toBe('no_permission');
    expect(stateOf(probe(404))).toBe('outdated');
    expect(stateOf(probe(200, { enabled: false }))).toBe('disabled');
    expect(stateOf(probe(200, STATUS), probe(200, { settings: {} }))).toBe('not_acknowledged');
  });

  it('BookOrbit injoignable ou en erreur : exception', () => {
    expect(() => stateOf(probe(null))).toThrow(UpstreamError);
    expect(() => stateOf(probe(500))).toThrow(UpstreamError);
    expect(() => stateOf(probe(200, STATUS), probe(null))).toThrow(UpstreamError);
    expect(() => stateOf({ ...probe(200), body: '<html>' })).toThrow(UpstreamError);
  });
});

const RAW = {
  workKey: 'carmilla|le fanu',
  title: 'Carmilla',
  authors: ['Sheridan Le Fanu', ''],
  coverUrl: '/api/v1/discover/covers/audible/51%2Babc',
  coverShape: 'square',
  links: [
    { source: 'audible', id: 'B0', url: 'https://www.audible.com/pd/B0' },
    { source: 'goodreads', id: '1', url: 'https://www.goodreads.com.evil.test/book/1' },
    { source: 'goodreads', id: '1', url: 'javascript:alert(1)' },
  ],
  narrators: ['Megan Follows'],
  durationSeconds: 11_520.4,
  ratings: [
    { source: 'audible', rating: 4.4, count: 12 },
    { source: 'autre', rating: 5, count: 1 },
  ],
  reasons: [
    { bookId: 11, title: 'Dracula', kind: 'favorite' },
    { bookId: 0, title: 'Hors bibliothèque', kind: 'book' },
    { bookId: 3, title: 'Inconnue', kind: 'autre' },
  ],
  releaseDate: '2027-01-30',
};

describe('suggestions de Découvrir', () => {
  it('suggestion complète', () => {
    const page = normalizeDiscoverPage(
      { suggestions: [RAW, { title: 'Sans clé' }], outcome: 'ok', nextCursor: 'c', partial: true },
      '/library',
    );
    expect(bookorbitDiscoverPageSchema.parse(page)).toEqual({
      suggestions: [
        {
          key: 'carmilla|le fanu',
          title: 'Carmilla',
          authors: ['Sheridan Le Fanu'],
          narrators: ['Megan Follows'],
          cover: { source: 'audible', image: '51+abc' },
          square: true,
          links: [{ source: 'audible', id: 'B0', url: 'https://www.audible.com/pd/B0' }],
          seriesName: null,
          seriesIndex: null,
          description: null,
          durationSeconds: 11_520,
          ratings: [{ source: 'audible', rating: 4.4, count: 12 }],
          releaseDate: '2027-01-30',
          reasons: [{ bookId: 11, title: 'Dracula', kind: 'favorite' }],
          saved: false,
        },
      ],
      outcome: 'ok',
      partial: true,
      nextCursor: 'c',
      retryAfterSeconds: null,
      restarted: false,
    });
  });

  it('note seule, couverture d’une autre adresse écartée, attente demandée', () => {
    const page = normalizeDiscoverPage(
      {
        suggestions: [
          {
            workKey: 'k',
            title: 'T',
            coverUrl: 'https://images.test/a.jpg',
            rating: 3.5,
            ratingSource: 'goodreads',
            releaseDate: '2027-99-99',
          },
        ],
        outcome: 'unavailable',
        retryAfterSeconds: 30,
      },
      '/library',
    );
    expect(page).toMatchObject({ outcome: 'unavailable', retryAfterSeconds: 30, nextCursor: null });
    expect(page.suggestions[0]).toMatchObject({
      cover: null,
      releaseDate: null,
      ratings: [{ source: 'goodreads', rating: 3.5, count: null }],
    });
  });

  it('réponse sans liste : invalide', () => {
    expect(() => normalizeDiscoverPage({ outcome: 'ok' }, '/library')).toThrow(UpstreamError);
  });
});

describe('actions de Découvrir', () => {
  const WORK = {
    key: 'carmilla|le fanu',
    title: 'Carmilla',
    authors: ['Sheridan Le Fanu'],
    cover: { source: 'audible' as const, image: '51+abc' },
    square: true,
    links: [
      { source: 'audible' as const, id: 'B0' },
      { source: 'goodreads' as const, id: '1' },
    ],
    seriesName: 'Gothic',
    seriesIndex: '2',
  };

  it('livre renvoyé au format de BookOrbit', () => {
    expect(workBodyOf(WORK)).toEqual({
      workKey: 'carmilla|le fanu',
      title: 'Carmilla',
      authors: ['Sheridan Le Fanu'],
      coverUrl: '/api/v1/discover/covers/audible/51%2Babc',
      coverShape: 'square',
      links: [
        { source: 'audible', id: 'B0', url: 'https://www.audible.com/pd/B0' },
        { source: 'goodreads', id: '1', url: 'https://www.goodreads.com/book/show/1' },
      ],
      seriesName: 'Gothic',
      seriesIndex: '2',
    });
    expect(workBodyOf({ ...WORK, cover: null, seriesName: null, seriesIndex: null })).toMatchObject(
      {
        coverUrl: null,
      },
    );
  });

  it('demande : premier site, numéro de tome entier seulement', () => {
    expect(requestBodyOf(WORK, 'audiobook')).toEqual({
      title: 'Carmilla',
      authors: ['Sheridan Le Fanu'],
      seriesName: 'Gothic',
      seriesIndex: 2,
      mediaKind: 'audiobook',
      providerKey: 'audible',
      providerId: 'B0',
    });
    expect(requestBodyOf({ ...WORK, seriesIndex: '2.5' }, 'ebook')).not.toHaveProperty(
      'seriesIndex',
    );
    expect(
      normalizeRequested({ request: { id: 1, status: 'pending' }, subscribed: true }, '/'),
    ).toEqual({ status: 'pending', joined: true });
    expect(() => normalizeRequested({}, '/')).toThrow(UpstreamError);
  });

  it('demandes déjà faites : une ligne par type', () => {
    expect(availabilityBodyOf([WORK]).items.map((item) => item.mediaKind)).toEqual([
      'ebook',
      'audiobook',
    ]);
    const answers = [
      { ownedBookId: 4, existingRequestStatus: null, alreadySubscribed: false },
      { ownedBookId: null, existingRequestStatus: 'searching', alreadySubscribed: true },
    ];
    expect(normalizeAvailability(answers, [WORK], '/')).toEqual([
      {
        key: WORK.key,
        ebook: { owned: true, status: null, mine: false },
        audiobook: { owned: false, status: 'searching', mine: true },
      },
    ]);
    expect(() => normalizeAvailability([], [WORK], '/')).toThrow(UpstreamError);
  });

  it('livres enregistrés et masqués', () => {
    const saved = normalizeSavedPage({ works: [workBodyOf(WORK)], nextOffset: 50 }, '/saved');
    expect(saved).toMatchObject({ outcome: 'ok', nextCursor: '50' });
    expect(saved.suggestions[0]).toMatchObject({ key: WORK.key, saved: true, cover: WORK.cover });
    expect(normalizeSavedPage({ works: [] }, '/saved')).toMatchObject({
      outcome: 'empty',
      nextCursor: null,
    });
    const hidden = normalizeHidden(
      { works: [{ ...workBodyOf(WORK), reason: 'read' }] },
      [
        { kind: 'author', name: 'A' },
        { kind: 'autre', name: 'B' },
      ],
      '/hidden',
    );
    expect(hidden).toMatchObject({
      books: [{ reason: 'read', suggestion: { title: 'Carmilla' } }],
      mutes: [{ kind: 'author', name: 'A' }],
      nextOffset: null,
    });
  });
});
