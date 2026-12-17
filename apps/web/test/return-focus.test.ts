// SPDX-License-Identifier: AGPL-3.0-or-later
// Retour du focus à la fermeture d'une fenêtre ouverte par `v-model` (#560) :
// rendu au bouton d'ouverture quand le focus est perdu ou resté dans la
// fenêtre, laissé en place s'il a été posé ailleurs.
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { useReturnFocus } from '../src/app/return-focus';

const open = ref(false);
const Host = defineComponent({
  setup() {
    useReturnFocus(open);
    return () =>
      h('div', [
        h('button', { 'data-test': 'opener', onClick: () => (open.value = true) }),
        h('input', { 'data-test': 'elsewhere' }),
        open.value
          ? h('div', { class: 'v-overlay__content' }, [h('button', { 'data-test': 'inside' })])
          : null,
      ]);
  },
});

const mounted: VueWrapper[] = [];
function setup() {
  open.value = false;
  const wrapper = mount(Host, { attachTo: document.body });
  mounted.push(wrapper);
  const el = (name: string) => wrapper.get<HTMLElement>(`[data-test="${name}"]`).element;
  return { wrapper, el };
}

/** Ouvre depuis le bouton d'ouverture, focus posé dans la fenêtre. */
async function openFromOpener(el: (name: string) => HTMLElement) {
  el('opener').focus();
  el('opener').click();
  await nextTick();
  el('inside').focus();
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('useReturnFocus', () => {
  it('focus resté dans la fenêtre : rendu au bouton d’ouverture', async () => {
    const { el } = setup();
    await openFromOpener(el);
    const inside = el('inside');
    open.value = false;
    // L'élément focalisé est encore dans le document pendant la sortie.
    expect(document.activeElement).toBe(inside);
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(el('opener'));
  });

  it('focus perdu (bouton en chargement) : rendu au bouton d’ouverture', async () => {
    const { el } = setup();
    await openFromOpener(el);
    el('inside').blur();
    expect(document.activeElement).toBe(document.body);
    open.value = false;
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(el('opener'));
  });

  it('focus posé ailleurs entre-temps : laissé en place', async () => {
    const { el } = setup();
    await openFromOpener(el);
    el('elsewhere').focus();
    open.value = false;
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(el('elsewhere'));
  });

  it('bouton d’ouverture retiré du document : rien n’est forcé', async () => {
    const { el } = setup();
    await openFromOpener(el);
    const opener = el('opener');
    opener.remove();
    el('inside').blur();
    open.value = false;
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(document.body);
  });
});
