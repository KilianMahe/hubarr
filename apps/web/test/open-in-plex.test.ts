// SPDX-License-Identifier: AGPL-3.0-or-later
// « Ouvrir dans Plex » (lot 6) : lien affiché seulement si Plex est lisible
// par le compte et que le titre est dans ses bibliothèques.

import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { useSessionStore } from '../src/app/stores/session';
import OpenInPlexLink from '../src/components/OpenInPlexLink.vue';
import { bootstrapOf, fakeFetch, settle } from './helpers';

const URL_10 = 'https://app.plex.tv/desktop/#!/server/m1/details?key=%2Flibrary%2Fmetadata%2F10';

beforeAll(async () => {
  await setLocale('en');
});
afterEach(() => {
  vi.unstubAllGlobals();
});

interface LinkProps {
  type: 'movie' | 'show';
  tmdbId?: number;
  tvdbId?: number;
  imdbId?: string;
}

function render(plex: boolean, props: LinkProps) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const base = bootstrapOf().services;
  useSessionStore().setServices({
    ...base,
    states: plex ? { ...base.states, plex: { configured: true, disabled: false } } : base.states,
  });
  const queryClient = new QueryClient();
  return mount(OpenInPlexLink, {
    props,
    global: { plugins: [i18n, pinia, [VueQueryPlugin, { queryClient }]] },
  });
}

describe('OpenInPlexLink', () => {
  it('titre trouvé : lien app.plex.tv avec les identifiants du film', async () => {
    const { calls } = fakeFetch({ 'GET /api/plex/locate': () => ({ body: { url: URL_10 } }) });
    const wrapper = render(true, { type: 'movie', tmdbId: 603, imdbId: 'tt0133093' });
    await settle();
    const link = wrapper.get('[data-test="open-in-plex"]');
    expect(link.attributes('href')).toBe(URL_10);
    expect(link.attributes('aria-label')).toBe('Open in Plex');
    expect(calls[0]?.url).toBe('/api/plex/locate?type=movie&tmdbId=603&imdbId=tt0133093');
  });

  it('titre absent de Plex : rien n’est affiché', async () => {
    fakeFetch({ 'GET /api/plex/locate': () => ({ body: { url: null } }) });
    const wrapper = render(true, { type: 'show', tvdbId: 70001 });
    await settle();
    expect(wrapper.find('[data-test="open-in-plex"]').exists()).toBe(false);
  });

  it('Plex non lisible, ou aucun identifiant : aucun appel', async () => {
    const { calls } = fakeFetch({});
    render(false, { type: 'movie', tmdbId: 603 });
    render(true, { type: 'movie', tmdbId: 0, imdbId: 'pas-un-imdb' });
    await settle();
    expect(calls).toHaveLength(0);
  });
});
