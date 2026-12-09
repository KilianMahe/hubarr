// SPDX-License-Identifier: AGPL-3.0-or-later
// Focus initial des écrans d'accès (#311) : posé au montage sur le premier
// champ, jamais repris à un champ que l'utilisateur a déjà choisi (l'ancien
// `autofocus` de Vuetify le reprenait 50 ms plus tard, et la saisie du mot de
// passe s'ajoutait à l'e-mail).
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, useTemplateRef } from 'vue';
import { focusIsFree, useInitialFocus, type Focusable } from '../src/app/initial-focus';
import { bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

afterEach(() => {
  document.body.replaceChildren();
});

/** Composant d'essai : un champ qui demande le focus initial. */
const Screen = defineComponent({
  setup() {
    useInitialFocus(useTemplateRef<Focusable>('field'));
    return () => h('input', { ref: 'field', 'data-test': 'field' });
  },
});

describe('focus initial', () => {
  it('libre quand rien n’a le focus', () => {
    expect(focusIsFree()).toBe(true);
    const input = document.body.appendChild(document.createElement('input'));
    input.focus();
    expect(focusIsFree()).toBe(false);
  });

  it('posé au montage si le focus est libre, laissé en place sinon', () => {
    const free = mount(Screen, { attachTo: document.body });
    expect(document.activeElement).toBe(free.get('[data-test="field"]').element);
    free.unmount();

    const chosen = document.body.appendChild(document.createElement('input'));
    chosen.focus();
    const busy = mount(Screen, { attachTo: document.body });
    expect(document.activeElement).toBe(chosen);
    busy.unmount();
  });

  it('connexion : e-mail focalisé, puis le mot de passe garde le focus', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/login', bootstrapOf({ user: null }));
    await settle();
    const email = wrapper.get('[data-test="login-email"] input').element as HTMLInputElement;
    const password = wrapper.get('[data-test="login-password"] input').element as HTMLInputElement;
    expect(document.activeElement).toBe(email);
    password.focus();
    // Au-delà du délai de l'ancien `autofocus` (observateur puis 50 ms).
    await new Promise((resolve) => setTimeout(resolve, 120));
    await settle();
    expect(document.activeElement).toBe(password);
    wrapper.unmount();
  });
});
