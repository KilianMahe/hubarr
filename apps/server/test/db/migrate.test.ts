// SPDX-License-Identifier: AGPL-3.0-or-later
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BACKUP_FILE,
  DATABASE_FILE,
  DatabaseTooNewError,
  prepareDatabase,
} from '../../src/db/migrate';
import { createTempDir, MIGRATIONS_FOLDER } from '../helpers';

interface Journal {
  entries: { idx: number; version: string; when: number; tag: string; breakpoints: boolean }[];
}

function tableNames(file: string): string[] {
  const sqlite = new Database(file, { readonly: true });
  const rows = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as { name: string }[];
  sqlite.close();
  return rows.map((row) => row.name);
}

/** Copie des migrations réelles, complétée d'une migration fictive postérieure. */
function migrationsWithExtra(dir: string, sql: string): string {
  const folder = join(dir, 'migrations');
  cpSync(MIGRATIONS_FOLDER, folder, { recursive: true });
  const journalFile = join(folder, 'meta', '_journal.json');
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as Journal;
  const last = journal.entries.at(-1);
  if (last === undefined) throw new Error('journal vide');
  journal.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1000, tag: '9999_extra' });
  writeFileSync(journalFile, JSON.stringify(journal));
  writeFileSync(join(folder, '9999_extra.sql'), sql);
  return folder;
}

describe('prepareDatabase', () => {
  let tmp: ReturnType<typeof createTempDir>;
  let dataDir: string;

  beforeEach(() => {
    tmp = createTempDir();
    dataDir = join(tmp.path, 'data');
  });
  afterEach(() => {
    tmp.remove();
  });

  it('base et journal lisibles par leur propriétaire seulement (#251)', async () => {
    mkdirSync(dataDir, { recursive: true });
    // Base créée avant le correctif, lisible par tous.
    writeFileSync(join(dataDir, DATABASE_FILE), '', { mode: 0o644 });
    const { database } = await prepareDatabase({ dataDir, migrationsFolder: MIGRATIONS_FOLDER });
    database.close();
    expect(statSync(join(dataDir, DATABASE_FILE)).mode & 0o777).toBe(0o600);
  });

  it('crée le dossier et la base, applique les migrations sans sauvegarde', async () => {
    const { database, report } = await prepareDatabase({
      dataDir,
      migrationsFolder: MIGRATIONS_FOLDER,
    });
    database.close();

    // Toutes les migrations du journal, sans nombre figé à relever à chaque migration.
    const journal = JSON.parse(
      readFileSync(join(MIGRATIONS_FOLDER, 'meta', '_journal.json'), 'utf8'),
    ) as Journal;
    expect(journal.entries.length).toBeGreaterThan(0);
    expect(report).toEqual({ applied: journal.entries.length, backupFile: null });
    expect(tableNames(join(dataDir, DATABASE_FILE))).toEqual([
      '__drizzle_migrations',
      'activity_history',
      'activity_history_sync',
      'anime_mapping',
      'audible_book',
      'audible_follow',
      'audiobook_download',
      'audiobook_search',
      'audit_log',
      'glances_metric',
      'glances_metric_hourly',
      'gpu_metric',
      'gpu_metric_hourly',
      'host_metric',
      'host_metric_hourly',
      'media_follow',
      'notification_channel',
      'notification_log',
      'oidc_request',
      'push_subscription',
      'service_instance',
      'service_sample',
      'service_sample_hourly',
      'session',
      'setting',
      'stalled_download',
      'storage_sample',
      'tracearr_sync',
      'tracearr_watch',
      'truenas_metric',
      'user',
      'user_home_layout',
      'user_home_shortcuts',
      'user_permission',
      'watchlist_item',
    ]);
    expect(existsSync(join(dataDir, BACKUP_FILE))).toBe(false);
  });

  it('ne fait rien au redémarrage', async () => {
    (await prepareDatabase({ dataDir, migrationsFolder: MIGRATIONS_FOLDER })).database.close();
    const { database, report } = await prepareDatabase({
      dataDir,
      migrationsFolder: MIGRATIONS_FOLDER,
    });
    database.close();
    expect(report).toEqual({ applied: 0, backupFile: null });
  });

  it('sauvegarde la base avant une nouvelle migration', async () => {
    (await prepareDatabase({ dataDir, migrationsFolder: MIGRATIONS_FOLDER })).database.close();
    const folder = migrationsWithExtra(
      tmp.path,
      'CREATE TABLE `extra` (`id` integer PRIMARY KEY);',
    );

    const { database, report } = await prepareDatabase({ dataDir, migrationsFolder: folder });
    database.close();

    expect(report).toEqual({ applied: 1, backupFile: join(dataDir, BACKUP_FILE) });
    expect(tableNames(join(dataDir, DATABASE_FILE))).toContain('extra');
    // La sauvegarde reflète l'état d'avant la migration.
    expect(tableNames(join(dataDir, BACKUP_FILE))).not.toContain('extra');
    expect(tableNames(join(dataDir, BACKUP_FILE))).toContain('user');
  });

  it('annule toute la transaction si une migration échoue', async () => {
    (await prepareDatabase({ dataDir, migrationsFolder: MIGRATIONS_FOLDER })).database.close();
    const folder = migrationsWithExtra(
      tmp.path,
      'CREATE TABLE `extra` (`id` integer PRIMARY KEY);\n--> statement-breakpoint\nINVALID SQL;',
    );

    await expect(prepareDatabase({ dataDir, migrationsFolder: folder })).rejects.toThrow();
    expect(tableNames(join(dataDir, DATABASE_FILE))).not.toContain('extra');
    // La base n'est pas restée verrouillée : un redémarrage avec les migrations valides fonctionne.
    const { database, report } = await prepareDatabase({
      dataDir,
      migrationsFolder: MIGRATIONS_FOLDER,
    });
    database.close();
    expect(report.applied).toBe(0);
  });

  it('refuse une base migrée par une version plus récente', async () => {
    (await prepareDatabase({ dataDir, migrationsFolder: MIGRATIONS_FOLDER })).database.close();
    const sqlite = new Database(join(dataDir, DATABASE_FILE));
    sqlite
      .prepare('INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)')
      .run('future', 9e15);
    sqlite.close();

    await expect(
      prepareDatabase({ dataDir, migrationsFolder: MIGRATIONS_FOLDER }),
    ).rejects.toBeInstanceOf(DatabaseTooNewError);
  });
});
