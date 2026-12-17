// SPDX-License-Identifier: AGPL-3.0-or-later
// File d'attente des livres audio (#539) : onglet « File d'attente » de la
// page Audible, widget « Files d'attente » de l'accueil et puces d'état des
// tomes (progression). Relue au rythme « Téléchargements » du compte tant
// qu'un téléchargement ou un import est en cours, toutes les minutes sinon
// (le serveur ne lit alors que sa base). Un changement d'état relit les
// suivis : les puces des tomes suivent.

import {
  AUDIOBOOK_QUEUE_PROBLEMS,
  audiobookQueueRemoveResponseSchema,
  audiobookQueueResponseSchema,
  type AudiobookQueueItem,
  type AudiobookQueueRemove,
  type AudiobookQueueResponse,
  type AudiobookQueueState,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { toValue, watch, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';
import { currentRefreshInterval } from '../../app/live';
import { AUDIBLE_KEY } from './audible-api';

export const AUDIOBOOK_QUEUE_KEY = [...AUDIBLE_KEY, 'queue'] as const;
/** Relecture au rythme « Normal » pendant un téléchargement (famille `downloads`). */
export const AUDIOBOOK_QUEUE_POLL_MS = 5_000;
/** Relecture sans rien en cours : nouveaux envois de la recherche automatique. */
export const AUDIOBOOK_QUEUE_IDLE_MS = 60_000;

/** États en cours : la file se relit au rythme des téléchargements. */
const ACTIVE: ReadonlySet<AudiobookQueueState> = new Set([
  'downloading',
  'queued',
  'stalled',
  'completed',
  'importing',
]);

/** États d'un transfert encore en cours chez le client. */
const TRANSFERRING: ReadonlySet<AudiobookQueueState> = new Set([
  'downloading',
  'queued',
  'stalled',
  'paused',
]);

export function queueActive(data: AudiobookQueueResponse | undefined): boolean {
  return data?.items.some((item) => ACTIVE.has(item.state)) ?? false;
}

export function isQueueProblem(item: Pick<AudiobookQueueItem, 'state'>): boolean {
  return AUDIOBOOK_QUEUE_PROBLEMS.includes(item.state);
}

/** Empreinte des états : un changement relit les suivis (puces des tomes). */
export function queueSignature(data: AudiobookQueueResponse | undefined): string {
  return (data?.items ?? [])
    .map((item) => `${String(item.id)}:${item.state}`)
    .sort()
    .join(',');
}

/** Options de la requête de la file (onglet, puces des tomes). */
export function audiobookQueueOptions(enabled: MaybeRefOrGetter<boolean> = true) {
  return {
    queryKey: AUDIOBOOK_QUEUE_KEY,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api.get('/api/audible/file-d-attente', audiobookQueueResponseSchema, signal),
    refetchInterval: (current: { state: { data: AudiobookQueueResponse | undefined } }) =>
      queueActive(current.state.data)
        ? currentRefreshInterval('downloads', AUDIOBOOK_QUEUE_POLL_MS)
        : AUDIOBOOK_QUEUE_IDLE_MS,
    enabled: () => toValue(enabled),
    retry: false,
  };
}

/** File complète (onglet) : un changement d'état relit les suivis. */
export function useAudiobookQueue(enabled: MaybeRefOrGetter<boolean> = true) {
  const client = useQueryClient();
  const query = useQuery(audiobookQueueOptions(enabled));
  watch(
    () => queueSignature(query.data.value),
    (next, previous) => {
      // Premier relevé (empreinte vide) : rien à relire.
      if (previous !== '' && next !== previous) {
        void client.invalidateQueries({ queryKey: AUDIBLE_KEY, exact: true });
      }
    },
  );
  return query;
}

/** Retire un élément (#539) ; la file et les suivis sont relus. */
export function useAudiobookQueueRemove() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: number } & AudiobookQueueRemove) =>
      api.post(
        `/api/audible/file-d-attente/${String(input.id)}/retirer`,
        { deleteFiles: input.deleteFiles, search: input.search } satisfies AudiobookQueueRemove,
        audiobookQueueRemoveResponseSchema,
      ),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: AUDIOBOOK_QUEUE_KEY }),
        client.invalidateQueries({ queryKey: AUDIBLE_KEY, exact: true }),
      ]);
    },
  });
}

/** Couleur de l'état (libellé toujours à côté). */
export const AUDIOBOOK_QUEUE_COLORS: Record<AudiobookQueueState, string> = {
  downloading: 'service-text',
  queued: 'muted',
  paused: 'muted',
  stalled: 'warning',
  completed: 'success',
  importing: 'primary',
  import_failed: 'warning',
};

/** Clé i18n du motif d'un import en échec, `null` sans motif. */
export function queueReasonKey(item: AudiobookQueueItem): string | null {
  return item.importError === null ? null : `audiobooks.import_error.${item.importError}`;
}

/** Fiche du tome, quand le compte le suit. */
export function queueBookLocation(item: AudiobookQueueItem) {
  return item.followId === null
    ? null
    : {
        name: 'audible-book',
        params: { id: String(item.followId), asin: item.asin },
      };
}

/** Progression d'un transfert en cours (puce d'un tome), `null` sinon. */
export function transferProgress(item: AudiobookQueueItem | undefined): number | null {
  if (item === undefined || item.progress === null || !TRANSFERRING.has(item.state)) return null;
  return Math.round(item.progress);
}
