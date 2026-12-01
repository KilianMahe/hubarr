// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (`/api/admin/audit`, lot 11) : filtres, liste, export CSV,
// rétention, et dernières actions du compte (`/api/profil/activite`).

import {
  auditActionKey,
  auditResponseSchema,
  auditSettingsResponseSchema,
  isServiceId,
  profileAuditResponseSchema,
  type AuditEntry,
  type AuditFilter,
} from '@hubarr/shared';
import { api } from '../../app/api/client';
import { serviceLabel } from '../../app/services';

export const AUDIT_KEY = ['admin', 'audit'] as const;
export const AUDIT_SETTINGS_KEY = ['admin', 'audit', 'settings'] as const;
export const PROFILE_AUDIT_KEY = ['profile', 'activity'] as const;

/** Périodes proposées par le filtre (heures), `null` : tout le journal. */
export const AUDIT_PERIODS = [24, 24 * 7, 24 * 30] as const;
export type AuditPeriod = (typeof AUDIT_PERIODS)[number];

/** Paramètres de requête des filtres (valeurs vides omises). */
export function auditSearchParams(filter: AuditFilter, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value === undefined) continue;
    const text = String(value).trim();
    if (text !== '') params.set(key, text);
  }
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const query = params.toString();
  return query === '' ? '' : `?${query}`;
}

export const fetchAudit = (filter: AuditFilter, before: number | undefined, signal?: AbortSignal) =>
  api.get(
    `/api/admin/audit${auditSearchParams(filter, before === undefined ? {} : { before: String(before) })}`,
    auditResponseSchema,
    signal,
  );

export const fetchAuditSettings = (signal?: AbortSignal) =>
  api.get('/api/admin/audit/settings', auditSettingsResponseSchema, signal);

export const fetchProfileAudit = (signal?: AbortSignal) =>
  api.get('/api/profil/activite', profileAuditResponseSchema, signal);

/** Lien de téléchargement (`.csv`), relatif à `<base>`. */
export function auditExportHref(filter: AuditFilter): string {
  return `api/admin/audit/export${auditSearchParams(filter)}`;
}

/** Début de la période (ISO), `undefined` pour tout le journal. */
export function periodStart(hours: AuditPeriod | null, now: number): string | undefined {
  return hours === null ? undefined : new Date(now - hours * 3_600_000).toISOString();
}

/** Clé i18n du libellé d'une action. */
export const actionLabelKey = auditActionKey;

/** Nom affiché d'un service (identifiant brut s'il est inconnu). */
export function auditServiceLabel(service: string): string {
  return isServiceId(service) ? serviceLabel(service) : service;
}

/** Auteur affiché : nom, ou « Hubarr » / « Anonyme » (clé i18n) sans compte. */
export function actorLabel(entry: AuditEntry, t: (key: string) => string): string {
  if (entry.role === 'system') return t('admin.audit.actor.system');
  if (entry.role === 'anonymous') return t('admin.audit.actor.anonymous');
  return entry.actor;
}

/** Cible lisible : libellé, sinon identifiant, sinon rien. */
export function targetText(entry: AuditEntry): string | null {
  return entry.targetLabel ?? entry.targetId;
}

/** Ligne secondaire : cible, service et instance. */
export function contextText(entry: AuditEntry): string {
  const parts: string[] = [];
  const target = targetText(entry);
  if (target !== null) parts.push(target);
  if (entry.service !== null) {
    const service = auditServiceLabel(entry.service);
    parts.push(
      entry.instance !== null && entry.instance !== service
        ? `${service} (${entry.instance})`
        : service,
    );
  } else if (entry.instance !== null) parts.push(entry.instance);
  return parts.join(' · ');
}
