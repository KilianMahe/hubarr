// SPDX-License-Identifier: AGPL-3.0-or-later
// Disposition de l'accueil de chaque compte (lot 9) : widgets, ordre et
// tailles, dans `user_home_layout`. Sans disposition propre (ou illisible),
// le compte a la disposition par défaut, tirée de celle des sections choisie
// par l'admin (Réglages › Affichage). Une disposition de la version 1 est
// convertie à la lecture (`normalizeHomeLayout`) et réécrite en version 2 au
// prochain enregistrement, sans migration de la base. Les widgets réservés
// aux admins (`HOME_ADMIN_WIDGETS`) sont retirés de la disposition d'un autre
// compte, à la lecture comme à l'enregistrement (ticket #396). Raccourcis du widget « Raccourcis » (lot 9.3) dans
// `user_home_shortcuts`.

import {
  HOME_SHORTCUTS_MAX,
  defaultHomeLayout,
  homeLayoutForRole,
  homeShortcutSchema,
  normalizeHomeLayout,
  type HomeLayout,
  type HomeLayoutResponse,
  type HomeShortcut,
  type HomeShortcuts,
} from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import type { DbExecutor } from '../../db/client';
import { userHomeLayouts, userHomeShortcuts } from '../../db/schema';
import { readDashboardLayout } from '../settings/preferences';

/**
 * Disposition du compte, disposition par défaut et présence d'une disposition
 * propre, sans les widgets d'admin pour un autre compte.
 */
export function readHomeLayout(db: DbExecutor, userId: number, admin: boolean): HomeLayoutResponse {
  const fallback = homeLayoutForRole(defaultHomeLayout(readDashboardLayout(db)), admin);
  const row = db
    .select({ layout: userHomeLayouts.layout })
    .from(userHomeLayouts)
    .where(eq(userHomeLayouts.userId, userId))
    .get();
  const stored = row === undefined ? null : normalizeHomeLayout(row.layout);
  const own = stored === null ? null : homeLayoutForRole(stored, admin);
  return { layout: own ?? fallback, default: fallback, custom: own !== null };
}

/**
 * Enregistre la disposition du compte (widgets en double ou tailles hors
 * bornes corrigés, widgets d'admin retirés pour un autre compte).
 */
export function saveHomeLayout(
  db: DbExecutor,
  userId: number,
  layout: HomeLayout,
  admin: boolean,
): void {
  const normalized = normalizeHomeLayout(layout);
  if (normalized === null) return;
  const value = homeLayoutForRole(normalized, admin);
  db.insert(userHomeLayouts)
    .values({ userId, layout: value })
    .onConflictDoUpdate({
      target: userHomeLayouts.userId,
      set: { layout: value, updatedAt: new Date() },
    })
    .run();
}

/** Le compte revient à la disposition par défaut. */
export function resetHomeLayout(db: DbExecutor, userId: number): void {
  db.delete(userHomeLayouts).where(eq(userHomeLayouts.userId, userId)).run();
}

/**
 * Raccourcis du compte (lot 9.3), relus élément par élément : une entrée
 * illisible (libellé vide, adresse refusée) est ignorée, la liste coupée au
 * maximum.
 */
export function readHomeShortcuts(db: DbExecutor, userId: number): HomeShortcuts {
  const row = db
    .select({ items: userHomeShortcuts.items })
    .from(userHomeShortcuts)
    .where(eq(userHomeShortcuts.userId, userId))
    .get();
  if (row === undefined || !Array.isArray(row.items)) return { items: [] };
  const items: HomeShortcut[] = [];
  for (const entry of row.items as unknown[]) {
    const parsed = homeShortcutSchema.safeParse(entry);
    if (parsed.success) items.push(parsed.data);
  }
  return { items: items.slice(0, HOME_SHORTCUTS_MAX) };
}

/** Enregistre les raccourcis du compte ; une liste vide efface la ligne. */
export function saveHomeShortcuts(db: DbExecutor, userId: number, value: HomeShortcuts): void {
  if (value.items.length === 0) {
    db.delete(userHomeShortcuts).where(eq(userHomeShortcuts.userId, userId)).run();
    return;
  }
  db.insert(userHomeShortcuts)
    .values({ userId, items: value.items })
    .onConflictDoUpdate({
      target: userHomeShortcuts.userId,
      set: { items: value.items, updatedAt: new Date() },
    })
    .run();
}
