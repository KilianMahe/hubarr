// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (lot 11) : écriture, lecture filtrée et paginée, export
// CSV et purge selon la rétention. Les entrées viennent du hook des mutations
// (`plugins/audit.ts`) ou des actions automatiques de Hubarr (`recordSystem`).

import {
  AUDIT_ACTIONS,
  AUDIT_EXPORT_MAX,
  DEFAULT_AUDIT_RETENTION_DAYS,
  auditSettingsSchema,
  type AuditAction,
  type AuditActorRole,
  type AuditEntry,
  type AuditFilter,
  type AuditSettings,
} from '@hubarr/shared';
import {
  and,
  desc,
  eq,
  gte,
  isNotNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from 'drizzle-orm';
import type { Db } from '../../db/client';
import { auditLog } from '../../db/schema';
import { SETTING_KEYS, getSetting, setSetting } from '../settings/settings';

const DAY_MS = 24 * 60 * 60_000;
const PURGE_INTERVAL_MS = DAY_MS;
/** Longueur maximale d'une valeur texte consignée. */
const MAX_TEXT = 200;

export interface AuditRecord {
  userId: number | null;
  actor: string;
  role: AuditActorRole;
  action: AuditAction;
  service?: string | null;
  instance?: string | null;
  targetId?: string | null;
  targetLabel?: string | null;
  success: boolean;
  errorCode?: string | null;
  route?: string | null;
  ip?: string | null;
  details?: Record<string, unknown> | null;
}

type Row = typeof auditLog.$inferSelect;

const KNOWN_ACTIONS = new Set<string>(AUDIT_ACTIONS);

/** Tronque un texte consigné. */
export function clip(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT - 1)}…` : value;
}

function toEntry(row: Row): AuditEntry {
  return {
    id: row.id,
    at: row.at.toISOString(),
    userId: row.userId,
    actor: row.actor,
    role: row.role,
    action: KNOWN_ACTIONS.has(row.action) ? (row.action as AuditAction) : 'other',
    service: row.service,
    instance: row.instance,
    targetId: row.targetId,
    targetLabel: row.targetLabel,
    result: row.success ? 'success' : 'failure',
    errorCode: row.errorCode,
    route: row.route,
    ip: row.ip,
    details: row.details ?? null,
  };
}

/** `%` et `_` pris littéralement dans un motif `LIKE … ESCAPE '\'`. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

function whereOf(filter: AuditFilter): SQL | undefined {
  const conditions: (SQL | undefined)[] = [];
  if (filter.userId !== undefined) conditions.push(eq(auditLog.userId, filter.userId));
  if (filter.role !== undefined) conditions.push(eq(auditLog.role, filter.role));
  if (filter.action !== undefined) conditions.push(eq(auditLog.action, filter.action));
  if (filter.service !== undefined && filter.service !== '')
    conditions.push(eq(auditLog.service, filter.service));
  if (filter.result !== undefined)
    conditions.push(eq(auditLog.success, filter.result === 'success'));
  if (filter.from !== undefined) conditions.push(gte(auditLog.at, new Date(filter.from)));
  if (filter.to !== undefined) conditions.push(lte(auditLog.at, new Date(filter.to)));
  if (filter.q !== undefined && filter.q !== '') {
    const pattern = likePattern(filter.q);
    const match = (column: SQLWrapper) => sql`${column} LIKE ${pattern} ESCAPE '\\'`;
    conditions.push(
      or(
        match(auditLog.actor),
        match(auditLog.targetLabel),
        match(auditLog.targetId),
        match(auditLog.instance),
        match(auditLog.ip),
      ),
    );
  }
  return conditions.length === 0 ? undefined : and(...conditions);
}

/** Cellule CSV (RFC 4180), neutralisée contre l'injection de formules des tableurs. */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'string' ? value : JSON.stringify(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const CSV_COLUMNS = [
  'at',
  'actor',
  'role',
  'action',
  'result',
  'errorCode',
  'service',
  'instance',
  'targetId',
  'targetLabel',
  'ip',
  'route',
  'details',
] as const satisfies readonly (keyof AuditEntry)[];

export class AuditLog {
  readonly #db: Db;
  readonly #now: () => number;
  readonly #onError: (error: unknown) => void;

  constructor(options: { db: Db; now?: () => number; onError?: (error: unknown) => void }) {
    this.#db = options.db;
    this.#now = options.now ?? Date.now;
    this.#onError = options.onError ?? (() => undefined);
  }

  /** Ajoute une entrée ; une erreur d'écriture est journalisée, jamais propagée. */
  record(entry: AuditRecord): void {
    try {
      this.#db
        .insert(auditLog)
        .values({
          at: new Date(this.#now()),
          userId: entry.userId,
          actor: clip(entry.actor) ?? '',
          role: entry.role,
          action: entry.action,
          service: entry.service ?? null,
          instance: clip(entry.instance),
          targetId: clip(entry.targetId),
          targetLabel: clip(entry.targetLabel),
          success: entry.success,
          errorCode: entry.errorCode ?? null,
          route: clip(entry.route),
          ip: entry.ip ?? null,
          details:
            entry.details === null ||
            entry.details === undefined ||
            Object.keys(entry.details).length === 0
              ? null
              : entry.details,
        })
        .run();
    } catch (error) {
      this.#onError(error);
    }
  }

  /** Action automatique de Hubarr (compte « système »). */
  recordSystem(entry: Omit<AuditRecord, 'userId' | 'actor' | 'role'>): void {
    this.record({ ...entry, userId: null, actor: 'Hubarr', role: 'system' });
  }

  page(
    filter: AuditFilter,
    before: number | undefined,
    limit: number,
  ): { entries: AuditEntry[]; total: number; nextBefore: number | null } {
    const where = whereOf(filter);
    const rows = this.#db
      .select()
      .from(auditLog)
      .where(and(where, before === undefined ? undefined : lt(auditLog.id, before)))
      .orderBy(desc(auditLog.id))
      .limit(limit + 1)
      .all();
    const total =
      this.#db
        .select({ count: sql<number>`count(*)` })
        .from(auditLog)
        .where(where)
        .get()?.count ?? 0;
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      entries: page.map(toEntry),
      total,
      nextBefore: rows.length > limit && last !== undefined ? last.id : null,
    };
  }

  /** Dernières actions d'un compte (page Profil). */
  recentOf(userId: number, limit: number): AuditEntry[] {
    return this.#db
      .select()
      .from(auditLog)
      .where(eq(auditLog.userId, userId))
      .orderBy(desc(auditLog.id))
      .limit(limit)
      .all()
      .map(toEntry);
  }

  /** Comptes présents dans le journal, avec leur nom le plus récent. */
  actors(): { userId: number; name: string }[] {
    const rows = this.#db
      .select({
        userId: auditLog.userId,
        name: auditLog.actor,
        id: sql<number>`max(${auditLog.id})`,
      })
      .from(auditLog)
      .where(isNotNull(auditLog.userId))
      .groupBy(auditLog.userId)
      .all();
    return rows
      .flatMap((row) => (row.userId === null ? [] : [{ userId: row.userId, name: row.name }]))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  services(): string[] {
    return this.#db
      .selectDistinct({ service: auditLog.service })
      .from(auditLog)
      .where(isNotNull(auditLog.service))
      .all()
      .flatMap((row) => (row.service === null ? [] : [row.service]))
      .sort();
  }

  /** Entrées filtrées en CSV, des plus anciennes aux plus récentes. */
  csv(filter: AuditFilter): string {
    const rows = this.#db
      .select()
      .from(auditLog)
      .where(whereOf(filter))
      .orderBy(desc(auditLog.id))
      .limit(AUDIT_EXPORT_MAX)
      .all()
      .reverse()
      .map(toEntry);
    const lines = [
      CSV_COLUMNS.join(','),
      ...rows.map((entry) => CSV_COLUMNS.map((column) => csvCell(entry[column])).join(',')),
    ];
    return `${lines.join('\r\n')}\r\n`;
  }

  settings(): AuditSettings {
    const parsed = auditSettingsSchema.safeParse(getSetting(this.#db, SETTING_KEYS.audit));
    return parsed.success ? parsed.data : { retentionDays: DEFAULT_AUDIT_RETENTION_DAYS };
  }

  saveSettings(settings: AuditSettings): AuditSettings {
    setSetting(this.#db, SETTING_KEYS.audit, settings);
    this.purge();
    return settings;
  }

  /** Supprime les entrées plus anciennes que la rétention ; rend leur nombre. */
  purge(): number {
    const limit = new Date(this.#now() - this.settings().retentionDays * DAY_MS);
    return this.#db.delete(auditLog).where(lt(auditLog.at, limit)).run().changes;
  }

  /** Purge au démarrage puis chaque jour ; rend la fonction d'arrêt. */
  start(): () => void {
    this.purge();
    const timer = setInterval(() => {
      try {
        this.purge();
      } catch (error) {
        this.#onError(error);
      }
    }, PURGE_INTERVAL_MS);
    timer.unref();
    return () => {
      clearInterval(timer);
    };
  }
}
