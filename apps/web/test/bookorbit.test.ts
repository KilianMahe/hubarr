// SPDX-License-Identifier: AGPL-3.0-or-later
// BookOrbit (#507) : miniature proxifiée (URL relative, version de la
// couverture), auteurs, widgets proposés seulement si le service est lisible
// et rangés sous « Livres » dans le catalogue ; cartes « Livres récents » et
// « Lecture en cours » (couvertures, icône sans couverture, progression,
// aucun lien) et tuile « Livres » des Indicateurs.

import type { BookorbitBook } from '@hubarr/shared';
import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, type Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { i18n } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import { useSessionStore } from '../src/app/stores/session';
import HomeStats from '../src/features/dashboard/HomeStats.vue';
import BookorbitReadingCard from '../src/features/dashboard/cards/BookorbitReadingCard.vue';
import BookorbitRecentCard from '../src/features/dashboard/cards/BookorbitRecentCard.vue';
import { ADMIN, bootstrapOf, fakeFetch, settle } from './helpers';
import { bookorbitAuthors, bookorbitCover } from '../src/features/bookorbit/bookorbit-api';
import {
  HOME_WIDGET_GROUP,
  groupServices,
  widgetAvailable,
} from '../src/features/dashboard/home-widgets';

describe('livres de BookOrbit', () => {
  it('miniature : URL relative de Hubarr, jamais celle de BookOrbit', () => {
    expect(
      bookorbitCover({ id: 5, hasCover: true, coverVersion: 'ebook:2026-12-13T13:01:59.560Z:-' }),
    ).toBe('api/bookorbit/books/5/thumbnail?t=ebook%3A2026-12-13T13%3A01%3A59.560Z%3A-');
    expect(bookorbitCover({ id: 5, hasCover: true, coverVersion: '' })).toBe(
      'api/bookorbit/books/5/thumbnail',
    );
    expect(bookorbitCover({ id: 2, hasCover: false, coverVersion: 'legacy:x' })).toBeNull();
  });

  it('auteurs joints, `null` sans auteur', () => {
    expect(bookorbitAuthors({ authors: ['Neil Gaiman', 'Terry Pratchett'] })).toBe(
      'Neil Gaiman, Terry Pratchett',
    );
    expect(bookorbitAuthors({ authors: [] })).toBeNull();
  });
});

describe('widgets BookOrbit', () => {
  const viewer = { admin: false, act: false };
  const configured = (bookorbit: boolean) =>
    ({
      radarr: false,
      sonarr: false,
      seerr: false,
      tmdb: false,
      tautulli: false,
      transmission: false,
      tracearr: false,
      emby: false,
      jellyfin: false,
      plex: false,
      lidarr: false,
      chaptarr: false,
      bazarr: false,
      prowlarr: false,
      resume: false,
      truenas: false,
      bookorbit,
      gluetun: false,
      downloads: false,
    }) as const;

  it('proposés à tout compte qui lit BookOrbit, rangés sous « Livres »', () => {
    for (const id of ['bookorbit_recent', 'bookorbit_reading'] as const) {
      expect(widgetAvailable(id, configured(true), viewer)).toBe(true);
      expect(widgetAvailable(id, configured(false), viewer)).toBe(false);
      expect(HOME_WIDGET_GROUP[id]).toBe('books');
    }
    expect(groupServices('books', (id) => id === 'bookorbit')).toEqual(['bookorbit']);
  });

  it('statistiques de lecture : seulement avec la clé personnelle du compte (#527)', () => {
    expect(widgetAvailable('bookorbit_stats', configured(true), viewer)).toBe(false);
    expect(
      widgetAvailable('bookorbit_stats', { ...configured(false), myBookorbit: true }, viewer),
    ).toBe(true);
    expect(HOME_WIDGET_GROUP.bookorbit_stats).toBe('books');
  });
});

const book = (overrides: Partial<BookorbitBook>): BookorbitBook => ({
  id: 1,
  title: 'Book',
  authors: ['Author'],
  format: 'epub',
  kind: 'ebook',
  progress: null,
  hasCover: true,
  coverVersion: 'v1',
  addedAt: '2026-12-13T10:00:00.000Z',
  readAt: null,
  ...overrides,
});

const BOOKS = [
  book({ id: 5, title: 'Pride and Prejudice', authors: ['Jane Austen'], progress: 42.5 }),
  book({
    id: 2,
    title: 'Happy Prince and Other Tales',
    authors: [],
    format: 'm4b',
    kind: 'audiobook',
    hasCover: false,
    progress: 31.2,
  }),
];

function mountCard(component: Component) {
  const pinia = createPinia();
  useSessionStore(pinia).hydrate(
    bootstrapOf({
      user: ADMIN,
      services: {
        states: { bookorbit: { configured: true, disabled: false } },
        instances: { radarr: [], sonarr: [] },
        sidebar: {},
      },
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // Routeur réduit aux pages BookOrbit vers lesquelles mènent les vignettes.
  const blank = defineComponent({ render: () => null });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: blank },
      { path: '/livres/bookorbit', name: 'bookorbit', component: blank },
      { path: '/livres/bookorbit/lecture', name: 'bookorbit-reading', component: blank },
      { path: '/livres/bookorbit/:id', name: 'bookorbit-book', component: blank },
    ],
  });
  lastRouter = router;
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

let lastRouter: ReturnType<typeof createRouter> | undefined;

describe('cartes BookOrbit', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('Lecture en cours : couverture proxifiée, icône sans couverture, progression, ouvre la fiche du livre', async () => {
    fakeFetch({ 'GET /api/bookorbit/reading': () => ({ body: { books: BOOKS } }) });
    const wrapper = mountCard(BookorbitReadingCard);
    await settle();
    const items = wrapper.findAll('[data-test="bookorbit-reading-item"]');
    expect(items).toHaveLength(2);
    expect(items[0]?.text()).toContain('Pride and Prejudice');
    expect(items[0]?.text()).toContain('Jane Austen');
    expect(items[1]?.text()).toContain(i18n.global.t('dashboard.bookorbit.unknown_author'));
    const images = wrapper.findAllComponents({ name: 'VImg' });
    expect(images.map((image) => image.props('src') as string)).toEqual([
      'api/bookorbit/books/5/thumbnail?t=v1',
      '',
    ]);
    // Sans couverture, l'icône du livre audio tient lieu d'image.
    expect(items[0]?.find('[data-test="poster-fallback"]').exists()).toBe(false);
    expect(items[1]?.find('[data-test="poster-fallback"]').exists()).toBe(true);
    expect(items[0]?.find('[data-test="poster-progress"]').exists()).toBe(true);
    // La vignette ouvre la fiche du livre BookOrbit.
    await items[0]?.trigger('click');
    await flushPromises();
    expect(lastRouter?.currentRoute.value.name).toBe('bookorbit-book');
    expect(lastRouter?.currentRoute.value.params.id).toBe('5');
    wrapper.unmount();
  });

  it('Livres récents ; masqué quand BookOrbit n’a aucun livre', async () => {
    fakeFetch({ 'GET /api/bookorbit/recent': () => ({ body: { books: BOOKS } }) });
    const wrapper = mountCard(BookorbitRecentCard);
    await settle();
    expect(wrapper.find('[data-test="card-bookorbit-recent"]').text()).toContain(
      i18n.global.t('dashboard.bookorbit.recent_title'),
    );
    expect(wrapper.findAll('[data-test="bookorbit-recent-item"]')).toHaveLength(2);
    wrapper.unmount();

    fakeFetch({ 'GET /api/bookorbit/recent': () => ({ body: { books: [] } }) });
    const empty = mountCard(BookorbitRecentCard);
    await settle();
    expect(empty.find('[data-test="card-bookorbit-recent"]').exists()).toBe(false);
    empty.unmount();
  });

  it('Indicateurs : tuile « Livres », ebooks et livres audio', async () => {
    fakeFetch({
      'GET /api/bookorbit/stats': () => ({
        body: { libraries: 2, books: 5, ebooks: 3, audiobooks: 2, sizeBytes: 12000 },
      }),
    });
    const wrapper = mountCard(HomeStats);
    await flushPromises();
    await settle();
    const text = wrapper.text();
    expect(text).toContain(i18n.global.t('dashboard.home.books'));
    expect(text).toContain(
      i18n.global.t('dashboard.home.books_detail', { ebooks: 3, audiobooks: 2 }),
    );
    wrapper.unmount();
  });
});
