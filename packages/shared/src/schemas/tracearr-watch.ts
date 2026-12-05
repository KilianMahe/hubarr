// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats du « Vu » via Tracearr (lot 7 ; titres vus : `watched.ts`, lot 30) :
//   GET  /api/profil/tracearr              association du compte et état de la synchronisation
//   GET  /api/admin/users/:id/tracearr     identités proposées et association d'un compte (admin)
//   POST /api/admin/users/:id/tracearr     identité Tracearr du compte (`key: null` : aucune, admin)
//   POST /api/admin/tracearr/resync        réimport complet des lectures (admin)
// Seul l'admin associe un compte à une identité, une identité à un seul
// compte (PT-BLANC-01, #241) : sinon un compte lirait l'historique d'un autre.
// Les identités Tracearr ne sont désignées que par un jeton opaque (`key`),
// jamais par leur identifiant.

import { z } from 'zod';

/** Pourquoi l'association est indisponible. */
export const TRACEARR_LINK_UNAVAILABLE = ['unconfigured', 'unsupported', 'unreachable'] as const;

export const tracearrAccountSchema = z.object({ key: z.string(), name: z.string() });
export type TracearrAccount = z.infer<typeof tracearrAccountSchema>;

export const tracearrSyncStatusSchema = z.object({
  /** Dernier passage (ISO 8601 UTC), `null` avant le premier. */
  lastRunAt: z.string().nullable(),
  /** Code d'erreur du dernier passage, `null` s'il a réussi. */
  error: z.string().nullable(),
  /** Lectures importées pour cette identité. */
  plays: z.number().int().nonnegative(),
});
export type TracearrSyncStatus = z.infer<typeof tracearrSyncStatusSchema>;

/** Association du compte connecté (profil), sans la liste des identités. */
export const tracearrLinkSchema = z.object({
  /** `null` : Tracearr joignable ; sinon la raison. */
  unavailable: z.enum(TRACEARR_LINK_UNAVAILABLE).nullable(),
  /** Identité associée (`name` à `null` si Tracearr ne la connaît plus). */
  linked: z.object({ key: z.string(), name: z.string().nullable() }).nullable(),
  sync: tracearrSyncStatusSchema.nullable(),
});
export type TracearrLink = z.infer<typeof tracearrLinkSchema>;

/** Association d'un compte vue par l'admin, avec les identités proposées. */
export const tracearrAdminLinkSchema = tracearrLinkSchema.extend({
  accounts: z.array(tracearrAccountSchema),
});
export type TracearrAdminLink = z.infer<typeof tracearrAdminLinkSchema>;

export const tracearrLinkRequestSchema = z.object({
  key: z
    .string()
    .regex(/^[A-Za-z0-9_-]{22}$/)
    .nullable(),
});
export type TracearrLinkRequest = z.infer<typeof tracearrLinkRequestSchema>;
