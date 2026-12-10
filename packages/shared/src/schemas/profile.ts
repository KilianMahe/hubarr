// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats du profil `/api/profil/*` (P0.8, `ProfileController` d'origine).

import { z } from 'zod';
import { PASSWORD_MIN_LENGTH } from '../constants/auth';
import { MEDIA_TYPES } from '../constants/domain';
import {
  DEFAULT_DOCK,
  DISPLAY_NAME_MAX_LENGTH,
  DOCK_ENTRIES,
  DOCK_MAX_ENTRIES,
  DOWNLOAD_SORTS,
  LIBRARY_VIEW_MODES,
  TORRENT_VIEWS,
  type DockEntry,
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
  .refine((entries) => new Set(entries).size === entries.length, { message: 'duplicate' });

/**
 * Sorties du widget « Cette semaine » de l'accueil (ticket #381) : toutes
 * celles du calendrier, ou les épisodes des séries regardées par le compte.
 */
export const UPCOMING_SCOPES = ['all', 'mine'] as const;
export type UpcomingScope = (typeof UPCOMING_SCOPES)[number];

/**
 * Préférences du compte : mode d'affichage par défaut des bibliothèques Radarr
 * et Sonarr (`auto` : grille sur grand écran, liste étendue sur mobile), mode et
 * filtre par défaut de la liste des torrents, tri de la page Téléchargements et
 * cadence de rafraîchissement (lot 25). Chaque page s'ouvre sur ces valeurs ;
 * un changement fait sur la page ne vaut que pour la visite.
 */
export const userPreferencesSchema = z.object({
  moviesView: z.enum(['auto', ...LIBRARY_VIEW_MODES]),
  seriesView: z.enum(['auto', ...LIBRARY_VIEW_MODES]),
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
});
export type UserPreferences = z.infer<typeof userPreferencesSchema>;

/**
 * Enregistrement des préférences : toutes, sauf le dock et les sorties de
 * « Cette semaine », facultatifs (un onglet d'une version antérieure ne les
 * envoie pas) ; absents, ils restent inchangés.
 */
export const userPreferencesRequestSchema = userPreferencesSchema.extend({
  dock: dockSchema.optional(),
  upcomingScope: z.enum(UPCOMING_SCOPES).optional(),
});
export type UserPreferencesRequest = z.infer<typeof userPreferencesRequestSchema>;

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  moviesView: 'auto',
  seriesView: 'auto',
  torrentsView: 'table',
  torrentsFilter: 'all',
  downloadsSort: 'activity',
  refreshRate: 'normal',
  dock: [...DEFAULT_DOCK],
  upcomingScope: 'all',
};

/**
 * Lecture tolérante (colonne JSON en base) : une valeur absente ou inconnue
 * reprend sa valeur par défaut, sans invalider les autres.
 */
export function parseUserPreferences(raw: unknown): UserPreferences {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const out = { ...DEFAULT_USER_PREFERENCES, dock: [...DEFAULT_USER_PREFERENCES.dock] };
  for (const key of Object.keys(out) as (keyof UserPreferences)[]) {
    if (key === 'dock') continue;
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
