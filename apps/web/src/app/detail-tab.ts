// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglet d'une fiche (film, série ; plan des écarts C1) gardé dans l'URL
// (`?onglet=`) : lien partageable, retour arrière conservé. Une valeur
// inconnue ou absente donne le premier onglet ; changer d'onglet remplace
// l'entrée de l'historique.

import { computed, type ComputedRef, type WritableComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export function useDetailTab<T extends string>(
  values: ComputedRef<readonly T[]> | readonly T[],
): WritableComputedRef<T> {
  const route = useRoute();
  const router = useRouter();
  const list = computed(() => ('value' in values ? values.value : values));
  return computed({
    get: () => {
      const wanted = route.query.onglet;
      // Liste jamais vide : le premier onglet par défaut.
      return list.value.find((value) => value === wanted) ?? list.value[0] ?? ('' as T);
    },
    set: (value) => {
      const query = { ...route.query };
      if (value === list.value[0]) delete query.onglet;
      else query.onglet = value;
      void router.replace({ query });
    },
  });
}
