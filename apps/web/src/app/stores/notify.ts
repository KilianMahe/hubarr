// SPDX-License-Identifier: AGPL-3.0-or-later
// Notifications : un message lié à une action de l'utilisateur (succès comme
// échec) n'est qu'un toast bref (`AppToaster`) ; seuls les événements de fond
// (`toast: false` : téléchargement terminé ou en erreur…) vont dans le centre de
// notifications (`NotificationCenter`, cloche de la barre du haut). Exceptions :
// `history: true` force l'entrée au centre, et un message dont le toast n'est
// pas affiché (toasts désactivés dans les préférences) y va aussi, pour ne pas
// être perdu. Les messages sont des clés i18n, jamais du texte en dur.
// L'historique vit dans le navigateur (`localStorage`, par utilisateur, les
// 50 derniers), synchronisé entre onglets par l'événement `storage`.
//
// Toasts enrichis (lot 10, comportements repris de Sonner) : seconde ligne
// (`description`), action intégrée (« Voir », « Réessayer » ; « Annuler »
// seulement quand le service sait défaire l'action, comme une alerte TrueNAS
// ignorée, #409), et toast lié à une promesse (`promise`) qui passe d'un état
// « en cours » à son état final ; seul l'état final peut aller dans l'historique.

import type { MessageValues } from '@hubarr/shared';
import { defineStore } from 'pinia';
import { useSessionStore } from './session';
import { computed, ref, watch } from 'vue';

export type NotifyKind = 'success' | 'error' | 'info';
/** Type d'un toast : `loading` pour une promesse en cours (sans délai d'expiration). */
export type ToastKind = NotifyKind | 'loading';

/** Message traduisible : clé i18n et ses valeurs. */
export interface ToastMessage {
  key: string;
  values?: MessageValues;
}

/** Action intégrée au toast ; la déclencher ferme le toast. */
export interface ToastAction {
  /** Clé i18n du libellé (« Voir », « Réessayer »). */
  key: string;
  handler: () => void;
}

export interface Notification {
  id: number;
  key: string;
  values?: MessageValues;
  kind: ToastKind;
  description?: ToastMessage;
  action?: ToastAction;
  /** Incrémentée à chaque changement d'état (promesse réglée) : relance le délai. */
  revision: number;
}

/** Entrée de l'historique du centre de notifications. */
export interface NotificationEntry {
  id: string;
  key: string;
  values?: MessageValues;
  kind: NotifyKind;
  /** Seconde ligne (service en cause d'une erreur…). */
  description?: ToastMessage;
  /** Horodatage (ms). */
  at: number;
  read: boolean;
}

export interface NotifyOptions {
  /** `false` : centre seulement, sans toast (événements de fond). */
  toast?: boolean;
  /**
   * Entrée au centre : par défaut seulement sans toast (événement de fond, ou
   * toast non affiché) ; `true` la force, `false` l'interdit.
   */
  history?: boolean;
  /** Seconde ligne du toast, reprise dans l'historique. */
  description?: ToastMessage;
  /** Action du toast (jamais dans l'historique : elle n'a de sens qu'à l'instant). */
  action?: ToastAction;
}

/** Issue d'une promesse : message final et options du toast. */
export type ToastOutcome = ToastMessage & Pick<NotifyOptions, 'description' | 'action' | 'history'>;
type OutcomeOf<T> = string | ToastOutcome | ((value: T) => string | ToastOutcome);

export interface PromiseMessages<T> {
  /** Message pendant l'attente (« Recherche lancée… »). */
  loading: string | ToastMessage;
  success: OutcomeOf<T>;
  error: OutcomeOf<unknown>;
}

function resolveOutcome<T>(outcome: OutcomeOf<T>, value: T): ToastOutcome {
  const resolved = typeof outcome === 'function' ? outcome(value) : outcome;
  return typeof resolved === 'string' ? { key: resolved } : resolved;
}

export const HISTORY_LIMIT = 50;
export const historyStorageKey = (userId: number) => `hubarr.notifications.${userId}`;

const KINDS = new Set<string>(['success', 'error', 'info']);

function isMessage(value: unknown): value is ToastMessage {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).key === 'string'
  );
}

function isEntry(value: unknown): value is NotificationEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.key === 'string' &&
    typeof entry.kind === 'string' &&
    KINDS.has(entry.kind) &&
    typeof entry.at === 'number' &&
    typeof entry.read === 'boolean' &&
    (entry.description === undefined || isMessage(entry.description))
  );
}

/** Historique stocké, filtré des entrées invalides (stockage altéré ou ancien format). */
export function readHistory(raw: string | null): NotificationEntry[] {
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isEntry).slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

function toastOf(
  id: number,
  kind: ToastKind,
  message: ToastMessage,
  options?: NotifyOptions,
  revision = 0,
): Notification {
  return {
    id,
    key: message.key,
    kind,
    revision,
    ...(message.values ? { values: message.values } : {}),
    ...(options?.description ? { description: options.description } : {}),
    ...(options?.action ? { action: options.action } : {}),
  };
}

export const useNotifyStore = defineStore('notify', () => {
  const queue = ref<Notification[]>([]);
  const history = ref<NotificationEntry[]>([]);
  let next = 1;

  const session = useSessionStore();
  const storageKey = computed(() => (session.user ? historyStorageKey(session.user.id) : null));

  function load(): void {
    history.value = storageKey.value ? readHistory(localStorage.getItem(storageKey.value)) : [];
  }
  function save(): void {
    if (storageKey.value) localStorage.setItem(storageKey.value, JSON.stringify(history.value));
  }
  // Changement d'utilisateur (connexion, déconnexion) : son propre historique.
  watch(storageKey, load, { immediate: true });
  // Autre onglet : même historique.
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key !== null && event.key === storageKey.value) load();
    });
  }

  /** `toasted` : le message s'affiche en toast (sinon il irait se perdre). */
  function log(
    kind: NotifyKind,
    message: ToastMessage,
    options: NotifyOptions | undefined,
    toasted: boolean,
  ): void {
    const logged = options?.history ?? !toasted;
    if (!logged || !storageKey.value) return;
    const entry: NotificationEntry = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      key: message.key,
      kind,
      at: Date.now(),
      read: false,
      ...(message.values ? { values: message.values } : {}),
      ...(options?.description ? { description: options.description } : {}),
    };
    history.value = [entry, ...history.value].slice(0, HISTORY_LIMIT);
    save();
  }

  /** Toasts désactivés (`display_toasts = 0`) : seules les erreurs restent affichées. */
  const shown = (kind: ToastKind) => kind === 'error' || session.preferences.display_toasts !== '0';

  function push(kind: NotifyKind, key: string, values?: MessageValues, options?: NotifyOptions) {
    const message = values ? { key, values } : { key };
    const toasted = options?.toast !== false && shown(kind);
    log(kind, message, options, toasted);
    if (!toasted) return;
    queue.value.push(toastOf(next++, kind, message, options));
  }

  /**
   * Toast lié à une promesse : « en cours » (sans expiration) puis succès ou
   * erreur, au même emplacement. Toast fermé entre-temps : l'erreur réapparaît,
   * le succès reste discret. Renvoie la promesse d'origine.
   */
  function promise<T>(task: Promise<T>, messages: PromiseMessages<T>): Promise<T> {
    const id = next++;
    const loading =
      typeof messages.loading === 'string' ? { key: messages.loading } : messages.loading;
    if (shown('loading')) queue.value.push(toastOf(id, 'loading', loading));
    const settle = (kind: NotifyKind, outcome: ToastOutcome) => {
      log(kind, outcome, outcome, shown(kind));
      const index = queue.value.findIndex((item) => item.id === id);
      const current = queue.value[index];
      if (current === undefined) {
        if (kind === 'error') queue.value.push(toastOf(next++, kind, outcome, outcome));
      } else if (shown(kind)) {
        queue.value.splice(index, 1, toastOf(id, kind, outcome, outcome, current.revision + 1));
      } else {
        queue.value.splice(index, 1);
      }
    };
    task.then(
      (value) => {
        settle('success', resolveOutcome(messages.success, value));
      },
      (error: unknown) => {
        settle('error', resolveOutcome(messages.error, error));
      },
    );
    return task;
  }

  function updateHistory(entries: NotificationEntry[]): void {
    history.value = entries;
    save();
  }

  return {
    queue,
    history,
    unread: computed(() => history.value.filter((entry) => !entry.read).length),
    success: (key: string, values?: MessageValues, options?: NotifyOptions) => {
      push('success', key, values, options);
    },
    error: (key: string, values?: MessageValues, options?: NotifyOptions) => {
      push('error', key, values, options);
    },
    info: (key: string, values?: MessageValues, options?: NotifyOptions) => {
      push('info', key, values, options);
    },
    promise,
    dismiss(id: number): void {
      queue.value = queue.value.filter((item) => item.id !== id);
    },
    /** Déclenche l'action d'un toast, puis le ferme. */
    act(id: number): void {
      const toast = queue.value.find((item) => item.id === id);
      queue.value = queue.value.filter((item) => item.id !== id);
      toast?.action?.handler();
    },
    markAllRead(): void {
      if (history.value.some((entry) => !entry.read))
        updateHistory(history.value.map((entry) => ({ ...entry, read: true })));
    },
    remove(id: string): void {
      updateHistory(history.value.filter((entry) => entry.id !== id));
    },
    clear(): void {
      updateHistory([]);
    },
  };
});
