// SPDX-License-Identifier: AGPL-3.0-or-later
// Actions de Découvrir (Vikunja #302) : enregistrer, masquer ou demander un
// livre, avec la clé personnelle du compte. Relire une liste ferait
// interroger les sites par BookOrbit : ce que le lecteur vient de changer est
// donc gardé à part (`DiscoverMarks`) et appliqué aux suggestions déjà lues,
// partout où elles s'affichent. BookOrbit l'applique lui-même aux suivantes.
// Fonctions pures testées hors composant.

import {
  arrOkSchema,
  bookorbitDiscoverHiddenSchema,
  bookorbitDiscoverRequestStatesSchema,
  bookorbitDiscoverRequestedSchema,
  type BookMediaType,
  type BookorbitDiscoverMute,
  type BookorbitDiscoverRequestState,
  type BookorbitDiscoverRequested,
  type BookorbitDiscoverWork,
  type BookorbitHideReason,
  type BookorbitSuggestion,
} from '@hubarr/shared';
import { useInfiniteQuery, useQueries, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { bookorbitRequestsEnabled } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import { BOOKORBIT_REQUESTS_KEY } from './bookorbit-requests';
import { BOOKORBIT_DISCOVER_KEY, discoverListKey, useDiscoverStatus } from './discover';

const PATH = '/api/livres/bookorbit/decouvrir';
const MARKS_KEY = [...BOOKORBIT_DISCOVER_KEY, 'marks'] as const;
const HIDDEN_KEY = [...BOOKORBIT_DISCOVER_KEY, 'hidden'] as const;
const REQUESTS_KEY = [...BOOKORBIT_DISCOVER_KEY, 'requests'] as const;
/** Livres par lecture des demandes déjà faites. */
const LOOKUP_SIZE = 50;

/** Changements du lecteur depuis la lecture des listes. */
export interface DiscoverMarks {
  hidden: readonly string[];
  /** Auteurs et séries masqués (`muteId`). */
  muted: readonly string[];
  saved: Readonly<Record<string, boolean>>;
}
export const NO_MARKS: DiscoverMarks = { hidden: [], muted: [], saved: {} };

/** Un même nom s'écrit de plusieurs façons d'un site à l'autre. */
export function muteId({ kind, name }: BookorbitDiscoverMute): string {
  const key = name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return `${kind}:${key}`;
}

/** Suggestions à afficher : sans celles masquées, et avec leur état enregistré. */
export function applyMarks(
  suggestions: readonly BookorbitSuggestion[],
  { hidden, muted, saved }: DiscoverMarks,
): BookorbitSuggestion[] {
  const isMuted = (item: BookorbitSuggestion) =>
    item.authors.some((name) => muted.includes(muteId({ kind: 'author', name }))) ||
    (item.seriesName !== null && muted.includes(muteId({ kind: 'series', name: item.seriesName })));
  return suggestions
    .filter((item) => !hidden.includes(item.key) && !isMuted(item))
    .map((item) => ({ ...item, saved: saved[item.key] ?? item.saved }));
}

/** Livre envoyé avec une action : BookOrbit le garde pour ses listes. */
export function workOf(suggestion: BookorbitSuggestion): BookorbitDiscoverWork {
  const { key, title, authors, cover, square, links, seriesName, seriesIndex } = suggestion;
  return {
    key,
    title,
    authors,
    cover,
    square,
    links: links.map(({ source, id }) => ({ source, id })),
    seriesName,
    seriesIndex,
  };
}

const without = <T>(list: readonly T[], value: T) => list.filter((item) => item !== value);

export function useDiscoverMarks() {
  return useQuery({
    queryKey: MARKS_KEY,
    queryFn: () => NO_MARKS,
    initialData: NO_MARKS,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** Droits du compte : écriture sur BookOrbit dans Hubarr, et droits de sa clé. */
export function useDiscoverRights() {
  const session = useSessionStore();
  const status = useDiscoverStatus();
  const writer = computed(() => session.can('bookorbit', null, 'write'));
  const ready = computed(() => status.data.value?.state === 'ready');
  const canMark = computed(() => writer.value && status.data.value?.canMark === true);
  const canRequest = computed(() => writer.value && status.data.value?.canRequest === true);
  return {
    canMark,
    canRequest,
    /** Clé en lecture seule : rien n'est possible, à expliquer. */
    readOnlyKey: computed(() => writer.value && ready.value && !canMark.value),
    /** Clé sans la permission de demander des livres, à expliquer. */
    missingRequest: computed(
      () => canMark.value && !canRequest.value && bookorbitRequestsEnabled(session.services),
    ),
  };
}

export function useDiscoverActions() {
  const { t } = useI18n();
  const notify = useNotifyStore();
  const client = useQueryClient();

  const mark = (change: (marks: DiscoverMarks) => Partial<DiscoverMarks>) => {
    client.setQueryData<DiscoverMarks>(MARKS_KEY, (marks = NO_MARKS) => ({
      ...marks,
      ...change(marks),
    }));
  };
  const setSaved = (key: string, saved: boolean) => {
    mark((marks) => ({ saved: { ...marks.saved, [key]: saved } }));
    void client.invalidateQueries({ queryKey: discoverListKey('saved') });
  };
  const post = (path: string, body: object) => api.post(`${PATH}/${path}`, body, arrOkSchema);

  /** Envoie un changement ; un échec est annoncé et rend `false`. */
  async function sent(call: Promise<unknown>): Promise<boolean> {
    try {
      await call;
      return true;
    } catch (error) {
      notify.error('books.bookorbit.discover.error.action_failed', undefined, {
        description: {
          key: 'books.bookorbit.discover.error.detail',
          values: { reason: apiErrorText(error, t, 'error.generic.message') },
        },
      });
      return false;
    }
  }
  /** Rétabli d'une liste lue avant : ces suggestions n'y sont plus, on la relit. */
  const reread = () =>
    Promise.all(
      (['for-you', 'releases'] as const).map((list) =>
        client.resetQueries({ queryKey: discoverListKey(list) }),
      ),
    );
  const marks = () => client.getQueryData<DiscoverMarks>(MARKS_KEY) ?? NO_MARKS;
  const undo = (handler: () => Promise<unknown>) => ({
    action: { key: 'books.bookorbit.discover.action.undo', handler: () => void handler() },
  });

  async function save(suggestion: BookorbitSuggestion, saved: boolean): Promise<boolean> {
    if (!(await sent(post('enregistrer', { saved, work: workOf(suggestion) })))) return false;
    setSaved(suggestion.key, saved);
    notify.success(`books.bookorbit.discover.toast.${saved ? 'saved' : 'unsaved'}`, {
      title: suggestion.title,
    });
    return true;
  }

  async function restore(suggestion: BookorbitSuggestion): Promise<boolean> {
    if (!(await sent(post('masquer', { hidden: false, work: workOf(suggestion) })))) return false;
    void client.invalidateQueries({ queryKey: HIDDEN_KEY });
    if (marks().hidden.includes(suggestion.key))
      mark(({ hidden }) => ({ hidden: without(hidden, suggestion.key) }));
    else void reread();
    return true;
  }

  async function hide(
    suggestion: BookorbitSuggestion,
    reason: BookorbitHideReason,
  ): Promise<boolean> {
    if (!(await sent(post('masquer', { hidden: true, reason, work: workOf(suggestion) }))))
      return false;
    mark(({ hidden }) => ({ hidden: [...hidden, suggestion.key] }));
    // BookOrbit retire des livres enregistrés celui qu'on masque.
    setSaved(suggestion.key, false);
    void client.invalidateQueries({ queryKey: HIDDEN_KEY });
    notify.success(
      `books.bookorbit.discover.toast.${reason}`,
      { title: suggestion.title },
      undo(() => restore(suggestion)),
    );
    return true;
  }

  async function unmute(mute: BookorbitDiscoverMute): Promise<boolean> {
    if (!(await sent(post('ignorer', { ...mute, muted: false })))) return false;
    void client.invalidateQueries({ queryKey: HIDDEN_KEY });
    const id = muteId(mute);
    if (marks().muted.includes(id)) mark(({ muted }) => ({ muted: without(muted, id) }));
    else void reread();
    return true;
  }

  async function mute(target: BookorbitDiscoverMute): Promise<boolean> {
    if (!(await sent(post('ignorer', { ...target, muted: true })))) return false;
    mark(({ muted }) => ({ muted: [...muted, muteId(target)] }));
    void client.invalidateQueries({ queryKey: HIDDEN_KEY });
    notify.success(
      `books.bookorbit.discover.toast.muted_${target.kind}`,
      { name: target.name },
      undo(() => unmute(target)),
    );
    return true;
  }

  /** Demande un livre ; l'erreur revient à la fenêtre, qui l'affiche. */
  async function request(
    suggestion: BookorbitSuggestion,
    kind: BookMediaType,
  ): Promise<BookorbitDiscoverRequested> {
    const result = await api.post(
      `${PATH}/demander`,
      { work: workOf(suggestion), kind },
      bookorbitDiscoverRequestedSchema,
    );
    void client.invalidateQueries({ queryKey: REQUESTS_KEY });
    void client.invalidateQueries({ queryKey: BOOKORBIT_REQUESTS_KEY });
    notify.success(`books.bookorbit.discover.toast.${result.joined ? 'joined' : 'requested'}`, {
      title: suggestion.title,
    });
    return result;
  }

  return { save, hide, restore, mute, unmute, request };
}

/** Livres masqués, puis auteurs et séries, lus à l'ouverture de la fenêtre. */
export function useDiscoverHidden(enabled: MaybeRefOrGetter<boolean>) {
  return useInfiniteQuery({
    queryKey: HIDDEN_KEY,
    queryFn: ({ pageParam, signal }) =>
      api.get(`${PATH}/masques?offset=${String(pageParam)}`, bookorbitDiscoverHiddenSchema, signal),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset,
    enabled: () => toValue(enabled),
    staleTime: 0,
    retry: false,
  });
}

/**
 * Demandes déjà faites des suggestions lues, par clé. Simple repère : un échec
 * laisse la liste sans badge.
 */
export function useDiscoverRequestStates(
  suggestions: MaybeRefOrGetter<readonly BookorbitSuggestion[]>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const parts = computed(() => {
    const works = toValue(enabled)
      ? toValue(suggestions)
          .filter((item) => item.links.length > 0)
          .map(workOf)
      : [];
    return Array.from({ length: Math.ceil(works.length / LOOKUP_SIZE) }, (_, index) =>
      works.slice(index * LOOKUP_SIZE, (index + 1) * LOOKUP_SIZE),
    );
  });
  const queries = useQueries({
    queries: computed(() =>
      parts.value.map((works) => ({
        queryKey: [...REQUESTS_KEY, works.map((work) => work.key)],
        queryFn: () =>
          api.post(`${PATH}/demandes/etat`, { works }, bookorbitDiscoverRequestStatesSchema),
        staleTime: 60_000,
        retry: false,
      })),
    ),
  });
  return computed<ReadonlyMap<string, BookorbitDiscoverRequestState>>(
    () =>
      new Map(
        queries.value.flatMap((query) =>
          (query.data?.states ?? []).map((state) => [state.key, state] as const),
        ),
      ),
  );
}
