// SPDX-License-Identifier: AGPL-3.0-or-later
// Focus initial des écrans d'accès (connexion, connexion Emby/Jellyfin, compte
// administrateur). L'`autofocus` de Vuetify ne convient pas ici : il attend un
// IntersectionObserver puis 50 ms avant d'appeler `focus()`, sans regarder où
// est le focus. Un utilisateur rapide (ou un gestionnaire de mots de passe)
// déjà passé au champ mot de passe voyait le focus revenir sur l'e-mail, et la
// suite de sa saisie s'y ajouter (#311). Ici, le focus est posé au montage, une
// seule fois, et seulement si personne ne l'a encore pris.

import { onMounted, type ShallowRef } from 'vue';

/** Élément focalisable : champ Vuetify (`focus()` exposé) ou élément HTML. */
export interface Focusable {
  focus: () => void;
}

/** Vrai quand aucun élément n'a le focus (page qui vient de s'afficher). */
export function focusIsFree(doc: Document = document): boolean {
  const active = doc.activeElement;
  return active === null || active === doc.body;
}

/** Donne le focus à `field` au montage du composant, si le focus est libre. */
export function useInitialFocus(field: Readonly<ShallowRef<Focusable | null>>): void {
  onMounted(() => {
    if (focusIsFree()) field.value?.focus();
  });
}
