// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrat du « Vu » de l'utilisateur connecté (lot 7, sources étendues au lot 30) :
//   GET /api/watched   titres vus, toutes sources reliées confondues
// Sources : Tracearr (lectures recopiées) et les serveurs média où le compte
// est relié (Plex avec son jeton, Emby, Jellyfin). Vu sur l'un = vu.

import { z } from 'zod';

/** Épisode vu : `[saison, épisode]`. */
const episodeRefSchema = z.tuple([z.number().int(), z.number().int()]);

export const watchedSchema = z.object({
  /** Le compte est relié à au moins une source (Tracearr, Plex, Emby, Jellyfin). */
  linked: z.boolean(),
  /** ID TMDB des films vus. */
  movies: z.array(z.number().int()),
  /** Séries dont au moins un épisode est vu, avec les épisodes vus (sans doublon). */
  shows: z.array(
    z.object({
      tmdbId: z.number().int().nullable(),
      tvdbId: z.number().int().nullable(),
      episodes: z.array(episodeRefSchema),
    }),
  ),
});
export type Watched = z.infer<typeof watchedSchema>;
