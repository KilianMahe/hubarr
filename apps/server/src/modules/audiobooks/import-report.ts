// SPDX-License-Identifier: AGPL-3.0-or-later
// Issue d'un import de livre audio dans BookOrbit (#541) : notification
// `audiobook_imported` ou `audiobook_import_failed` (navigateur et canaux,
// comptes qui lisent Audible), et, pour un import lancé par Hubarr lui-même,
// entrée « système » dans le journal d'activité (`audiobook.import`). Un import
// lancé à la main est déjà consigné par sa requête.
//
// Une notification par téléchargement, et par motif pour un échec (clé de
// déduplication du notifieur) : un même échec n'est pas renvoyé en boucle.

import type { AudiobookImportError } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { translator } from '../../i18n/translator';
import { readResolvedPreferences } from '../settings/preferences';
import { AUDIBLE_PAGE_PATH } from '../audible/service';

/** Qui a lancé l'import : un compte (bouton) ou Hubarr (surveillance). */
export type ImportTrigger = 'manual' | 'auto';

export type ImportOutcome =
  | { ok: true; files: number; bookId: number }
  | { ok: false; code: AudiobookImportError; service: string | null };

export interface ImportReport {
  trigger: ImportTrigger;
  /** Ligne du téléchargement (`audiobook_download.id`). */
  downloadId: number;
  asin: string;
  /** Titre du tome, à défaut le nom de la version. */
  title: string;
  outcome: ImportOutcome;
}

/** Notifie l'issue d'un import et, s'il est automatique, la consigne au journal. */
export async function reportImport(app: FastifyInstance, report: ImportReport): Promise<void> {
  const { outcome } = report;
  if (report.trigger === 'auto') {
    app.audit.recordSystem({
      action: 'audiobook.import',
      service: outcome.ok ? 'bookorbit' : outcome.service,
      targetId: report.asin,
      targetLabel: report.title,
      success: outcome.ok,
      errorCode: outcome.ok ? null : outcome.service === null ? 'VALIDATION' : 'UPSTREAM_ERROR',
      details: outcome.ok ? { files: outcome.files } : { importError: outcome.code },
    });
  }
  if (outcome.ok) {
    await app.notifications.emit('audiobook_imported', {
      key: String(report.downloadId),
      values: { title: report.title, files: outcome.files },
      path: AUDIBLE_PAGE_PATH,
    });
    return;
  }
  const t = await translator(readResolvedPreferences(app.db).display_language);
  await app.notifications.emit('audiobook_import_failed', {
    key: `${String(report.downloadId)}:${outcome.code}`,
    values: { title: report.title, reason: t(`audiobooks.import_error.${outcome.code}`) },
    path: AUDIBLE_PAGE_PATH,
  });
}
