// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible, ajout en deux étapes et modification en masse (#544) :
// recherche puis formulaire (tomes à surveiller, nouveaux tomes ; retour aux
// résultats), suivi d'un livre sans option des nouveaux tomes ; bibliothèque
// en mode sélection (clic, Maj+clic pour une plage), seuls les champs choisis
// envoyés à `POST /api/audible/suivi`.

import type { AudibleFollow, AudibleFollowsResponse } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { VSelect } from 'vuetify/components';
import { setLocale } from '../src/app/plugins/i18n';
import { AUDIBLE_SERVICES as services, BOOK, RESPONSE, SERIES } from './audible-fixtures';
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

const THIRD: AudibleFollow = { ...SERIES, id: 3, asin: 'B0ABYSSE01', title: 'Échos' };
const BODY: AudibleFollowsResponse = { ...RESPONSE, follows: [SERIES, BOOK, THIRD] };

function routes(calls: FakeCall[]) {
  fakeFetch({
    'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
    'GET /api/audible': () => ({ body: BODY }),
    'GET /api/audible/recherche': () => ({
      body: {
        market: 'fr',
        items: [
          {
            asin: 'B0GLACE009',
            kind: 'book',
            title: 'Les Glaces',
            subtitle: null,
            authors: 'Maëlle Kerbrat',
            narrators: '',
            image: null,
            releaseDate: '2027-01-10',
            series: [{ asin: 'B0PHARE002', title: 'Les Glaces', sequence: '1' }],
            url: 'https://www.audible.fr/pd/B0GLACE009',
            following: false,
          },
        ],
      },
    }),
    'POST /api/audible/add': (call) => {
      calls.push(call);
      return { body: BODY };
    },
    'POST /api/audible/suivi': (call) => {
      calls.push(call);
      return { body: BODY };
    },
  });
}

const dialog = () => document.querySelector('[data-test="audible-search-dialog"]');
const clickIn = (selector: string) => {
  dialog()?.querySelector<HTMLElement>(selector)?.click();
};

async function openSearch(): Promise<VueWrapper> {
  const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
  mounted.push(wrapper);
  await settle();
  await wrapper.get('[data-test="audible-follow-open"]').trigger('click');
  await settle();
  const input = dialog()?.querySelector<HTMLInputElement>(
    '[data-test="audible-search-input"] input',
  );
  if (input) {
    input.value = 'glaces';
    input.dispatchEvent(new Event('input'));
  }
  clickIn('[data-test="audible-search-submit"]');
  await settle();
  return wrapper;
}

describe('ajout en deux étapes', () => {
  it('série : formulaire, retour aux résultats, puis suivi avec les choix', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const wrapper = await openSearch();

    clickIn('[data-test="audible-search-follow-series"]');
    await settle();
    expect(calls).toHaveLength(0);
    expect(dialog()?.querySelector('[data-test="audible-add-title"]')?.textContent).toBe(
      'Les Glaces',
    );
    expect(dialog()?.querySelector('[data-test="audible-add-monitor-new"]')).toBeTruthy();

    // Retour : les résultats sont gardés.
    clickIn('[data-test="audible-add-back"]');
    await settle();
    expect(dialog()?.querySelector('[data-test="audible-add-form"]')).toBeNull();
    expect(dialog()?.querySelectorAll('[data-test="audible-search-result"]')).toHaveLength(1);

    clickIn('[data-test="audible-search-follow-series"]');
    await settle();
    // Tomes à venir seulement (le menu de Vuetify ne s'ouvre pas sous happy-dom).
    wrapper
      .findAllComponents(VSelect)
      .find((select) => select.attributes('data-test') === 'audible-add-monitor')
      ?.vm.$emit('update:modelValue', 'upcoming');
    dialog()
      ?.querySelector<HTMLInputElement>('[data-test="audible-add-monitor-new"] input')
      ?.click();
    await settle();
    clickIn('[data-test="audible-add-submit"]');
    await settle();
    expect(calls[0]?.body).toEqual({
      kind: 'series',
      asin: 'B0PHARE002',
      market: 'fr',
      monitor: 'upcoming',
      monitorNew: false,
    });
    expect(calls[0]?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('livre : pas d’option des nouveaux tomes, tous les tomes par défaut', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    await openSearch();
    clickIn('[data-test="audible-search-follow"]');
    await settle();
    expect(dialog()?.querySelector('[data-test="audible-add-monitor-new"]')).toBeNull();
    clickIn('[data-test="audible-add-submit"]');
    await settle();
    expect(calls[0]?.body).toEqual({
      kind: 'book',
      asin: 'B0GLACE009',
      market: 'fr',
      monitor: 'all',
    });
  });
});

describe('modification en masse', () => {
  it('sélection (Maj+clic : plage), seuls les champs choisis partent', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-test="bulk-bar"]').exists()).toBe(false);
    await wrapper.get('[data-test="audible-select-mode"]').trigger('click');
    await settle();

    // Affiches triées par titre : Échos, Le Silence des Glaciers, Les Chroniques du Phare.
    const cards = wrapper.findAll('[data-test="audible-follow"] .poster-card__hit');
    expect(cards).toHaveLength(3);
    await cards[0]?.trigger('click');
    await cards[2]?.trigger('click', { shiftKey: true });
    await settle();
    expect(wrapper.get('[data-test="bulk-count"]').text()).toBe('3 selected');
    // Un clic simple retire un suivi de la sélection.
    await cards[1]?.trigger('click');
    await settle();
    expect(wrapper.get('[data-test="bulk-count"]').text()).toBe('2 selected');

    await wrapper.get('[data-test="audible-bulk-edit"]').trigger('click');
    await settle();
    const save = () => document.querySelector<HTMLButtonElement>('[data-test="audible-bulk-save"]');
    // Rien de choisi : enregistrement impossible.
    expect(save()?.disabled).toBe(true);
    wrapper
      .findAllComponents(VSelect)
      .find((select) => select.attributes('data-test') === 'audible-bulk-monitored')
      ?.vm.$emit('update:modelValue', 'false');
    await settle();
    save()?.click();
    await settle();
    const call = calls.find((c) => c.url.endsWith('/api/audible/suivi'));
    expect(call?.body).toEqual({ ids: [3, 1], monitored: false });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
    // Enregistré : la sélection se ferme.
    expect(wrapper.find('[data-test="bulk-bar"]').exists()).toBe(false);
  });
});
