// SPDX-License-Identifier: AGPL-3.0-or-later
// « Suivre sur Audible » depuis les pages livre et auteur de Chaptarr (#461) :
// bouton masqué si le service Audible est désactivé ou fermé au compte. Sur
// la page d'un livre, l'état vient des suivis du compte (sans appel au
// catalogue) : un livre déjà suivi, seul ou par sa série, propose « Ne plus
// suivre sur Audible ».

import type { AudibleFollow, Book } from '@hubarr/shared';
import { computed, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue';
import type { ActionBarItem } from '../../app/service-chrome';
import { msHeadphones } from '../../components/symbols';
import { linkedFollows, useAudibleAvailable, useAudibleFollows } from './audible-api';

export interface AudibleChaptarrControl {
  /** Bouton affiché : service actif et lisible (et, pour un livre, état connu). */
  ready: ComputedRef<boolean>;
  /** Suivis liés au livre (vide pour un auteur). */
  linked: ComputedRef<AudibleFollow[]>;
  labelKey: ComputedRef<string>;
  /** Boîte de suivi ouverte. */
  dialog: Ref<boolean>;
  /** Confirmation de « Ne plus suivre ». */
  confirm: Ref<boolean>;
  trigger: () => void;
}

export function useAudibleChaptarr(
  kind: 'book' | 'author',
  book?: MaybeRefOrGetter<Pick<Book, 'id' | 'asin'> | null | undefined>,
): AudibleChaptarrControl {
  const available = useAudibleAvailable();
  const follows = useAudibleFollows(() => available.value && kind === 'book');
  const linked = computed(() => {
    const current = toValue(book);
    const list = follows.data.value?.follows;
    return current && list ? linkedFollows(list, current) : [];
  });
  const dialog = ref(false);
  const confirm = ref(false);
  return {
    ready: computed(
      () => available.value && (kind === 'author' || follows.data.value !== undefined),
    ),
    linked,
    labelKey: computed(() =>
      linked.value.length > 0 ? 'audible.chaptarr.unfollow' : 'audible.chaptarr.follow',
    ),
    dialog,
    confirm,
    trigger: () => {
      if (linked.value.length > 0) confirm.value = true;
      else dialog.value = true;
    },
  };
}

/** Entrée de la barre d'actions mobile ; aucune tant que le bouton est masqué. */
export function audibleChaptarrAction(
  control: AudibleChaptarrControl,
  t: (key: string) => string,
): ActionBarItem[] {
  if (!control.ready.value) return [];
  return [
    {
      icon: msHeadphones,
      label: t(control.labelKey.value),
      testId: 'audible-chaptarr',
      pressed: control.linked.value.length > 0,
      onClick: control.trigger,
    },
  ];
}
