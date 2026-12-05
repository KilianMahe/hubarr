// SPDX-License-Identifier: AGPL-3.0-or-later
// Avis de nouvelle version de Hubarr (lot 27), réservé aux admins : dernière
// release publiée sur GitHub (dépôt public), relue avec les mises à jour des
// services du monitoring (toutes les 6 h) et seulement si l'option « Vérifier
// les mises à jour sur GitHub » est active. Les préversions ne sont jamais
// proposées ; une version de développement ou une image construite en local
// (`0.0.0-dev`, `0.0.0-local+…`) n'est jamais comparée, et GitHub n'est alors
// pas contacté.

import { z } from 'zod';
import { compareVersions, parseVersion, type ReleaseSource } from '../constants/service-releases';

/** Dépôt public de Hubarr, où chaque version publiée a sa release. */
export const HUBARR_RELEASE_SOURCE: ReleaseSource = { repo: 'KilianMahe/hubarr' };

/** Liste de toutes les releases de Hubarr (lien « Toutes les versions »). */
export const HUBARR_RELEASES_URL = `https://github.com/${HUBARR_RELEASE_SOURCE.repo}/releases`;

/** `x.y.z` ou `x.y.z-préversion` (préfixe `v` toléré), sans métadonnées de build. */
const PUBLISHED_VERSION = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/** Version stable publiée (`1.5.0`, `v1.5.0`), ni préversion ni build local. */
export function isStableVersion(version: string): boolean {
  const match = PUBLISHED_VERSION.exec(version.trim());
  return match !== null && match[4] === undefined;
}

/**
 * La version installée peut être comparée aux releases : version publiée
 * (stable ou préversion), hors `0.0.0` (développement, image locale).
 */
export function isComparableVersion(version: string): boolean {
  const match = PUBLISHED_VERSION.exec(version.trim());
  if (match === null) return false;
  return !(match[1] === '0' && match[2] === '0' && match[3] === '0');
}

/**
 * La release stable `latest` est plus récente que la version installée ; à
 * numéro égal, une stable l'emporte sur une préversion installée
 * (`1.6.0` > `1.6.0-rc.1`).
 */
export function isHubarrUpdate(latest: string, current: string): boolean {
  if (!isStableVersion(latest) || !isComparableVersion(current)) return false;
  if (parseVersion(latest) === null || parseVersion(current) === null) return false;
  const diff = compareVersions(latest, current);
  if (diff !== 0) return diff > 0;
  return !isStableVersion(current);
}

/**
 * État de la vérification :
 * - `disabled` : option GitHub désactivée ;
 * - `unsupported` : version de développement ou image locale ;
 * - `pending` : pas encore vérifiée (démarrage) ou dernier essai en échec ;
 * - `up_to_date` / `available`.
 */
export const APP_UPDATE_STATUSES = [
  'disabled',
  'unsupported',
  'pending',
  'up_to_date',
  'available',
] as const;
export type AppUpdateStatus = (typeof APP_UPDATE_STATUSES)[number];

export const appReleaseSchema = z.object({
  version: z.string(),
  /** Page de la release sur GitHub. */
  url: z.string(),
  /** Notes de version en Markdown (texte brut : le navigateur les affiche sans HTML). */
  notes: z.string(),
  publishedAt: z.iso.datetime().nullable(),
});
export type AppRelease = z.infer<typeof appReleaseSchema>;

export const appUpdateResponseSchema = z.object({
  status: z.enum(APP_UPDATE_STATUSES),
  current: z.string(),
  /** Release proposée, seulement si `status` vaut `available`. */
  latest: appReleaseSchema.nullable(),
  /** Dernière vérification réussie. */
  checkedAt: z.iso.datetime().nullable(),
});
export type AppUpdateResponse = z.infer<typeof appUpdateResponseSchema>;
