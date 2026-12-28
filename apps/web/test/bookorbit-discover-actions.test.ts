// SPDX-License-Identifier: AGPL-3.0-or-later
// Actions de Découvrir (Vikunja #302) : changements du lecteur appliqués aux
// suggestions déjà lues, demande, livre enregistré, livre ou auteur masqué
// puis rétabli, droits de la clé expliqués.

import { DEFAULT_USER_PREFERENCES, type BookorbitSuggestion } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useNotifyStore } from '../src/app/stores/notify';
import { NO_MARKS, applyMarks, muteId, workOf } from '../src/features/bookorbit/discover-actions';
import { discoverCriteriaOf, discoverSorts } from '../src/features/bookorbit/discover-criteria';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle, type FakeHandler } from './helpers';
import { tr } from './reading-fixtures';

const suggestion = (
  key: string,
  overrides: Partial<BookorbitSuggestion> = {},
): BookorbitSuggestion => ({
  key,
  title: `Title ${key}`,
  authors: ['Sheridan Le Fanu'],
  narrators: [],
  cover: null,
  square: true,
  links: [{ source: 'audible', id: 'B1', url: 'https://www.audible.com/pd/B1' }],
  seriesName: null,
  seriesIndex: null,
  description: null,
  durationSeconds: null,
  ratings: [],
  releaseDate: null,
  reasons: [],
  saved: false,
  ...overrides,
});
const page = (suggestions: BookorbitSuggestion[]) => ({
  suggestions,
  outcome: suggestions.length > 0 ? 'ok' : 'empty',
  partial: false,
  nextCursor: null,
  retryAfterSeconds: null,
  restarted: false,
});
const NONE = { owned: false, status: null, mine: false };
const text = (key: string, values?: Record<string, unknown>) =>
  tr(`books.bookorbit.discover.${key}`, values);
const BASE = '/api/livres/bookorbit/decouvrir';

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('changements du lecteur', () => {
  const ITEMS = [
    suggestion('a', { seriesName: 'Gothic Tales' }),
    suggestion('b', { authors: ['J.R.R. Tolkien'], saved: true }),
    suggestion('c', { authors: ['Émile Zola'] }),
  ];
  const keys = (marks: object) =>
    applyMarks(ITEMS, { ...NO_MARKS, ...marks })
      .map((item) => item.key)
      .join('');

  it('livre, auteur ou série masqués, quelle que soit la graphie du nom', () => {
    expect(keys({})).toBe('abc');
    expect(keys({ hidden: ['b'] })).toBe('ac');
    expect(keys({ muted: [muteId({ kind: 'author', name: 'J. R. R. Tolkien' })] })).toBe('ac');
    expect(keys({ muted: [muteId({ kind: 'series', name: 'gothic tales' })] })).toBe('bc');
    expect(keys({ muted: [muteId({ kind: 'series', name: 'Émile Zola' })] })).toBe('abc');
  });

  it('état enregistré du lecteur avant celui de BookOrbit', () => {
    const saved = applyMarks(ITEMS, { ...NO_MARKS, saved: { a: true, b: false } });
    expect(saved.map((item) => item.saved)).toEqual([true, false, false]);
  });

  it('livre envoyé sans l’adresse des sites', () => {
    expect(workOf(suggestion('a')).links).toEqual([{ source: 'audible', id: 'B1' }]);
  });

  it('livres enregistrés : ni date ni note, le dernier ajouté d’abord', () => {
    const criteria = discoverCriteriaOf({
      list: 'saved',
      date: 'year',
      rating: '4',
      sort: 'rating',
    });
    expect(criteria).toMatchObject({ list: 'saved', date: 'all', rating: 0, sort: 'added' });
    expect(discoverSorts('for-you')).not.toContain('added');
  });
});

async function mountPage(
  rights: { canMark?: boolean; canRequest?: boolean } = {},
  handlers: Record<string, FakeHandler> = {},
  path = '',
) {
  const { calls } = fakeFetch({
    'GET /api/livres/bookorbit/bibliotheques': () => ({ body: { libraries: [] } }),
    [`GET ${BASE}/etat`]: () => ({
      body: {
        state: 'ready',
        sources: ['audible', 'goodreads'],
        forYou: true,
        book: true,
        canMark: true,
        canRequest: true,
        ...rights,
      },
    }),
    [`GET ${BASE}`]: ({ url }) => ({
      body: url.includes('list=saved')
        ? page([suggestion('s', { saved: true })])
        : page([suggestion('a'), suggestion('b', { authors: ['Shirley Jackson'] })]),
    }),
    [`POST ${BASE}/demandes/etat`]: () => ({
      body: {
        states: [
          { key: 'a', ebook: NONE, audiobook: NONE },
          { key: 'b', ebook: NONE, audiobook: { owned: false, status: 'searching', mine: true } },
        ],
      },
    }),
    [`POST ${BASE}/enregistrer`]: () => ({ body: { ok: true } }),
    [`POST ${BASE}/masquer`]: () => ({ body: { ok: true } }),
    [`POST ${BASE}/ignorer`]: () => ({ body: { ok: true } }),
    [`POST ${BASE}/demander`]: () => ({ body: { status: 'pending', joined: false } }),
    ...handlers,
  });
  const { wrapper } = await mountApp(
    `/livres/bookorbit/decouvrir${path}`,
    bootstrapOf({
      user: ADMIN,
      userPreferences: { ...DEFAULT_USER_PREFERENCES, bookorbitView: 'extended' },
      services: {
        states: { bookorbit: { configured: true, disabled: false } },
        instances: { radarr: [], sonarr: [], lidarr: [] },
        sidebar: {},
      },
    }),
  );
  await settle();
  const rows = () => wrapper.findAll('[data-test="bookorbit-suggestion"]');
  const inBody = (test: string) => document.querySelector<HTMLElement>(`[data-test="${test}"]`);
  const click = async (test: string) => {
    const element = inBody(test);
    if (element === null) throw new Error(`absent : ${test}`);
    element.click();
    await settle();
  };
  const open = async (index: number) => {
    await rows()[index]?.get('button').trigger('click');
    await settle();
  };
  const sent = () => calls.filter((call) => call.method === 'POST' && !call.url.endsWith('/etat'));
  return { wrapper, rows, inBody, click, open, sent, notify: useNotifyStore() };
}

describe('actions de la page Découvrir', () => {
  it('demande : type du site par défaut, demandes déjà faites signalées', async () => {
    const { wrapper, rows, inBody, click, open, sent } = await mountPage();
    expect(rows()[0]?.find('[data-test="bookorbit-suggestion-requested"]').exists()).toBe(false);
    expect(rows()[1]?.find('[data-test="bookorbit-suggestion-requested"]').exists()).toBe(true);
    await open(0);
    await click('bookorbit-suggestion-ask');
    expect(sent()).toEqual([]);
    expect(inBody('bookorbit-request-dialog')?.textContent).toContain(text('request.hint'));
    await click('bookorbit-request-submit');
    expect(sent()).toMatchObject([
      { url: `${BASE}/demander`, body: { kind: 'audiobook', work: { key: 'a' } } },
    ]);
    wrapper.unmount();
  });

  it('type déjà demandé : envoi impossible, l’autre type reste possible', async () => {
    const { wrapper, inBody, click, open } = await mountPage();
    await open(1);
    expect(inBody('bookorbit-suggestion-request-audiobook')?.textContent).toContain(
      tr('requests.bookorbit.status.searching'),
    );
    await click('bookorbit-suggestion-ask');
    expect(inBody('bookorbit-request-standing')?.textContent).toContain(text('request.mine'));
    expect(inBody('bookorbit-request-submit')?.hasAttribute('disabled')).toBe(true);
    await click('bookorbit-request-kind-ebook');
    expect(inBody('bookorbit-request-submit')?.hasAttribute('disabled')).toBe(false);
    wrapper.unmount();
  });

  it('refus de BookOrbit affiché dans la fenêtre', async () => {
    const { wrapper, inBody, click, open } = await mountPage(
      {},
      {
        [`POST ${BASE}/demander`]: () => ({
          status: 502,
          body: {
            code: 'UPSTREAM_ERROR',
            message: 'books.bookorbit.discover.error.destination_required',
          },
        }),
      },
    );
    await open(0);
    await click('bookorbit-suggestion-ask');
    await click('bookorbit-request-submit');
    expect(inBody('bookorbit-request-error')?.textContent).toContain(
      text('error.destination_required'),
    );
    wrapper.unmount();
  });

  it('livre enregistré : repère sur la liste ; un échec ne change rien', async () => {
    let status = 502;
    const { wrapper, rows, click, open, notify } = await mountPage(
      {},
      {
        [`POST ${BASE}/enregistrer`]: () => ({
          status,
          body: status === 200 ? { ok: true } : { code: 'UPSTREAM_ERROR', message: 'refus' },
        }),
      },
    );
    const mark = () => rows()[0]?.find('[data-test="bookorbit-suggestion-saved"]').exists();
    await open(0);
    await click('bookorbit-suggestion-save');
    expect(mark()).toBe(false);
    expect(notify.queue.at(-1)).toMatchObject({ kind: 'error' });
    status = 200;
    await click('bookorbit-suggestion-save');
    expect(mark()).toBe(true);
    wrapper.unmount();
  });

  it('livre masqué, puis rétabli par « Annuler »', async () => {
    const { wrapper, rows, click, open, sent, notify } = await mountPage();
    await open(0);
    await click('bookorbit-suggestion-hide');
    await click('bookorbit-hide-read');
    expect(sent()[0]?.body).toMatchObject({ hidden: true, reason: 'read', work: { key: 'a' } });
    expect(
      rows()
        .map((row) => row.text())
        .join(),
    ).not.toContain('Title a');
    notify.act(notify.queue.at(-1)?.id ?? 0);
    await settle();
    expect(sent()[1]?.body).toMatchObject({ hidden: false });
    expect(rows()).toHaveLength(2);
    wrapper.unmount();
  });

  it('auteur masqué : tous ses livres quittent la liste', async () => {
    const { wrapper, rows, click, open, sent } = await mountPage();
    await open(1);
    await click('bookorbit-suggestion-hide');
    await click('bookorbit-hide-author');
    expect(sent()[0]?.body).toEqual({ kind: 'author', name: 'Shirley Jackson', muted: true });
    expect(rows()).toHaveLength(1);
    wrapper.unmount();
  });

  it('onglet Enregistrés : sans date ni note, un livre retiré disparaît', async () => {
    const { wrapper, rows, click, open } = await mountPage({}, {}, '?list=saved');
    expect(rows()).toHaveLength(1);
    expect(wrapper.find('[data-test="bookorbit-discover-date"]').exists()).toBe(false);
    await open(0);
    await click('bookorbit-suggestion-save');
    expect(rows()).toHaveLength(0);
    expect(wrapper.get('[data-test="bookorbit-discover-empty"]').text()).toContain(
      text('saved_empty'),
    );
    wrapper.unmount();
  });

  it('fenêtre des livres masqués : rétablir un livre et un auteur', async () => {
    const { wrapper, inBody, click, sent } = await mountPage(
      {},
      {
        [`GET ${BASE}/masques`]: () => ({
          body: {
            books: [{ reason: 'read', suggestion: suggestion('z') }],
            mutes: [{ kind: 'author', name: 'Bram Stoker' }],
            nextOffset: null,
          },
        }),
      },
    );
    await click('bookorbit-discover-hidden');
    expect(inBody('bookorbit-hidden-name')?.textContent).toContain('Bram Stoker');
    expect(inBody('bookorbit-hidden-book')?.textContent).toContain(text('hidden.reason.read'));
    await click('bookorbit-hidden-restore');
    expect(sent()[0]?.body).toEqual({ kind: 'author', name: 'Bram Stoker', muted: false });
    inBody('bookorbit-hidden-book')
      ?.querySelector<HTMLElement>('[data-test="bookorbit-hidden-restore"]')
      ?.click();
    await settle();
    expect(sent()[1]?.body).toMatchObject({ hidden: false, work: { key: 'z' } });
    wrapper.unmount();
  });

  it('clé en lecture seule : expliquée, aucune action ; permission de demande absente', async () => {
    const reader = await mountPage({ canMark: false, canRequest: false });
    expect(reader.wrapper.get('[data-test="bookorbit-discover-read-only"]').text()).toContain(
      text('read_only'),
    );
    await reader.open(0);
    expect(reader.inBody('bookorbit-suggestion-save')).toBeNull();
    reader.wrapper.unmount();
    document.body.innerHTML = '';

    const writer = await mountPage({ canRequest: false });
    expect(writer.wrapper.find('[data-test="bookorbit-discover-read-only"]').exists()).toBe(false);
    await writer.open(0);
    expect(writer.inBody('bookorbit-suggestion-ask')).toBeNull();
    expect(writer.inBody('bookorbit-suggestion-no-request')).not.toBeNull();
    writer.wrapper.unmount();
  });
});
