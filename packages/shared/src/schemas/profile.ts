// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats du profil `/api/profil/*` (P0.8, `ProfileController` d'origine).

import { z } from 'zod';
import { PASSWORD_MIN_LENGTH } from '../constants/auth';
import { MEDIA_TYPES } from '../constants/domain';
import {
  BOOK_VIEW_MODES,
  DEFAULT_DOCK,
  DISPLAY_NAME_MAX_LENGTH,
  DOCK_ENTRIES,
  DOCK_MAX_ENTRIES,
  DOWNLOAD_SORTS,
  LIBRARY_VIEW_MODES,
  SIDEBAR_ITEM_KEY_PATTERN,
  SIDEBAR_MAX_ITEMS,
  SIDEBAR_SECTIONS,
  TORRENT_VIEWS,
  type DockEntry,
  type SidebarSection,
} from '../constants/profile';
import { REFRESH_RATES } from '../constants/refresh';
import { authUserSchema } from './auth';
import { TORRENT_FILTERS } from './torrents';

/** Élément de la watchlist tel que le profil le prévisualise. */
export const profileWatchlistItemSchema = z.object({
  tmdbId: z.number().int(),
  mediaType: z.enum(MEDIA_TYPES),
  title: z.string(),
  /** Chemin TMDB (`/abc.jpg`), servi par `image.tmdb.org`. */
  posterPath: z.string().nullable(),
  year: z.number().int().nullable(),
});
export type ProfileWatchlistItem = z.infer<typeof profileWatchlistItemSchema>;

export const profileResponseSchema = z.object({
  user: authUserSchema,
  /** Nom affiché tel que saisi (vide si absent), pour pré-remplir le formulaire. */
  displayNameRaw: z.string(),
  /** Dates ISO 8601 UTC. */
  createdAt: z.string(),
  lastLoginAt: z.string().nullable(),
  /** Compte lié à Plex : connexion par Plex, pas de changement de mot de passe dans le profil. */
  plexAccount: z.boolean(),
  watchlist: z.object({
    count: z.number().int().nonnegative(),
    /** Les 4 derniers ajouts, du plus récent au plus ancien. */
    recent: z.array(profileWatchlistItemSchema),
  }),
});
export type ProfileResponse = z.infer<typeof profileResponseSchema>;

const optionalPassword = z.string().max(4096).default('');

/**
 * Formulaire du profil : nom affiché, et changement de mot de passe si l'un des
 * trois champs est rempli. Les messages sont les clés de l'original
 * (`flash.password.*`) ; le mot de passe actuel est en plus vérifié par le serveur.
 */
export const profileUpdateRequestSchema = z
  .object({
    displayName: z.string().trim().max(DISPLAY_NAME_MAX_LENGTH).default(''),
    currentPassword: optionalPassword,
    newPassword: optionalPassword,
    confirmPassword: optionalPassword,
  })
  .superRefine((data, ctx) => {
    const { currentPassword, newPassword, confirmPassword } = data;
    if (currentPassword === '' && newPassword === '' && confirmPassword === '') return;
    if (currentPassword === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['currentPassword'],
        message: 'flash.password.current_wrong',
      });
    }
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      ctx.addIssue({ code: 'custom', path: ['newPassword'], message: 'flash.password.too_short' });
    }
    if (newPassword !== confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'flash.password.mismatch',
      });
    }
  });
export type ProfileUpdateRequest = z.input<typeof profileUpdateRequestSchema>;

/**
 * Entrées épinglées du dock mobile, dans l'ordre (lot 4B) : au plus quatre,
 * sans doublon ; « Plus » n'y figure jamais (toujours en dernier).
 */
export const dockSchema = z
  .array(z.enum(DOCK_ENTRIES))
  .max(DOCK_MAX_ENTRIES)
  .refine((entries) => new Set(entries).size === entries.length, { error: 'duplicate' });

const sidebarSectionsSchema = z
  .array(z.enum(SIDEBAR_SECTIONS))
  .max(SIDEBAR_SECTIONS.length)
  .refine((list) => new Set(list).size === list.length, { error: 'duplicate' });
const sidebarItemsSchema = z
  .array(z.string().regex(SIDEBAR_ITEM_KEY_PATTERN))
  .max(SIDEBAR_MAX_ITEMS)
  .refine((list) => new Set(list).size === list.length, { error: 'duplicate' });

/**
 * Menu PC du compte (ticket #408) : ordre des sections, ordre des entrées
 * (une liste pour toutes, chaque entrée restant dans sa section), sections et
 * entrées masquées. Listes vides : ordre par défaut, tout visible. Une clé
 * inconnue (service retiré, instance supprimée) est sans effet.
 */
export const sidebarLayoutSchema = z.object({
  sectionOrder: sidebarSectionsSchema,
  hiddenSections: sidebarSectionsSchema,
  itemOrder: sidebarItemsSchema,
  hiddenItems: sidebarItemsSchema,
});
export type SidebarLayout = z.infer<typeof sidebarLayoutSchema>;

export const DEFAULT_SIDEBAR_LAYOUT: SidebarLayout = {
  sectionOrder: [],
  hiddenSections: [],
  itemOrder: [],
  hiddenItems: [],
};

/** Lecture tolérante du menu PC : valeurs invalides et doublons écartés, liste par liste. */
export function parseSidebarLayout(raw: unknown): SidebarLayout {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const list = <T extends string>(value: unknown, keep: (v: string) => v is T, max: number) =>
    Array.isArray(value)
      ? [...new Set(value.filter((v): v is T => typeof v === 'string' && keep(v)))].slice(0, max)
      : [];
  const known = new Set<string>(SIDEBAR_SECTIONS);
  const isSection = (v: string): v is SidebarSection => known.has(v);
  const isKey = (v: string): v is string => SIDEBAR_ITEM_KEY_PATTERN.test(v);
  return {
    sectionOrder: list(source.sectionOrder, isSection, SIDEBAR_SECTIONS.length),
    hiddenSections: list(source.hiddenSections, isSection, SIDEBAR_SECTIONS.length),
    itemOrder: list(source.itemOrder, isKey, SIDEBAR_MAX_ITEMS),
    hiddenItems: list(source.hiddenItems, isKey, SIDEBAR_MAX_ITEMS),
  };
}

/**
 * Sorties du widget « Cette semaine » de l'accueil (ticket #381) : toutes
 * celles du calendrier, ou les épisodes des séries regardées par le compte.
 */
export const UPCOMING_SCOPES = ['all', 'mine'] as const;
export type UpcomingScope = (typeof UPCOMING_SCOPES)[number];

/**
 * Préférences du compte : mode d'affichage par défaut des bibliothèques Radarr
 * et Sonarr (`auto` : grille sur grand écran, liste étendue sur mobile) et des
 * bibliothèques de livres (#558 ; `auto` : grille partout pour Chaptarr,
 * BookOrbit et Audiobookshelf, comme Radarr pour Audible), mode et
 * filtre par défaut de la liste des torrents, tri de la page Téléchargements et
 * cadence de rafraîchissement (lot 25). Chaque page s'ouvre sur ces valeurs ;
 * un changement fait sur la page ne vaut que pour la visite.
 */
export const userPreferencesSchema = z.object({
  moviesView: z.enum(['auto', ...LIBRARY_VIEW_MODES]),
  seriesView: z.enum(['auto', ...LIBRARY_VIEW_MODES]),
  chaptarrView: z.enum(['auto', ...BOOK_VIEW_MODES]),
  bookorbitView: z.enum(['auto', ...BOOK_VIEW_MODES]),
  /** Pages Audiobookshelf (#618) ; `auto` : grille, comme BookOrbit. */
  audiobookshelfView: z.enum(['auto', ...BOOK_VIEW_MODES]),
  audibleView: z.enum(['auto', ...BOOK_VIEW_MODES]),
  torrentsView: z.enum(TORRENT_VIEWS),
  torrentsFilter: z.enum(TORRENT_FILTERS),
  /** Tri par défaut de la page Téléchargements. */
  downloadsSort: z.enum(DOWNLOAD_SORTS),
  /** Cadence des relectures périodiques (lot 25), sur tous les appareils du compte. */
  refreshRate: z.enum(REFRESH_RATES),
  /** Entrées épinglées du dock mobile, sur tous les appareils du compte (lot 4B). */
  dock: dockSchema,
  /** Sorties du widget « Cette semaine » (ticket #381), choisies depuis le widget. */
  upcomingScope: z.enum(UPCOMING_SCOPES),
  /** Menu PC (barre latérale) du compte, choisi dans le profil (ticket #408). */
  sidebar: sidebarLayoutSchema,
});
export type UserPreferences = z.infer<typeof userPreferencesSchema>;

/**
 * Enregistrement des préférences : toutes, sauf le dock, les sorties de
 * « Cette semaine », le menu PC et les modes des livres (#558), facultatifs (un
 * onglet d'une version antérieure ne les envoie pas) ; absents, ils restent
 * inchangés.
 */
export const userPreferencesRequestSchema = userPreferencesSchema.extend({
  chaptarrView: userPreferencesSchema.shape.chaptarrView.optional(),
  bookorbitView: userPreferencesSchema.shape.bookorbitView.optional(),
  audiobookshelfView: userPreferencesSchema.shape.audiobookshelfView.optional(),
  audibleView: userPreferencesSchema.shape.audibleView.optional(),
  dock: dockSchema.optional(),
  upcomingScope: z.enum(UPCOMING_SCOPES).optional(),
  sidebar: sidebarLayoutSchema.optional(),
});
export type UserPreferencesRequest = z.infer<typeof userPreferencesRequestSchema>;

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  moviesView: 'auto',
  seriesView: 'auto',
  chaptarrView: 'auto',
  bookorbitView: 'auto',
  audiobookshelfView: 'auto',
  audibleView: 'auto',
  torrentsView: 'table',
  torrentsFilter: 'all',
  downloadsSort: 'activity',
  refreshRate: 'normal',
  dock: [...DEFAULT_DOCK],
  upcomingScope: 'all',
  sidebar: DEFAULT_SIDEBAR_LAYOUT,
};

/**
 * Lecture tolérante (colonne JSON en base) : une valeur absente ou inconnue
 * reprend sa valeur par défaut, sans invalider les autres.
 */
export function parseUserPreferences(raw: unknown): UserPreferences {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const out = {
    ...DEFAULT_USER_PREFERENCES,
    dock: [...DEFAULT_USER_PREFERENCES.dock],
    sidebar: parseSidebarLayout(source.sidebar),
  };
  for (const key of Object.keys(out) as (keyof UserPreferences)[]) {
    if (key === 'dock' || key === 'sidebar') continue;
    const parsed = userPreferencesSchema.shape[key].safeParse(source[key]);
    if (parsed.success) Object.assign(out, { [key]: parsed.data });
  }
  // Dock : les entrées connues sont gardées (une entrée retirée par une version
  // ultérieure n'efface pas les autres), sans doublon, quatre au plus.
  if (Array.isArray(source.dock)) {
    const known = new Set<string>(DOCK_ENTRIES);
    const entries = [...new Set(source.dock.filter((v): v is DockEntry => known.has(v as string)))];
    out.dock = entries.slice(0, DOCK_MAX_ENTRIES);
  }
  return out;
}
