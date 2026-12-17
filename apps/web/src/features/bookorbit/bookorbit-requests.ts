// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Demandes › BookOrbit (#509) : file des approbateurs de
// BookOrbit par section, décisions (approuver, refuser), et fonctions pures
// (état affiché, critères de l'URL), testées hors composant.

import {
  BOOKORBIT_REQUEST_KINDS,
  BOOKORBIT_REQUEST_VIEWS,
  bookorbitRequestSchema,
  bookorbitRequestsPageSchema,
  type BookorbitRequest,
  type BookorbitRequestDecision,
  type BookorbitRequestKind,
  type BookorbitRequestStatus,
  type BookorbitRequestView,
} from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import type { LocationQuery } from 'vue-router';
import { api } from '../../app/api/client';
import type { StatusKind } from '../../components/ds/status';
import { BOOKORBIT_KEY } from './bookorbit-api';

const BASE = '/api/demandes/bookorbit';
export const BOOKORBIT_REQUESTS_KEY = [...BOOKORBIT_KEY, 'requests'] as const;

/** Critères de la liste, lus dans l'URL (valeurs par défaut omises). */
export interface RequestsCriteria {
  view: BookorbitRequestView;
  q: string;
  kind: BookorbitRequestKind;
  page: number;
}

const pick = <T extends string>(values: readonly T[], value: unknown, fallback: T): T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)
    ? (value as T)
    : fallback;

export function criteriaOf(query: LocationQuery): RequestsCriteria {
  const page = Number(query.page ?? 1);
  return {
    view: pick(BOOKORBIT_REQUEST_VIEWS, query.view, 'needs_action'),
    q: typeof query.q === 'string' ? query.q.trim() : '',
    kind: pick(BOOKORBIT_REQUEST_KINDS, query.kind, 'all'),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** Paramètres de l'API (valeurs par défaut omises). */
export function requestsParams(criteria: RequestsCriteria): URLSearchParams {
  const params = new URLSearchParams();
  if (criteria.view !== 'needs_action') params.set('view', criteria.view);
  if (criteria.q !== '') params.set('q', criteria.q);
  if (criteria.kind !== 'all') params.set('kind', criteria.kind);
  if (criteria.page > 1) params.set('page', String(criteria.page));
  return params;
}

export function useBookorbitRequests(criteria: MaybeRefOrGetter<RequestsCriteria>) {
  return useQuery({
    queryKey: computed(() => [...BOOKORBIT_REQUESTS_KEY, toValue(criteria)] as const),
    queryFn: ({ signal }) => {
      const params = requestsParams(toValue(criteria)).toString();
      return api.get(
        params === '' ? BASE : `${BASE}?${params}`,
        bookorbitRequestsPageSchema,
        signal,
      );
    },
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  });
}

export function decideRequest(
  id: number,
  action: 'approve' | 'reject',
  decision: BookorbitRequestDecision,
): Promise<BookorbitRequest> {
  const segment = action === 'approve' ? 'approuver' : 'refuser';
  return api.post(`${BASE}/${String(id)}/${segment}`, decision, bookorbitRequestSchema);
}

/** Pastille d'état (`StatusChip`, `StatusDot`, design/cinema/DESIGN.md §5). */
export const REQUEST_STATUS_KINDS: Record<BookorbitRequestStatus, StatusKind> = {
  pending: 'missing',
  approved: 'upcoming',
  rejected: 'error',
  cancelled: 'unmonitored',
  searching: 'queued',
  grabbed: 'downloading',
  downloading: 'downloading',
  importing: 'downloading',
  needs_review: 'missing',
  available: 'downloaded',
  failed: 'error',
};

/**
 * Bibliothèque proposée à l'approbation : celle de la demande, sinon la
 * seule bibliothèque visible par la clé, sinon aucune (BookOrbit applique sa
 * destination par défaut, ou refuse avec `destination_required`).
 */
export function defaultLibrary(
  request: Pick<BookorbitRequest, 'libraryId'>,
  libraries: readonly { id: number }[],
): number | null {
  if (request.libraryId !== null) return request.libraryId;
  const [only, ...others] = libraries;
  return only !== undefined && others.length === 0 ? only.id : null;
}

/** Ligne de méta : type, année, série (« Dune · 1 »), langue. */
export function requestMeta(
  request: Pick<BookorbitRequest, 'year' | 'series' | 'seriesIndex' | 'language'>,
): string[] {
  const series =
    request.series === null
      ? null
      : request.seriesIndex === null
        ? request.series
        : `${request.series} · ${String(request.seriesIndex)}`;
  return [
    request.year === null ? null : String(request.year),
    series,
    request.language === null ? null : request.language.toUpperCase(),
  ].filter((part): part is string => part !== null);
}
