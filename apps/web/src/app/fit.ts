// SPDX-License-Identifier: AGPL-3.0-or-later
// Contenu ajusté à sa case (ticket #372) : un widget de l'accueil ne défile
// jamais. `v-fit` sur un conteneur le borne à la place disponible (il rétrécit
// dans la colonne flex du corps de la carte) et masque ses enfants qui n'y
// tiennent pas en entier, ainsi que tous ceux qui suivent : ils restent dans
// la mise en page (la mesure suit les changements de taille) mais sont
// invisibles et inertes (ni focus, ni lecteur d'écran). Le premier enfant
// n'est jamais masqué : plus grand que la case, il est coupé plutôt que de
// laisser une case vide. Le reste se consulte sur l'écran du service (lien de
// la carte).
//
// - `v-fit.floor` (liste aux lignes de hauteur propre) : le conteneur ne
//   descend pas sous la hauteur de sa première ligne, ce sont alors les blocs
//   suivants de la carte qui cèdent. À éviter quand le premier enfant s'étire
//   à la hauteur du conteneur : la hauteur se figerait.
// - `v-fit="(hidden) => …"` reçoit le nombre d'enfants masqués.

import type { Directive } from 'vue';

export type FitCallback = (hidden: number) => void;

/** Attribut posé sur un enfant masqué (voir `design-system.css`). */
export const FIT_HIDDEN = 'data-fit-hidden';
/** Marge d'arrondi (px) des positions mesurées. */
const TOLERANCE = 0.5;

interface State {
  callback: FitCallback | undefined;
  floor: boolean;
  hidden: number;
  frame: number | null;
  resize: ResizeObserver;
  mutation: MutationObserver;
}

const states = new WeakMap<HTMLElement, State>();

/** Enfants affichés (les commentaires et éléments `display: none` sont ignorés). */
function items(el: HTMLElement): HTMLElement[] {
  return [...el.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.getClientRects().length > 0,
  );
}

/**
 * Masque les enfants de `el` qui dépassent le bas de sa boîte de contenu, et
 * ceux qui les suivent ; renvoie leur nombre.
 */
export function fitChildren(el: HTMLElement, floor = false): number {
  const style = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const limit =
    rect.top + el.clientTop + el.clientHeight - (Number.parseFloat(style.paddingBottom) || 0);
  let overflow = false;
  let hidden = 0;
  const list = items(el);
  const first = list[0];
  if (floor && first !== undefined) {
    // Hauteur plancher : la première ligne en entier, marges intérieures comprises.
    const bottom = first.getBoundingClientRect().bottom - rect.top - el.clientTop;
    el.style.minHeight = `${Math.ceil(bottom + (Number.parseFloat(style.paddingBottom) || 0))}px`;
  }
  list.forEach((child, index) => {
    if (!overflow && index > 0 && child.getBoundingClientRect().bottom > limit + TOLERANCE) {
      overflow = true;
    }
    child.toggleAttribute(FIT_HIDDEN, overflow);
    child.inert = overflow;
    if (overflow) hidden += 1;
  });
  return hidden;
}

function schedule(el: HTMLElement, state: State): void {
  if (state.frame !== null) return;
  state.frame = requestAnimationFrame(() => {
    state.frame = null;
    observeChildren(el, state);
    const hidden = fitChildren(el, state.floor);
    if (hidden !== state.hidden) {
      state.hidden = hidden;
      state.callback?.(hidden);
    }
  });
}

function observeChildren(el: HTMLElement, state: State): void {
  for (const child of el.children) state.resize.observe(child);
}

export const vFit: Directive<HTMLElement, FitCallback | undefined> = {
  mounted(el, binding) {
    // Styles en ligne : ils l'emportent sur ceux du composant (`v-list`…).
    el.style.minHeight = '0';
    el.style.overflow = 'hidden';
    // Sans mesure possible (rendu hors navigateur) : rien n'est masqué.
    if (typeof ResizeObserver === 'undefined') return;
    const state: State = {
      callback: binding.value,
      floor: binding.modifiers.floor === true,
      hidden: 0,
      frame: null,
      resize: new ResizeObserver(() => {
        schedule(el, state);
      }),
      mutation: new MutationObserver(() => {
        schedule(el, state);
      }),
    };
    state.resize.observe(el);
    state.mutation.observe(el, { childList: true, subtree: true, characterData: true });
    states.set(el, state);
    schedule(el, state);
  },
  updated(el, binding) {
    const state = states.get(el);
    if (state) state.callback = binding.value;
  },
  unmounted(el) {
    const state = states.get(el);
    if (!state) return;
    if (state.frame !== null) cancelAnimationFrame(state.frame);
    state.resize.disconnect();
    state.mutation.disconnect();
    states.delete(el);
  },
};
