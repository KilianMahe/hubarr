// SPDX-License-Identifier: AGPL-3.0-or-later
// Retour du focus à la fermeture d'une fenêtre ouverte par `v-model`, sans
// activateur Vuetify (#560). Vuetify ne rend le focus qu'à l'activateur qu'il
// connaît : une fenêtre ouverte par `open = true` le laissait sur `<body>`
// quand elle se fermait par programme (Enregistrer : le bouton passé en
// chargement perd le focus avant la fermeture), et le lien d'évitement
// pouvait apparaître par-dessus la page. Ici, l'élément qui avait le focus à
// l'ouverture (le bouton d'ouverture) le reprend à la fermeture, seulement si
// le focus est perdu (`<body>`) ou resté dans une fenêtre : un focus posé
// ailleurs entre-temps (lien suivi, autre champ) n'est pas déplacé.

import { nextTick, watch, type Ref } from 'vue';

/** Vrai quand le focus est perdu ou resté dans une fenêtre (contenu d'overlay). */
function focusIsAdrift(doc: Document): boolean {
  const active = doc.activeElement;
  return active === null || active === doc.body || active.closest('.v-overlay__content') !== null;
}

/** Rend le focus à l'élément qui l'avait à l'ouverture de `open`, à sa fermeture. */
export function useReturnFocus(open: Readonly<Ref<boolean>>): void {
  let opener: HTMLElement | null = null;
  watch(
    open,
    async (value) => {
      if (value) {
        const active = document.activeElement;
        opener = active instanceof HTMLElement && active !== document.body ? active : null;
        return;
      }
      const target = opener;
      opener = null;
      // Après Vuetify, qui rend le focus à son activateur s'il en a un.
      await nextTick();
      if (target?.isConnected && focusIsAdrift(document)) target.focus({ preventScroll: true });
    },
    // Synchrone : l'élément actif est relevé avant que la fenêtre prenne le focus.
    { flush: 'sync', immediate: true },
  );
}
