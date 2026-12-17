// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi des imports d'un élément (#458) : bouton « Me notifier des sorties »
// des pages film, série, artiste, album et livre, et liste du Profil. Le
// serveur vérifie le droit de lecture sur l'instance.

import {
  importFollowStateSchema,
  importFollowsResponseSchema,
  type ImportFollowKind,
  type ImportFollowState,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue';
import type { ActionBarItem, ActionBarSpec } from '../../app/service-chrome';
import { api } from '../../app/api/client';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import { msNotifications, msNotificationsActive } from '../../components/symbols';

export const FOLLOWS_URL = '/api/profil/suivis';
export const FOLLOWS_KEY = ['profile', 'follows'] as const;

/** Élément de la page : `null` tant qu'il n'est pas chargé. */
export interface ImportFollowTarget {
  kind: ImportFollowKind;
  /** Instance (`null` pour Chaptarr). */
  slug: string | null;
  itemId: number;
  title: string;
}

export interface ImportFollowControl {
  /** État connu : le bouton s'affiche. */
  ready: ComputedRef<boolean>;
  following: ComputedRef<boolean>;
  loading: ComputedRef<boolean>;
  icon: ComputedRef<string>;
  labelKey: ComputedRef<string>;
  toggle: () => void;
}

export function useImportFollow(
  target: MaybeRefOrGetter<ImportFollowTarget | null>,
): ImportFollowControl {
  const notify = useNotifyStore();
  const session = useSessionStore();
  const queryClient = useQueryClient();
  const current = computed(() => toValue(target));
  const key = computed(() => [
    ...FOLLOWS_KEY,
    'state',
    current.value?.kind ?? '',
    current.value?.slug ?? '',
    current.value?.itemId ?? 0,
  ]);

  const query = useQuery({
    queryKey: key,
    enabled: computed(() => current.value !== null),
    queryFn: ({ signal }) => {
      const item = current.value;
      if (item === null) throw new Error('élément absent');
      const params = new URLSearchParams({ kind: item.kind, itemId: String(item.itemId) });
      if (item.slug !== null) params.set('slug', item.slug);
      return api.get(`${FOLLOWS_URL}/etat?${params.toString()}`, importFollowStateSchema, signal);
    },
  });

  const mutation = useMutation({
    mutationFn: (follow: boolean) => {
      const item = current.value;
      if (item === null) throw new Error('élément absent');
      const ref = { kind: item.kind, slug: item.slug, itemId: item.itemId };
      return follow
        ? api.post(`${FOLLOWS_URL}/add`, { ...ref, title: item.title }, importFollowStateSchema)
        : api.post(`${FOLLOWS_URL}/remove`, ref, importFollowStateSchema);
    },
    onSuccess: (state: ImportFollowState) => {
      queryClient.setQueryData(key.value, state);
      void queryClient.invalidateQueries({ queryKey: FOLLOWS_KEY, exact: true });
      if (!state.following) notify.success('media.import_follow.unfollowed');
      else if (state.recipients.devices + state.recipients.channels === 0) {
        // Rien ne recevrait les imports : Profil, et canaux pour un administrateur.
        notify.info(
          session.isAdmin
            ? 'media.import_follow.no_recipient_admin'
            : 'media.import_follow.no_device',
        );
      } else notify.success('media.import_follow.followed');
    },
    onError: () => {
      notify.error('media.import_follow.error');
    },
  });

  const following = computed(() => query.data.value?.following === true);
  return {
    ready: computed(() => query.data.value !== undefined),
    following,
    loading: computed(() => mutation.isPending.value),
    icon: computed(() => (following.value ? msNotificationsActive : msNotifications)),
    labelKey: computed(() =>
      following.value ? 'media.import_follow.unfollow' : 'media.import_follow.follow',
    ),
    toggle: () => {
      if (current.value !== null) mutation.mutate(!following.value);
    },
  };
}

/** Entrée du menu « Plus » de la barre d'actions mobile ; aucune tant que l'état est inconnu. */
export function importFollowAction(
  follow: ImportFollowControl,
  t: (key: string) => string,
): ActionBarItem[] {
  if (!follow.ready.value) return [];
  return [
    {
      icon: follow.icon.value,
      label: t(follow.labelKey.value),
      testId: 'import-follow',
      loading: follow.loading.value,
      pressed: follow.following.value,
      onClick: follow.toggle,
    },
  ];
}

/**
 * Barre d'actions mobile d'un compte en lecture seule : les actions
 * personnelles (cloche, « Suivre sur Audible » #461), la première en action
 * principale ; aucune barre sans action.
 */
export function readOnlyBar(items: ActionBarItem[]): ActionBarSpec | null {
  const [primary, ...rest] = items;
  return primary === undefined ? null : { primary, items: rest };
}

/** Suivis du compte (Profil › Notifications). */
export function useImportFollows() {
  return useQuery({
    queryKey: FOLLOWS_KEY,
    queryFn: ({ signal }) => api.get(FOLLOWS_URL, importFollowsResponseSchema, signal),
  });
}
