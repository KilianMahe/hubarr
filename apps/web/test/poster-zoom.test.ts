// SPDX-License-Identifier: AGPL-3.0-or-later
// Affiche agrandissable des fiches film et série (`PosterZoom`, ticket #204) :
// vignette en bouton nommé, affiche en grande taille dans un dialogue, fermée
// par le bouton « Fermer » ou au clic sur l'image ; `DetailLayout` ne la rend
// agrandissable qu'avec `posterLarge`.

import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import DetailLayout from '../src/components/ds/DetailLayout.vue';
import PosterZoom from '../src/components/ds/PosterZoom.vue';

const global = {
  plugins: [i18n, createHubarrVuetify().plugin, createPinia()],
  stubs: { RouterLink: true },
};

beforeAll(async () => {
  await setLocale('en');
});
afterEach(() => {
  document.body.innerHTML = '';
});

const dialog = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-test="poster-zoom-dialog"]');

describe('PosterZoom', () => {
  it('ouvre l’affiche en grand puis la ferme', async () => {
    const wrapper = mount(PosterZoom, {
      attachTo: document.body,
      global,
      props: {
        src: 'https://image.tmdb.org/t/p/w342/a.jpg',
        large: 'https://image.tmdb.org/t/p/w780/a.jpg',
        title: 'Orbite',
      },
    });
    const trigger = wrapper.get('[data-test="poster-zoom"]');
    const isOpen = (): string | undefined => trigger.attributes('aria-expanded');
    expect(trigger.element.tagName).toBe('BUTTON');
    expect(trigger.attributes('aria-label')).toBe('Enlarge the poster of Orbite');
    expect(dialog()).toBeNull();

    await trigger.trigger('click');
    await flushPromises();
    expect(isOpen()).toBe('true');
    const image = dialog()?.querySelector('img');
    expect(image?.getAttribute('src')).toBe('https://image.tmdb.org/t/p/w780/a.jpg');
    expect(image?.getAttribute('alt')).toBe('Orbite');

    document.querySelector<HTMLElement>('[data-test="dialog-close"]')?.click();
    await flushPromises();
    expect(isOpen()).toBe('false');

    // Un clic sur l'affiche agrandie la ferme aussi.
    await trigger.trigger('click');
    await flushPromises();
    expect(isOpen()).toBe('true');
    dialog()?.click();
    await flushPromises();
    expect(isOpen()).toBe('false');
    wrapper.unmount();
  });
});

describe('DetailLayout', () => {
  it('affiche agrandissable seulement avec `posterLarge`', () => {
    const plain = mount(DetailLayout, { global, props: { title: 'Orbite', poster: 'p.jpg' } });
    expect(plain.find('[data-test="poster-zoom"]').exists()).toBe(false);
    expect(plain.get('.detail-layout__poster img').attributes('alt')).toBe('Orbite');

    const zoom = mount(DetailLayout, {
      global,
      props: { title: 'Orbite', poster: 'p.jpg', posterLarge: 'large.jpg' },
    });
    expect(zoom.find('[data-test="poster-zoom"]').exists()).toBe(true);
  });
});
