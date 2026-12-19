// SPDX-License-Identifier: AGPL-3.0-or-later
// Audiobookshelf (#617) : couverture proxifiée (URL relative, version),
// widgets proposés seulement si le service est lisible et rangés sous
// « Livres » ; cartes « Livres audio récents » et « Écoute en cours »
// (couvertures, icône sans couverture, progression, aucun lien) et tuile
// « Livres audio » des Indicateurs.

import type { AudiobookshelfBook } from '@hubarr/shared';
import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, type Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { i18n } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import { useSessionStore } from '../src/app/stores/session';
import { audiobookshelfCover } from '../src/features/audiobookshelf/audiobookshelf-api';
import HomeStats from '../src/features/dashboard/HomeStats.vue';
import AudiobookshelfListeningCard from '../src/features/dashboard/cards/AudiobookshelfListeningCard.vue';
import AudiobookshelfRecentCard from '../src/features/dashboard/cards/AudiobookshelfRecentCard.vue';
import { HOME_WIDGET_GROUP, groupServices } from '../src/features/dashboard/home-widgets';
import { ADMIN, bootstrapOf, fakeFetch, settle } from './helpers';

const ID = '4be7eaf8-33e6-43f7-ad49-e97f406f7b5f';

describe('livres audio d’Audiobookshelf', () => {
  it('couverture : URL relative de Hubarr, jamais celle d’Audiobookshelf', () => {
    expect(audiobookshelfCover({ id: ID, hasCover: true, coverVersion: '1797634911181' })).toBe(
      `api/audiobookshelf/items/${ID}/cover?t=1797634911181`,
    );
    expect(audiobookshelfCover({ id: ID, hasCover: true, coverVersion: '' })).toBe(
      `api/audiobookshelf/items/${ID}/cover`,
    );
    expect(audiobookshelfCover({ id: ID, hasCover: false, coverVersion: '1' })).toBeNull();
  });

  it('widgets rangés sous « Livres », avec BookOrbit', () => {
    expect(HOME_WIDGET_GROUP.audiobookshelf_recent).toBe('books');
    expect(HOME_WIDGET_GROUP.audiobookshelf_listening).toBe('books');
    expect(groupServices('books', () => true)).toEqual(['bookorbit', 'audiobookshelf']);
  });
});

const book = (overrides: Partial<AudiobookshelfBook>): AudiobookshelfBook => ({
  id: ID,
  title: 'Project Hail Mary',
  author: 'Andy Weir',
  progress: null,
  hasCover: true,
  coverVersion: '4000',
  addedAt: '2026-12-13T10:00:00.000Z',
  listenedAt: null,
  ...overrides,
});

const BOOKS = [
  book({ progress: 42.4 }),
  book({ id: 'martian', title: 'The Martian', author: null, hasCover: false, progress: 90 }),
];

function mountCard(component: Component) {
  const pinia = createPinia();
  useSessionStore(pinia).hydrate(
    bootstrapOf({
      user: ADMIN,
      services: {
        states: { audiobookshelf: { configured: true, disabled: false } },
        instances: { radarr: [], sonarr: [] },
        sidebar: {},
      },
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const blank = defineComponent({ render: () => null });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: blank }],
  });
  return mount(component, {
    attachTo: document.body,
    global: {
      plugins: [
        pinia,
        i18n,
        router,
        createHubarrVuetify().plugin,
        [VueQueryPlugin, { queryClient }],
      ],
    },
  });
}

describe('cartes Audiobookshelf', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('Écoute en cours : couverture proxifiée, icône sans couverture, progression, aucun lien', async () => {
    fakeFetch({ 'GET /api/audiobookshelf/listening': () => ({ body: { books: BOOKS } }) });
    const wrapper = mountCard(AudiobookshelfListeningCard);
    await settle();
    const items = wrapper.findAll('[data-test="audiobookshelf-listening-item"]');
    expect(items).toHaveLength(2);
    expect(items[0]?.text()).toContain('Project Hail Mary');
    expect(items[0]?.text()).toContain('Andy Weir');
    expect(items[1]?.text()).toContain(i18n.global.t('dashboard.audiobookshelf.unknown_author'));
    const images = wrapper.findAllComponents({ name: 'VImg' });
    expect(images.map((image) => image.props('src') as string)).toEqual([
      `api/audiobookshelf/items/${ID}/cover?t=4000`,
      '',
    ]);
    expect(items[1]?.find('[data-test="poster-fallback"]').exists()).toBe(true);
    expect(items[0]?.find('[data-test="poster-progress"]').exists()).toBe(true);
    // Aucun lien : ni ancre, ni bouton « Tout voir ».
    expect(wrapper.find('a').exists()).toBe(false);
    wrapper.unmount();
  });

  it('Livres audio récents ; masqué quand Audiobookshelf n’a aucun livre', async () => {
    fakeFetch({ 'GET /api/audiobookshelf/recent': () => ({ body: { books: BOOKS } }) });
    const wrapper = mountCard(AudiobookshelfRecentCard);
    await settle();
    expect(wrapper.find('[data-test="card-audiobookshelf-recent"]').text()).toContain(
      i18n.global.t('dashboard.audiobookshelf.recent_title'),
    );
    expect(wrapper.findAll('[data-test="audiobookshelf-recent-item"]')).toHaveLength(2);
    expect(wrapper.find('[data-test="poster-progress"]').exists()).toBe(false);
    wrapper.unmount();

    fakeFetch({ 'GET /api/audiobookshelf/recent': () => ({ body: { books: [] } }) });
    const empty = mountCard(AudiobookshelfRecentCard);
    await settle();
    expect(empty.find('[data-test="card-audiobookshelf-recent"]').exists()).toBe(false);
    empty.unmount();
  });

  it('Indicateurs : tuile « Livres audio » et nombre de bibliothèques', async () => {
    fakeFetch({
      'GET /api/audiobookshelf/stats': () => ({ body: { libraries: 2, audiobooks: 5 } }),
    });
    const wrapper = mountCard(HomeStats);
    await flushPromises();
    await settle();
    const tile = wrapper.find('[data-test="home-stat-audiobooks"]');
    expect(tile.text()).toContain(i18n.global.t('dashboard.home.audiobooks'));
    expect(tile.text()).toContain('5');
    expect(tile.text()).toContain(i18n.global.t('dashboard.home.audiobooks_detail', { count: 2 }));
    wrapper.unmount();
  });
});
