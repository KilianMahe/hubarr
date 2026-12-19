// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherches d'un tome Audible (#628), comme celles de Radarr et Sonarr :
// - automatique : le serveur cherche et envoie la meilleure version acceptée ;
//   toast lié (en cours, puis version envoyée, aucune version ou erreur) ;
// - interactive : boîte des versions (`AudiobookVersionsDialog`) ouverte sur
//   le tome choisi.

import type { AudibleBook, AudiobookAutoSearchResponse } from '@hubarr/shared';
import { reactive, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { useI18n } from 'vue-i18n';
import { errorToast } from '../../app/api/error-toast';
import { serviceLabel } from '../../app/services';
import { useNotifyStore, type ToastOutcome } from '../../app/stores/notify';
import { useAudiobookAutoSearch } from './audible-api';

type NoRelease = Exclude<AudiobookAutoSearchResponse['result'], 'sent'>;

/** Recherche automatique sans envoi : issue « aucune version » du toast. */
export class NoReleaseSent extends Error {
  constructor(readonly result: NoRelease) {
    super(result);
  }
}

/** Issue du toast d'une recherche automatique terminée sans erreur. */
export function autoSearchOutcome(response: AudiobookAutoSearchResponse): ToastOutcome {
  if (response.download === null) throw new NoReleaseSent(response.result as NoRelease);
  return {
    key: 'audiobooks.download.sent',
    values: { client: serviceLabel(response.download.client) },
    description: { key: 'common.labels.text', values: { text: response.download.release } },
  };
}

/** Issue du toast d'une recherche automatique sans envoi, ou en échec. */
export function autoSearchFailure(error: unknown, t: (key: string) => string): ToastOutcome {
  if (!(error instanceof NoReleaseSent)) return errorToast(error, t, 'audiobooks.error.failed');
  return {
    key: `audiobooks.auto_search.reason.${error.result}`,
    ...(error.result === 'no_acceptable'
      ? { description: { key: 'audiobooks.auto_search.try_interactive' } }
      : {}),
  };
}

export function useBookSearches(followId: MaybeRefOrGetter<number>) {
  const { t } = useI18n();
  const notify = useNotifyStore();
  const mutation = useAudiobookAutoSearch();
  /** Tomes (ASIN) dont la recherche automatique est en cours. */
  const running = reactive(new Set<string>());

  function autoSearch(book: AudibleBook): void {
    if (running.has(book.asin)) return;
    running.add(book.asin);
    const task = mutation
      .mutateAsync({ followId: toValue(followId), asin: book.asin })
      .then(autoSearchOutcome)
      .finally(() => running.delete(book.asin));
    notify
      .promise(task, {
        loading: { key: 'audiobooks.auto_search.running', values: { title: book.title } },
        success: (outcome) => outcome,
        error: (error) => autoSearchFailure(error, t),
      })
      // Issue déjà montrée par le toast.
      .catch(() => undefined);
  }

  const interactiveBook = ref<AudibleBook | null>(null);
  const interactiveOpen = ref(false);
  function interactive(book: AudibleBook): void {
    interactiveBook.value = book;
    interactiveOpen.value = true;
  }

  return {
    autoSearch,
    searching: (asin: string) => running.has(asin),
    interactive,
    interactiveBook,
    interactiveOpen,
  };
}
