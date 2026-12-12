// SPDX-License-Identifier: AGPL-3.0-or-later
// Affichage optimiste des cases et interrupteurs liés à une donnée serveur.
//
// Depuis Vuetify 4.3.4, une `v-switch` ou `v-checkbox` liée par `:model-value`
// remet sa case native à l'état du modèle au `nextTick` qui suit le clic : sans
// rien de plus, elle ne bascule qu'au retour de la mutation. Ce composable
// retient la valeur demandée dès le clic (avant ce `nextTick`), l'affiche tant
// que la requête court, puis l'oublie : l'état du serveur reprend la main, mis
// à jour par la mutation en cas de succès, inchangé en cas d'erreur.

import { shallowReactive } from 'vue';

interface Pending {
  value: boolean;
  token: number;
}

export function useOptimisticToggle<K>() {
  const pending = shallowReactive(new Map<K, Pending>());
  let counter = 0;

  /** Valeur à afficher : celle demandée tant que sa requête court, sinon celle du serveur. */
  function value(key: K, current: boolean): boolean {
    return pending.get(key)?.value ?? current;
  }

  /** Vrai tant qu'une requête lancée pour cette case n'est pas revenue. */
  function isPending(key: K): boolean {
    return pending.has(key);
  }

  /**
   * Affiche `next` pour `key` et lance `request`. Son échec est déjà signalé par
   * la mutation (`onError`) : il est ici seulement absorbé. Un second clic sur
   * la même case avant le retour du premier garde la main jusqu'à son propre retour.
   */
  function run(key: K, next: boolean, request: () => Promise<unknown>): void {
    const token = ++counter;
    pending.set(key, { value: next, token });
    void request()
      .catch(() => undefined)
      .finally(() => {
        if (pending.get(key)?.token === token) pending.delete(key);
      });
  }

  return { value, isPending, run };
}
