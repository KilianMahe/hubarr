// SPDX-License-Identifier: AGPL-3.0-or-later
// Constantes partagées des E2E.

export const ADMIN = { email: 'admin@hubarr.test', password: 'e2e-password-123' };
export const MOCKS_URL = process.env.E2E_MOCKS_URL ?? 'http://e2e-mocks:7171';
/** Clé attendue par le faux Radarr (`e2e/mocks/src/radarr/routes.ts`). */
export const RADARR_KEY = 'e2e-radarr-key';
/** Slug de l'instance « Films ». */
export const LIBRARY = '/medias/films/films';
/** Clé attendue par le faux Sonarr (`e2e/mocks/src/sonarr/routes.ts`). */
export const SONARR_KEY = 'e2e-sonarr-key';
/** Bibliothèque de l'instance « Séries ». */
export const SERIES_LIBRARY = '/medias/series/series';
/** Clé attendue par le faux Lidarr (`e2e/mocks/src/lidarr/routes.ts`). */
export const LIDARR_KEY = 'e2e-lidarr-key';
/** Bibliothèque de l'instance « Musique ». */
export const MUSIC_LIBRARY = '/medias/musique/musique';
/** Clé attendue par le faux Chaptarr (`e2e/mocks/src/chaptarr/routes.ts`). */
export const CHAPTARR_KEY = 'e2e-chaptarr-key';
/** Clé attendue par le faux Prowlarr (`e2e/mocks/src/prowlarr/routes.ts`). */
export const PROWLARR_KEY = 'e2e-prowlarr-key';
/** Clé attendue par le faux Bazarr (`e2e/mocks/src/bazarr/routes.ts`). */
export const BAZARR_KEY = 'e2e-bazarr-key';
/** Identifiants des faux clients de téléchargement (`e2e/mocks/src/downloads/routes.ts`). */
export const DOWNLOADS = {
  qbittorrent: { user: 'e2e', password: 'e2e-qbit-pass' },
  transmission: { user: 'e2e', password: 'e2e-tr-pass' },
  deluge: { password: 'e2e-deluge-pass' },
  sabnzbd: { apiKey: 'e2e-sab-key' },
  nzbget: { user: 'e2e', password: 'e2e-nzb-pass' },
  gluetun: { apiKey: 'e2e-gluetun-key' },
} as const;
/** Clés des faux serveurs d'activité (`e2e/mocks/src/activity/routes.ts`). */
export const ACTIVITY = {
  tautulli: { apiKey: 'e2e-tautulli-key' },
  tracearr: { apiKey: 'trr_pub_e2e' },
  emby: { apiKey: 'e2e-emby-key' },
  jellyfin: { apiKey: 'e2e-jellyfin-key' },
  plex: { apiKey: 'e2e-plex-token' },
} as const;
/** Clé du faux Seerr (`e2e/mocks/src/seerr/routes.ts`). */
export const SEERR_KEY = 'e2e-seerr-key';
/** Clé du faux TMDB (`e2e/mocks/src/tmdb/routes.ts`). */
export const TMDB_KEY = 'e2e-tmdb-key';
/** Jeton attendu par le faux ntfy (`e2e/mocks/src/ntfy/routes.ts`). */
export const NTFY_TOKEN = 'tk_e2e_ntfy';
/** Clé du faux TrueNAS (`e2e/mocks/src/truenas/routes.ts`). */
export const TRUENAS_KEY = '1-e2etruenaskey';
/** Token de la fausse API zpool-clear (#456), comme `e2e/mocks`. */
export const ZPOOL_CLEAR_TOKEN = 'e2e-zpool-clear-token';
/** Mot de passe du faux Glances (`e2e/mocks/src/glances/routes.ts`), utilisateur par défaut. */
export const GLANCES_PASSWORD = 'e2e-glances-pass';
/** Clé du faux gpu-dashboard (`e2e/mocks/src/gpu/routes.ts`). */
export const GPU_KEY = 'e2e-gpu-dashboard-key-000';
/** Clés du faux BookOrbit (`e2e/mocks/src/bookorbit/fixtures.ts`) : lecture seule, écriture. */
export const BOOKORBIT_READ_KEY = 'bok_e2eReadOnlyKey000000000000000000000000000000';
export const BOOKORBIT_WRITE_KEY = 'bok_e2eReadWriteKey00000000000000000000000000000';
/** Clés portant la permission des demandes (#509). */
export const BOOKORBIT_REQUESTS_READ_KEY = 'bok_e2eRequestsReadKey00000000000000000000000000';
export const BOOKORBIT_REQUESTS_WRITE_KEY = 'bok_e2eRequestsWriteKey0000000000000000000000000';
/** Clé personnelle d'un lecteur (« Mon BookOrbit », #527), utilisateur BookOrbit « Alice ». */
export const BOOKORBIT_PERSONAL_KEY = 'bok_e2ePersonalKey000000000000000000000000000000';
/** Clé personnelle du même lecteur, en écriture (actions de Découvrir, Vikunja #302). */
export const BOOKORBIT_PERSONAL_WRITE_KEY = 'bok_e2ePersonalWriteKey0000000000000000000000000';
/** Clé en écriture avec la permission « Upload » : import des livres audio (#511). */
export const BOOKORBIT_UPLOAD_KEY = 'bok_e2eUploadKey00000000000000000000000000000000';
/** Clé du faux Audiobookshelf (`e2e/mocks/src/audiobookshelf/fixtures.ts`) : simple utilisateur, en lecture. */
export const AUDIOBOOKSHELF_READ_KEY = 'eyJabs.e2e-read-only-user-key';
/** Clé d'un administrateur du faux Audiobookshelf. */
export const AUDIOBOOKSHELF_ADMIN_KEY = 'eyJabs.e2e-admin-user-key';
/** Faux canaux de notification (`e2e/mocks/src/notify/routes.ts`). */
export const DISCORD_WEBHOOK_PATH = '/api/webhooks/42/e2e-discord-token';
export const PUSHOVER_APP_TOKEN = 'azGDORePK8gMaC0QOYAMyEEuzJnyUi';
export const PUSHOVER_USER_KEY = 'uQiRzpo4DXghDmr9QzzfQu27cmVRsG';
