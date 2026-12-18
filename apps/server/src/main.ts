// SPDX-License-Identifier: AGPL-3.0-or-later
// Démarrage du serveur : environnement validé, base préparée (sauvegarde,
// migrations), puis écoute HTTP.

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { APP_NAME } from '@hubarr/shared';
import { buildApp } from './app';
import { loadEnv, usesDefaultTrustProxy } from './config/env';
import { prepareDatabase } from './db/migrate';
import { MIGRATIONS_FOLDER } from './db/paths';
import { LogBuffer, createLogStream, defaultBufferLevel, loggerLevel } from './logs';
import { setGithubApiOrigin } from './integrations/github/releases';
import { setPlexTvOrigin } from './integrations/plex-tv/client';
import { setPushoverApiOrigin } from './integrations/notify/pushover';
import { setWebPushAllowHttp } from './integrations/notify/webpush';
import { setTmdbApiOrigin } from './integrations/tmdb/origin';
import { setAnilistApiOrigin } from './integrations/anilist/origin';
import { setAudibleApiOrigin } from './integrations/audible/origin';

async function start() {
  const env = loadEnv();
  const prepared = await prepareDatabase({
    dataDir: env.HUBARR_DATA_DIR,
    migrationsFolder: MIGRATIONS_FOLDER,
  });
  return { env, ...prepared };
}

const { env, database, report } = await start().catch((error: unknown) => {
  // Erreurs de démarrage attendues (environnement, base refusée) : message seul, sans pile.
  console.error(
    `${APP_NAME} ne peut pas démarrer : ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});

// Dans l'image, main.js est à la racine de /app, à côté de public/ (front) et
// docs/ (documentation). En développement, ces dossiers n'existent pas.
const existing = (relative: string): string | undefined => {
  const path = fileURLToPath(new URL(relative, import.meta.url));
  return existsSync(path) ? path : undefined;
};
setTmdbApiOrigin(env.HUBARR_TMDB_API_URL);
setAudibleApiOrigin(env.HUBARR_AUDIBLE_API_URL);
setAnilistApiOrigin(env.HUBARR_ANILIST_API_URL);
setGithubApiOrigin(env.HUBARR_GITHUB_API_URL);
setPlexTvOrigin(env.HUBARR_PLEX_TV_URL);
setPushoverApiOrigin(env.HUBARR_PUSHOVER_API_URL);
setWebPushAllowHttp(env.HUBARR_WEB_PUSH_ALLOW_HTTP);
const webRoot = existing('./public');
const docsRoot = existing('./docs');

// Journal : masqué, vers la console et le tampon de la page « Journaux ».
const logBuffer = new LogBuffer({
  level: env.HUBARR_LOG_BUFFER_LEVEL ?? defaultBufferLevel(env.HUBARR_LOG_LEVEL),
});
const app = buildApp({
  logger: {
    level: loggerLevel(env.HUBARR_LOG_LEVEL, logBuffer.level),
    stream: createLogStream({ consoleLevel: env.HUBARR_LOG_LEVEL, buffer: logBuffer }),
  },
  logBuffer,
  trustProxy: env.HUBARR_TRUST_PROXY,
  basePath: env.HUBARR_BASE_PATH,
  frameAncestors: env.HUBARR_FRAME_ANCESTORS,
  version: env.HUBARR_VERSION,
  database,
  dataDir: env.HUBARR_DATA_DIR,
  monitoring: true,
  hostMetrics: true,
  stalledWatch: true,
  seerrWatch: true,
  bookorbitWatch: true,
  mediaImports: true,
  audible: true,
  audiobookImports: true,
  playbackAlerts: true,
  plexLanguages: true,
  weeklyDigest: true,
  activityHistoryCheck: true,
  truenasZpoolClear: env.HUBARR_TRUENAS_ZPOOL_CLEAR === true,
  ...(webRoot === undefined ? {} : { webRoot }),
  ...(docsRoot === undefined ? {} : { docsRoot }),
});
// Confiance par défaut : tout le LAN et les réseaux Docker passent pour des
// proxys, donc fixent l'IP des visiteurs par `X-Forwarded-For` (limitation des
// connexions, journal d'audit). Valeur gardée pour la facilité d'installation,
// mais signalée à chaque démarrage (#227).
if (usesDefaultTrustProxy()) {
  app.log.warn(
    { trustProxy: env.HUBARR_TRUST_PROXY },
    "HUBARR_TRUST_PROXY n'est pas réglé : tout client des réseaux privés (LAN, Docker) est traité comme un proxy de confiance et peut choisir l'adresse IP que voit Hubarr (limitation des connexions, journal d'audit). Indiquez l'adresse de votre reverse proxy, ou false si Hubarr est exposé sans proxy.",
  );
}
if (report.applied > 0) {
  app.log.warn({ applied: report.applied, backup: report.backupFile }, 'migrations appliquées');
}

// Délai maximal de l'arrêt : sous les 10 s de `docker stop`, pour sortir de
// nous-mêmes plutôt que par SIGKILL si une fermeture reste bloquée.
const SHUTDOWN_TIMEOUT_MS = 8_000;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  app.log.info({ signal }, 'arrêt demandé');
  const timer = setTimeout(() => {
    app.log.error({ timeoutMs: SHUTDOWN_TIMEOUT_MS }, 'arrêt forcé : fermeture trop longue');
    app.server.closeAllConnections();
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  timer.unref();
  try {
    await app.close();
  } catch (error) {
    app.log.error(error, "erreur pendant l'arrêt");
    process.exit(1);
  }
  process.exit(0);
}

process.once('SIGINT', (signal) => void shutdown(signal));
process.once('SIGTERM', (signal) => void shutdown(signal));

try {
  await app.listen({ port: env.HUBARR_PORT, host: env.HUBARR_HOST });
  console.log(
    `${APP_NAME} ${env.HUBARR_VERSION} écoute sur http://${env.HUBARR_HOST}:${String(env.HUBARR_PORT)}`,
  );
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
