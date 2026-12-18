// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes de BookOrbit (#509) : critères de l'URL, bibliothèque
// proposée, méta et état d'une demande ; vue montée : sections à compteurs,
// approbation avec la bibliothèque choisie, refus avec une note, bandeau
// d'une clé en lecture seule, état vide d'une clé sans la permission des
// demandes, aucune action pour un compte en lecture.

import type { BookorbitRequest, BookorbitRequestsPage, BootstrapServices } from '@hubarr/shared';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  WIDE_DESKTOP_WIDTH,
} from './helpers';
import {
  criteriaOf,
  defaultLibrary,
  requestMeta,
  requestsParams,
} from '../src/features/bookorbit/bookorbit-requests';

const request = (id: number, overrides: Partial<BookorbitRequest> = {}): BookorbitRequest => ({
  id,
  title: `Request ${String(id)}`,
  subtitle: null,
  authors: ['Frank Herbert'],
  series: null,
  seriesIndex: null,
  year: 1965,
  language: 'en',
  kind: 'ebook',
  status: 'pending',
  requester: 'Alice Martin',
  note: null,
  libraryId: null,
  libraryName: null,
  decidedBy: null,
  decidedAt: null,
  decisionNote: null,
  bookId: null,
  selfServe: false,
  reason: null,
  download: null,
  createdAt: '2026-12-13T09:00:00.000Z',
  updatedAt: '2026-12-13T09:00:00.000Z',
  ...overrides,
});

describe('demandes BookOrbit : fonctions pures', () => {
  it('critères lus de façon tolérante, seul l’écart au défaut est envoyé', () => {
    expect(criteriaOf({ view: 'nope', kind: 'audiobook', q: ' dune ', page: '-2' })).toEqual({
      view: 'needs_action',
      q: 'dune',
      kind: 'audiobook',
      page: 1,
    });
    expect(requestsParams(criteriaOf({})).toString()).toBe('');
    expect(requestsParams(criteriaOf({ view: 'closed', page: '3' })).toString()).toBe(
      'view=closed&page=3',
    );
  });

  it('bibliothèque proposée : celle de la demande, sinon la seule visible', () => {
    expect(defaultLibrary({ libraryId: 2 }, [{ id: 1 }])).toBe(2);
    expect(defaultLibrary({ libraryId: null }, [{ id: 1 }])).toBe(1);
    expect(defaultLibrary({ libraryId: null }, [{ id: 1 }, { id: 2 }])).toBeNull();
    expect(defaultLibrary({ libraryId: null }, [])).toBeNull();
  });

  it('méta : année, série et tome, langue', () => {
    expect(requestMeta({ year: 1965, series: 'Dune', seriesIndex: 1, language: 'fr' })).toEqual([
      '1965',
      'Dune · 1',
      'FR',
    ]);
    expect(requestMeta({ year: null, series: 'Dune', seriesIndex: null, language: null })).toEqual([
      'Dune',
    ]);
  });
});

const services: BootstrapServices = {
  states: { bookorbit: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [], lidarr: [] },
  sidebar: {},
};

const LIBRARIES = {
  libraries: [
    { id: 2, name: 'Audiobooks', books: 2, ebooks: 0, audiobooks: 2, sizeBytes: 1000 },
    { id: 1, name: 'Ebooks', books: 6, ebooks: 6, audiobooks: 0, sizeBytes: 1000 },
  ],
};

const page = (overrides: Partial<BookorbitRequestsPage> = {}): BookorbitRequestsPage => ({
  items: [
    request(1, { note: 'Version française si possible' }),
    request(2, { kind: 'audiobook', libraryId: 2, libraryName: 'Audiobooks' }),
    request(5, {
      status: 'downloading',
      download: {
        release: 'Isaac Asimov - Foundation [EPUB]',
        status: 'downloading',
        progress: 42,
        client: 'qBittorrent',
        error: null,
      },
    }),
    request(6, { status: 'available', bookId: 5 }),
  ],
  total: 4,
  page: 1,
  perPage: 20,
  counts: { needs_action: 2, in_progress: 1, finished: 1, closed: 3 },
  canDecide: true,
  ...overrides,
});

describe('Demandes › BookOrbit', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  async function mount(
    body: BookorbitRequestsPage | { status: number; body: unknown },
    user = ADMIN,
  ) {
    setViewportWidth(WIDE_DESKTOP_WIDTH);
    const fetch = fakeFetch({
      'GET /api/demandes/bookorbit': () => ('status' in body ? body : { body }),
      'GET /api/livres/bookorbit/bibliotheques': () => ({ body: LIBRARIES }),
      'POST /api/demandes/bookorbit/1/approuver': () => ({
        body: request(1, { status: 'approved' }),
      }),
      'POST /api/demandes/bookorbit/2/refuser': () => ({
        body: request(2, { status: 'rejected' }),
      }),
    });
    const { wrapper } = await mountApp('/demandes/bookorbit', bootstrapOf({ user, services }));
    await settle();
    return { wrapper, calls: fetch.calls };
  }

  it('en-tête « Demandes », sections à compteurs, demandes', async () => {
    const { wrapper } = await mount(page());
    // Page de la famille Demandes : ni onglets de Livres, ni sélecteur sans Seerr.
    expect(wrapper.find('[data-test="bookorbit-tabs"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="requests-switcher"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="bookorbit-requests-subtitle"]').text()).toMatch(
      /BookOrbit.*2 to handle/,
    );
    const rows = wrapper.findAll('[data-test="bookorbit-request"]');
    expect(rows).toHaveLength(4);
    expect(rows[0]?.text()).toContain('Request 1');
    expect(rows[0]?.text()).toContain('Alice Martin');
    expect(rows[0]?.get('[data-test="bookorbit-request-note"]').text()).toContain(
      'Version française si possible',
    );
    expect(rows[2]?.get('[data-test="bookorbit-request-detail"]').text()).toContain('42%');
    expect(rows[2]?.get('[data-test="bookorbit-request-status"]').text()).toBe('Downloading');
    // Demande disponible : couverture du livre BookOrbit et lien vers sa fiche.
    expect(rows[3]?.find('img').attributes('src')).toBe('api/bookorbit/books/5/thumbnail');
    expect(rows[3]?.get('[data-test="bookorbit-request-book"]').attributes('href')).toContain(
      '/livres/bookorbit/5',
    );
    // Approuver et Refuser seulement sur les demandes en attente.
    expect(wrapper.findAll('[data-test="bookorbit-request-approve"]')).toHaveLength(2);
    expect(wrapper.text()).toContain('To handle');
    wrapper.unmount();
  });

  it('approuver avec la bibliothèque proposée, refuser avec une note', async () => {
    const { wrapper, calls } = await mount(page());
    const rows = wrapper.findAll('[data-test="bookorbit-request"]');
    // Demande 1 sans bibliothèque, deux bibliothèques visibles : rien n'est imposé.
    await rows[0]?.get('[data-test="bookorbit-request-approve"]').trigger('click');
    await settle();
    expect(calls.find((call) => call.url.endsWith('/1/approuver'))?.body).toEqual({});

    await rows[1]?.get('[data-test="bookorbit-request-reject"]').trigger('click');
    await settle();
    const note = document.querySelector<HTMLTextAreaElement>(
      '[data-test="bookorbit-request-reject-note"] textarea',
    );
    if (!note) throw new Error('champ absent');
    note.value = '  Déjà dans la bibliothèque ';
    note.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLElement>('[data-test="confirm"]')?.click();
    await settle();
    expect(calls.find((call) => call.url.endsWith('/2/refuser'))?.body).toEqual({
      note: 'Déjà dans la bibliothèque',
    });
    wrapper.unmount();
  });

  it('refus : la note saisie dès l’ouverture garde le focus (#586)', async () => {
    const { wrapper, calls } = await mount(page());
    const rows = wrapper.findAll('[data-test="bookorbit-request"]');
    await rows[1]?.get('[data-test="bookorbit-request-reject"]').trigger('click');
    await flushPromises();
    const note = document.querySelector<HTMLTextAreaElement>(
      '[data-test="bookorbit-request-reject-note"] textarea',
    );
    if (!note) throw new Error('champ absent');
    // Saisie avant le délai de `focus-cancel` : le focus reste sur la note.
    note.focus();
    await settle();
    expect(document.activeElement).toBe(note);
    note.value = 'Déjà lu';
    note.dispatchEvent(new Event('input'));
    await settle();
    document.querySelector<HTMLElement>('[data-test="confirm"]')?.click();
    await settle();
    expect(calls.find((call) => call.url.endsWith('/2/refuser'))?.body).toEqual({
      note: 'Déjà lu',
    });
    wrapper.unmount();
  });

  it('clé en lecture seule : bandeau et aucune action', async () => {
    const { wrapper } = await mount(page({ canDecide: false }));
    expect(wrapper.find('[data-test="bookorbit-requests-read-only"]').exists()).toBe(true);
    expect(wrapper.findAll('[data-test="bookorbit-request-approve"]')).toHaveLength(0);
    expect(wrapper.findAll('[data-test="bookorbit-request-status"]')).toHaveLength(4);
    wrapper.unmount();
  });

  it('compte en lecture sur BookOrbit : aucune action, sans bandeau', async () => {
    const reader = {
      ...ADMIN,
      id: 2,
      role: 'user' as const,
      permissions: { bookorbit: 'read' as const },
    };
    const { wrapper } = await mount(page(), reader);
    expect(wrapper.findAll('[data-test="bookorbit-request-approve"]')).toHaveLength(0);
    expect(wrapper.find('[data-test="bookorbit-requests-read-only"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('clé sans la permission des demandes : état vide explicite', async () => {
    const { wrapper } = await mount({
      status: 502,
      body: {
        code: 'UPSTREAM_ERROR',
        service: 'bookorbit',
        message: 'requests.bookorbit.error.key_permission',
      },
    });
    const empty = wrapper.get('[data-test="bookorbit-requests-permission"]');
    expect(empty.text()).toContain('Manage book requests');
    wrapper.unmount();
  });
});
