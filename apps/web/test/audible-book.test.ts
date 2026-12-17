// SPDX-License-Identifier: AGPL-3.0-or-later
// Fiche d'un tome d'un suivi Audible (#532, `/audible/:id/livres/:asin`) :
// libellé de la langue, bandeau (état, série, chiffres clés), résumé, actions
// Audible et Chaptarr, détails indisponibles, tome inconnu ; titre d'un tome
// de la fiche du suivi qui ouvre sa page.

import type { AudibleBookDetails } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { audibleLanguageLabel } from '../src/features/audible/audible-api';
import { AUDIBLE_SERVICES as services, RESPONSE } from './audible-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const DETAILS: AudibleBookDetails = {
  asin: 'B0PHARE101',
  summary: 'Au bout du monde, un phare.\n\nEt une lanterne.',
  authors: 'Maëlle Kerbrat',
  narrators: 'Jeanne Roux',
  runtimeMinutes: 612,
  language: 'french',
  publisher: 'Éditions du Large',
  format: 'unabridged',
  series: [],
};

function routes(details: () => { status?: number; body: unknown }) {
  fakeFetch({
    'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
    'GET /api/audible': () => ({ body: RESPONSE }),
    'GET /api/audible/1/livres/B0PHARE101': details,
    'GET /api/audible/1/livres/B0PHARE103': () => ({
      body: { ...DETAILS, asin: 'B0PHARE103', summary: null },
    }),
  });
}

/** Chaptarr configuré : sa fiche de livre s'ouvre. */
const withChaptarr = {
  ...services,
  states: { ...services.states, chaptarr: { configured: true, disabled: false } },
};

async function mount(path: string) {
  const app = await mountApp(path, bootstrapOf({ user: ADMIN, services: withChaptarr }));
  mounted.push(app.wrapper);
  await settle();
  return app;
}

describe('fiche d’un tome', () => {
  it('langue : nom du catalogue dans la langue de l’interface', () => {
    expect(audibleLanguageLabel('french', 'en')).toBe('French');
    expect(audibleLanguageLabel('english', 'fr')).toBe('Anglais');
    expect(audibleLanguageLabel('klingon', 'en')).toBe('Klingon');
  });

  it('bandeau, chiffres clés, résumé ; Chaptarr ouvre la fiche du livre', async () => {
    routes(() => ({ body: DETAILS }));
    const { wrapper, router } = await mount('/audible/1/livres/B0PHARE101');
    expect(wrapper.get('[data-test="audible-book-title"]').text()).toBe('La Lanterne');
    expect(wrapper.get('[data-test="audible-book-page-state"]').text()).toContain('Available');
    const meta = wrapper.get('[data-test="audible-book-meta"]').text();
    expect(meta).toContain('Maëlle Kerbrat');
    expect(meta).toContain('Les Chroniques du Phare');
    expect(meta).toContain('Book 1');
    const facts = wrapper.get('[data-test="detail-facts"]').text();
    for (const part of ['Jeanne Roux', '10 h 12', 'French', 'Éditions du Large', 'Unabridged'])
      expect(facts).toContain(part);
    expect(wrapper.get('[data-test="audible-book-summary"]').text()).toContain('Et une lanterne.');
    expect(wrapper.get('[data-test="audible-book-open"]').attributes('href')).toBe(
      'https://www.audible.fr/pd/B0PHARE101',
    );
    await wrapper.get('[data-test="audible-book-chaptarr"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('chaptarr-book');
    expect(router.currentRoute.value.params.id).toBe('7');
  });

  it('tome annoncé sans résumé : pas de recherche, « Ajouter à Chaptarr »', async () => {
    routes(() => ({ body: DETAILS }));
    const { wrapper } = await mount('/audible/1/livres/B0PHARE103');
    expect(wrapper.get('[data-test="audible-book-page-state"]').text()).toContain('Announced');
    expect(wrapper.find('[data-test="audible-book-search"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="audible-book-summary"]').text()).toContain(
      'No summary on Audible.',
    );
    expect(wrapper.get('[data-test="audible-book-chaptarr"]').text()).toContain('Add to Chaptarr');
  });

  it('Audible sans réponse : le tome reste affiché, avec une alerte', async () => {
    routes(() => ({ status: 502, body: { code: 'UPSTREAM_UNAVAILABLE', service: 'audible' } }));
    const { wrapper } = await mount('/audible/1/livres/B0PHARE101');
    expect(wrapper.get('[data-test="audible-book-title"]').text()).toBe('La Lanterne');
    expect(wrapper.find('[data-test="audible-book-details-error"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="detail-facts"]').exists()).toBe(false);
  });

  it('retour d’une fiche ouverte directement : fiche du suivi', async () => {
    routes(() => ({ body: DETAILS }));
    const { wrapper, router } = await mount('/audible/1/livres/B0PHARE101');
    await wrapper.get('[data-test="audible-book-back"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('audible-follow');
  });

  it('tome inconnu : état « introuvable » ; titre d’un tome de la fiche du suivi', async () => {
    routes(() => ({ body: DETAILS }));
    const missing = await mount('/audible/1/livres/B0INCONNU1');
    expect(missing.wrapper.find('[data-test="audible-book-not-found"]').exists()).toBe(true);

    const { wrapper, router } = await mount('/audible/1');
    await wrapper.get('[data-test="audible-book-link"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('audible-book');
    expect(router.currentRoute.value.params).toMatchObject({ id: '1', asin: 'B0PHARE101' });
  });
});
