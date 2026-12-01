// SPDX-License-Identifier: AGPL-3.0-or-later
// Suggestions de nettoyage (lot 15) : dernier résultat, nouveau calcul,
// actions titre par titre (une sélection est traitée un titre après l'autre,
// chacun consigné au journal), règles ; filtres et totaux de la page.

import {
  cleanupActionResponseSchema,
  cleanupResponseSchema,
  cleanupSettingsResponseSchema,
  type CleanupAction,
  type CleanupReason,
  type CleanupResponse,
  type CleanupSettingsSave,
  type CleanupSuggestion,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { api } from '../../app/api/client';

export const CLEANUP_KEY = ['cleanup'] as const;
export const CLEANUP_SETTINGS_KEY = ['cleanup', 'settings'] as const;

export function useCleanup() {
  return useQuery({
    queryKey: CLEANUP_KEY,
    queryFn: ({ signal }) => api.get('/api/nettoyage', cleanupResponseSchema, signal),
  });
}

export function useCleanupRefresh() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/api/nettoyage/refresh', {}, cleanupResponseSchema),
    onSuccess: (data) => {
      client.setQueryData(CLEANUP_KEY, data);
    },
  });
}

export function useCleanupSettings() {
  return useQuery({
    queryKey: CLEANUP_SETTINGS_KEY,
    queryFn: ({ signal }) =>
      api.get('/api/admin/settings/cleanup', cleanupSettingsResponseSchema, signal),
  });
}

export function useCleanupSettingsSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CleanupSettingsSave) =>
      api.post('/api/admin/settings/cleanup', body, cleanupSettingsResponseSchema),
    onSuccess: (data) => {
      client.setQueryData(CLEANUP_SETTINGS_KEY, data);
    },
  });
}

export interface CleanupActionOptions {
  deleteFiles: boolean;
  deleteSeerrRequests: boolean;
}

export interface CleanupRunReport {
  done: CleanupSuggestion[];
  failed: CleanupSuggestion[];
}

/**
 * Applique l'action aux titres, un par un (le serveur journalise chacun) ;
 * `onProgress` reçoit le nombre de titres traités.
 */
export async function runCleanupAction(
  action: CleanupAction,
  items: readonly CleanupSuggestion[],
  options: CleanupActionOptions,
  onProgress: (count: number) => void = () => undefined,
): Promise<CleanupRunReport> {
  const report: CleanupRunReport = { done: [], failed: [] };
  for (const item of items) {
    try {
      await api.post(
        `/api/nettoyage/${action}`,
        { key: item.key, ...options },
        cleanupActionResponseSchema,
      );
      report.done.push(item);
    } catch {
      report.failed.push(item);
    }
    onProgress(report.done.length + report.failed.length);
  }
  return report;
}

/** Retire du résultat en cache les titres traités. */
export function withoutItems(
  data: CleanupResponse | undefined,
  keys: ReadonlySet<string>,
): CleanupResponse | undefined {
  if (data?.result == null) return data;
  return {
    ...data,
    result: { ...data.result, items: data.result.items.filter((item) => !keys.has(item.key)) },
  };
}

export type CleanupFilter = 'all' | CleanupReason;
/** Type de titre : films, ou séries (saisons comprises). */
export type CleanupKindFilter = 'all' | 'movies' | 'series';

export function filterByKind(
  items: readonly CleanupSuggestion[],
  kind: CleanupKindFilter,
): CleanupSuggestion[] {
  if (kind === 'all') return [...items];
  return items.filter((item) => (item.kind === 'movie') === (kind === 'movies'));
}

export function filterSuggestions(
  items: readonly CleanupSuggestion[],
  filter: CleanupFilter,
  kind: CleanupKindFilter = 'all',
): CleanupSuggestion[] {
  const ofKind = filterByKind(items, kind);
  return filter === 'all' ? ofKind : ofKind.filter((item) => item.reasons.includes(filter));
}

/** Titres par page de la liste. */
export const CLEANUP_PAGE_SIZE = 50;

/** Nombre de pages (au moins une). */
export const pageCount = (total: number, size = CLEANUP_PAGE_SIZE): number =>
  Math.max(1, Math.ceil(total / size));

/** Titres de la page `page` (à partir de 1). */
export function pageOf<T>(items: readonly T[], page: number, size = CLEANUP_PAGE_SIZE): T[] {
  const start = (Math.max(1, page) - 1) * size;
  return items.slice(start, start + size);
}

export const totalBytes = (items: readonly CleanupSuggestion[]): number =>
  items.reduce((total, item) => total + item.sizeBytes, 0);

/** Ce que propose la confirmation d'une suppression pour ces titres. */
export function deleteChoices(items: readonly CleanupSuggestion[]): {
  /** Au moins un film ou une série : « supprimer aussi les fichiers » a un sens. */
  filesOption: boolean;
  /** Au moins une saison : ses fichiers sont toujours supprimés. */
  seasons: boolean;
  /** Demandes Seerr à supprimer avec les films et séries. */
  requests: number;
} {
  const whole = items.filter((item) => item.kind !== 'season');
  return {
    filesOption: whole.length > 0,
    seasons: whole.length < items.length,
    requests: whole.reduce((total, item) => total + item.seerrRequestIds.length, 0),
  };
}
