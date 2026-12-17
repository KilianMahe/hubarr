// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi par tome des suivis Audible (#533) : statut d'un tome, filtres
// « surveillés », « complets » et « tomes manquants » ; fiche montée : signet
// de chaque tome (Maj+clic : plage), « Surveiller » du suivi, « Surveiller les
// nouveaux tomes », badge « Dans BookOrbit ».

import type { AudibleBook, AudibleFollow, AudibleFollowsResponse } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { bookStatus } from '../src/features/audible/audible-api';
import {
  audibleLibrary,
  hasMissing,
  isComplete,
  type AudibleLibraryFilter,
} from '../src/features/audible/library';
import { AUDIBLE_SERVICES as services, RESPONSE, SERIES } from './audible-fixtures';
import {
  ADMIN,
  WIDE_DESKTOP_WIDTH,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  type FakeCall,
} from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  setViewportWidth(WIDE_DESKTOP_WIDTH);
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const tome = (asin: string, sequence: string, extra: Partial<AudibleBook>): AudibleBook => ({
  asin,
  title: `Tome ${sequence}`,
  subtitle: null,
  sequence,
  releaseDate: '2024-01-01',
  state: 'released',
  image: null,
  url: `https://www.audible.fr/pd/${asin}`,
  monitored: true,
  ...extra,
});

/** Série de quatre tomes : présent (dans BookOrbit), manquant, non surveillé, à venir. */
const WATCHED: AudibleFollow = {
  ...SERIES,
  monitored: true,
  monitorNew: true,
  books: [
    tome('B0PHARE101', '1', { status: 'present', bookorbitId: 42 }),
    tome('B0PHARE102', '2', { status: 'missing', bookorbitId: null }),
    tome('B0PHARE103', '3', { status: 'unmonitored', monitored: false, bookorbitId: null }),
    tome('B0PHARE104', '4', {
      status: 'upcoming',
      state: 'announced',
      releaseDate: '2027-02-01',
      bookorbitId: null,
    }),
  ],
  nextAsin: 'B0PHARE104',
};
/** Série complète et non surveillée. */
const COMPLETE: AudibleFollow = {
  ...WATCHED,
  id: 5,
  title: 'Complète',
  monitored: false,
  books: [tome('B0COMPL101', '1', { status: 'present' })],
};

describe('statut et filtres', () => {
  it('statut : celui de la réponse, sinon déduit de la sortie', () => {
    expect(bookStatus({ state: 'released', status: 'present' })).toBe('present');
    expect(bookStatus({ state: 'released' })).toBe('missing');
    expect(bookStatus({ state: 'unknown' })).toBe('upcoming');
  });

  it('complet, tomes manquants, surveillés ou non', () => {
    expect(isComplete(COMPLETE)).toBe(true);
    expect(isComplete(WATCHED)).toBe(false);
    expect(hasMissing(WATCHED)).toBe(true);
    expect(
      isComplete({ ...COMPLETE, books: [tome('B0X0000001', '1', { status: 'upcoming' })] }),
    ).toBe(false);
    const ids = (filter: AudibleLibraryFilter) =>
      audibleLibrary([WATCHED, COMPLETE], { q: '', filter, sort: 'title' }).map((f) => f.id);
    expect(ids('monitored')).toEqual([1]);
    expect(ids('unmonitored')).toEqual([5]);
    expect(ids('complete')).toEqual([5]);
    expect(ids('missing')).toEqual([1]);
  });
});

describe('fiche', () => {
  const BODY: AudibleFollowsResponse = { ...RESPONSE, follows: [WATCHED], bookorbit: true };

  function routes(calls: FakeCall[], body: AudibleFollowsResponse = BODY) {
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
      'GET /api/audible': () => ({ body }),
      'POST /api/audible/1/suivi': (call) => {
        calls.push(call);
        return { body };
      },
      'POST /api/audible/1/livres/suivi': (call) => {
        calls.push(call);
        return { body };
      },
    });
  }

  async function mount(path: string) {
    const app = await mountApp(path, bootstrapOf({ user: ADMIN, services }));
    mounted.push(app.wrapper);
    await settle();
    return app;
  }

  it('statuts, badge BookOrbit, état surveillé dans les métadonnées', async () => {
    routes([]);
    const { wrapper } = await mount('/audible/1');
    const books = wrapper.findAll('[data-test="audible-book"]');
    expect(books.map((book) => book.attributes('data-status'))).toEqual([
      'present',
      'missing',
      'unmonitored',
      'upcoming',
    ]);
    expect(books[1]?.get('[data-test="audible-book-status"]').text()).toBe('Missing');
    expect(books[0]?.get('[data-test="audible-in-bookorbit"]').attributes('href')).toContain(
      'livres/bookorbit/42',
    );
    expect(books[1]?.find('[data-test="audible-in-bookorbit"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="audible-follow-monitored"]').text()).toBe('Monitored');
    expect(books[2]?.get('[data-test="audible-book-monitor"]').attributes('aria-pressed')).toBe(
      'false',
    );
  });

  it('signet d’un tome, puis Maj+clic : plage depuis le dernier tome cliqué', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mount('/audible/1');
    const toggles = wrapper.findAll('[data-test="audible-book-monitor"]');
    await toggles[0]?.trigger('click');
    await settle();
    await toggles[2]?.trigger('click', { shiftKey: true });
    await settle();
    expect(calls.map((call) => call.body)).toEqual([
      { asins: ['B0PHARE101'], monitored: false },
      { asins: ['B0PHARE101', 'B0PHARE102', 'B0PHARE103'], monitored: true },
    ]);
    expect(calls[0]?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('« Surveiller » du suivi et des nouveaux tomes', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mount('/audible/1');
    const button = wrapper.get('[data-test="audible-follow-monitor"]');
    expect(button.text()).toBe('Unmonitor');
    await button.trigger('click');
    await settle();
    await wrapper.get('[data-test="audible-follow-monitor-new"] input').setValue(false);
    await settle();
    expect(calls.map((call) => call.body)).toEqual([{ monitored: false }, { monitorNew: false }]);
  });

  it('suivi non surveillé : signets des tomes et option des nouveaux tomes désactivés', async () => {
    routes([], { ...BODY, follows: [{ ...WATCHED, monitored: false }] });
    const { wrapper } = await mount('/audible/1');
    expect(wrapper.get('[data-test="audible-follow-monitored"]').text()).toBe('Unmonitored');
    expect(wrapper.get('[data-test="audible-follow-monitor"]').text()).toBe('Monitor');
    for (const toggle of wrapper.findAll('[data-test="audible-book-monitor"]')) {
      expect(toggle.attributes('disabled')).toBeDefined();
    }
    expect(
      wrapper.get('[data-test="audible-follow-monitor-new"] input').attributes('disabled'),
    ).toBeDefined();
  });
});
