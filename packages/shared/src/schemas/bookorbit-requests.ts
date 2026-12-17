// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats des demandes de livres de BookOrbit (#509) : file des approbateurs
// (`GET /api/v1/admin/book-requests` de BookOrbit), lue par la page Demandes
// › BookOrbit, et décisions (approuver, refuser). La clé BookOrbit
// doit porter la permission « Manage book requests » ; pour décider, elle doit
// aussi être en écriture. Aucune URL BookOrbit n'en sort : la couverture n'est
// donnée que pour un livre disponible, par la miniature proxifiée du livre.

import { z } from 'zod';
import { bookorbitBookKindSchema } from './bookorbit';

/** États d'une demande BookOrbit (3.12), dans l'ordre de son cycle de vie. */
export const BOOKORBIT_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'searching',
  'grabbed',
  'downloading',
  'importing',
  'needs_review',
  'available',
  'failed',
] as const;
export const bookorbitRequestStatusSchema = z.enum(BOOKORBIT_REQUEST_STATUSES);
export type BookorbitRequestStatus = z.infer<typeof bookorbitRequestStatusSchema>;

/**
 * Sections de la file, celles de BookOrbit : à traiter (en attente, approuvée,
 * à vérifier, échec), en cours (recherche, téléchargement, import), terminées
 * (disponibles), closes (refusées, annulées).
 */
export const BOOKORBIT_REQUEST_VIEWS = [
  'needs_action',
  'in_progress',
  'finished',
  'closed',
] as const;
export const bookorbitRequestViewSchema = z.enum(BOOKORBIT_REQUEST_VIEWS);
export type BookorbitRequestView = z.infer<typeof bookorbitRequestViewSchema>;

export const BOOKORBIT_REQUEST_KINDS = ['all', 'ebook', 'audiobook'] as const;
export type BookorbitRequestKind = (typeof BOOKORBIT_REQUEST_KINDS)[number];

/** Demandes par page (BookOrbit en accepte 100 au plus). */
export const BOOKORBIT_REQUESTS_PAGE_SIZE = 20;
/** Note d'une décision : limite de BookOrbit. */
export const BOOKORBIT_DECISION_NOTE_MAX = 2000;

/** `GET /api/demandes/bookorbit` : section, recherche, type, page. */
export const bookorbitRequestsQuerySchema = z.object({
  view: bookorbitRequestViewSchema.default('needs_action'),
  q: z.string().trim().max(200).default(''),
  kind: z.enum(BOOKORBIT_REQUEST_KINDS).default('all'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export type BookorbitRequestsQuery = z.infer<typeof bookorbitRequestsQuerySchema>;

/** Dernier téléchargement lancé par BookOrbit pour la demande. */
export const bookorbitRequestDownloadSchema = z.object({
  release: z.string(),
  /** État du téléchargement (`queued`, `downloading`, `completed`, `failed`…). */
  status: z.string(),
  progress: z.number().min(0).max(100),
  /** Client de téléchargement, `null` s'il a été supprimé de BookOrbit. */
  client: z.string().nullable(),
  error: z.string().nullable(),
});
export type BookorbitRequestDownload = z.infer<typeof bookorbitRequestDownloadSchema>;

export const bookorbitRequestSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  subtitle: z.string().nullable(),
  authors: z.array(z.string()),
  series: z.string().nullable(),
  seriesIndex: z.number().nullable(),
  year: z.number().int().nullable(),
  /** Langue demandée (code ISO), `null` si non précisée. */
  language: z.string().nullable(),
  kind: bookorbitBookKindSchema,
  status: bookorbitRequestStatusSchema,
  /** Nom affiché du demandeur. */
  requester: z.string(),
  /** Note laissée par le demandeur. */
  note: z.string().nullable(),
  /** Bibliothèque de destination, `null` si la demande n'en indique pas. */
  libraryId: z.number().int().nullable(),
  libraryName: z.string().nullable(),
  /** Auteur de la décision (approbation ou refus), et sa note. */
  decidedBy: z.string().nullable(),
  decidedAt: z.string().nullable(),
  decisionNote: z.string().nullable(),
  /** Livre BookOrbit une fois la demande satisfaite (couverture, lien vers la fiche). */
  bookId: z.number().int().nullable(),
  /** Demande faite et satisfaite par son auteur, sans approbation. */
  selfServe: z.boolean(),
  /** Raison d'un échec ou d'un retour à l'approbateur (texte de BookOrbit, en anglais). */
  reason: z.string().nullable(),
  download: bookorbitRequestDownloadSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type BookorbitRequest = z.infer<typeof bookorbitRequestSchema>;

export const bookorbitRequestCountsSchema = z.object({
  needs_action: z.number().int().nonnegative(),
  in_progress: z.number().int().nonnegative(),
  finished: z.number().int().nonnegative(),
  closed: z.number().int().nonnegative(),
});
export type BookorbitRequestCounts = z.infer<typeof bookorbitRequestCountsSchema>;

export const bookorbitRequestsPageSchema = z.object({
  items: z.array(bookorbitRequestSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
  /** Demandes de chaque section, sous la même recherche et le même type. */
  counts: bookorbitRequestCountsSchema,
  /**
   * La clé BookOrbit peut décider (clé en écriture). Le droit d'écriture du
   * compte Hubarr sur BookOrbit est vérifié à part, par la garde de service.
   */
  canDecide: z.boolean(),
});
export type BookorbitRequestsPage = z.infer<typeof bookorbitRequestsPageSchema>;

/** `POST /api/demandes/bookorbit/:id/(approuver|refuser)`. */
export const bookorbitRequestDecisionSchema = z.object({
  note: z.string().trim().max(BOOKORBIT_DECISION_NOTE_MAX).optional(),
  /** Bibliothèque de destination (approbation) : obligatoire si la demande n'en a pas. */
  library: z.number().int().positive().optional(),
});
export type BookorbitRequestDecision = z.infer<typeof bookorbitRequestDecisionSchema>;
