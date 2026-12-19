// SPDX-License-Identifier: AGPL-3.0-or-later
// `GET /api/bootstrap` : état initial du shell. Public : il sert
// aussi avant la connexion et pendant l'assistant. Crée au besoin une session
// anonyme pour fournir un jeton CSRF.

import {
  pagesAccessLevel,
  bootstrapResponseSchema,
  DEFAULT_LOCALE,
  DEFAULT_USER_PREFERENCES,
  defaultDisplayValues,
  isLocale,
  parseAcceptLanguage,
  preferredLocale,
  SERVICE_IDS,
  type BootstrapServices,
  type InstanceType,
  type Locale,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import type { Db } from '../../db/client';
import { personalStatsAvailable } from '../books/personal';
import { isMediaLoginEnabled } from '../media-auth/media-auth';
import { oidcLoginName } from '../oidc/oidc';
import { isPlexLoginEnabled } from '../plex-auth/plex-auth';
import { colorOf, instanceInMenu, listInstances } from '../instances/instances';
import {
  isBookorbitRequestsEnabled,
  isServiceConfigured,
  isServiceDisabled,
} from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import { readSidebarVisibility } from '../settings/routes';
import { SETTING_KEYS, getSetting } from '../settings/settings';
import type { AccessScope } from '../users/access-scope';
import { readUserPreferences } from '../users/users';

export interface BootstrapRoutesOptions {
  version: string;
}

const NO_SERVICES: BootstrapServices = {
  states: {},
  instances: { radarr: [], sonarr: [], lidarr: [] },
  sidebar: {},
};

/**
 * État des services pour le shell. Avec `scope` (compte non admin) : un
 * service auquel le compte n'a aucun accès est présenté comme non configuré
 * et seules les instances lisibles sont listées ; le tiroir et les gardes du
 * routeur suivent. Le niveau qui ouvre les pages du service suffit
 * (`pagesAccessLevel`) : `personal` ouvre la page Plex/Emby, réduite à
 * l'onglet « Mon Plex » (lot 26.3), mais pas les pages de BookOrbit (#527) ;
 * « Mon BookOrbit » a son propre indicateur (`myBookorbit`).
 */
export function readBootstrapServices(
  db: Db,
  scope?: AccessScope,
  userId?: number,
): BootstrapServices {
  const visible = (type: InstanceType, slug: string) =>
    scope === undefined || scope.admin || scope.can(type, slug);
  const instances = (type: InstanceType) =>
    listInstances(db, type)
      .filter((row) => visible(type, row.slug))
      .map((row) => ({
        slug: row.slug,
        name: row.name,
        enabled: row.enabled,
        isDefault: row.isDefault,
        color: colorOf(row),
        inMenu: instanceInMenu(db, row),
      }));
  return {
    states: Object.fromEntries(
      SERVICE_IDS.map((id) => [
        id,
        {
          configured:
            scope === undefined
              ? isServiceConfigured(db, id)
              : scope.configured(id, pagesAccessLevel(id)),
          disabled: isServiceDisabled(db, id),
        },
      ]),
    ),
    instances: {
      radarr: instances('radarr'),
      sonarr: instances('sonarr'),
      lidarr: instances('lidarr'),
    },
    sidebar: readSidebarVisibility(db),
    bookorbitPersonal: scope?.configured('bookorbit', 'personal') ?? false,
    myBookorbit:
      scope !== undefined &&
      userId !== undefined &&
      personalStatsAvailable(db, 'bookorbit', scope, userId),
    audiobookshelfPersonal: scope?.configured('audiobookshelf', 'personal') ?? false,
    myAudiobookshelf:
      scope !== undefined &&
      userId !== undefined &&
      personalStatsAvailable(db, 'audiobookshelf', scope, userId),
    bookorbitRequests: isBookorbitRequestsEnabled(db),
  };
}

export const bootstrapRoutes: FastifyPluginAsync<BootstrapRoutesOptions> = async (
  instance,
  options,
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  app.get(
    '/api/bootstrap',
    { config: { access: 'public' }, schema: { response: { 200: bootstrapResponseSchema } } },
    async (request, reply) => {
      const session = app.sessions.ensure(request, reply);
      // Ordre de `LocaleSubscriber` (le `?_locale` ponctuel est géré par le
      // client), puis langue du navigateur tant qu'aucune préférence n'est
      // enregistrée, puis l'anglais.
      const preferred = getSetting(app.db, SETTING_KEYS.displayLanguage);
      const locale: Locale =
        session.data.locale ??
        (isLocale(preferred) ? preferred : null) ??
        preferredLocale(parseAcceptLanguage(request.headers['accept-language'])) ??
        DEFAULT_LOCALE;
      return {
        setupRequired: !app.setup.isCompleted(),
        user: request.user,
        csrfToken: session.data.csrfToken,
        locale,
        // Sans session : ni version ni préférences de l'installation, fuseau du
        // serveur compris (le client les relit après la connexion).
        version: request.user === null ? '' : options.version,
        plexLogin: app.setup.isCompleted() && isPlexLoginEnabled(app.db),
        embyLogin: app.setup.isCompleted() && isMediaLoginEnabled(app.db, 'emby'),
        jellyfinLogin: app.setup.isCompleted() && isMediaLoginEnabled(app.db, 'jellyfin'),
        oidcLogin: app.setup.isCompleted() ? oidcLoginName(app.db) : null,
        services:
          request.user === null || !app.setup.isCompleted()
            ? NO_SERVICES
            : readBootstrapServices(app.db, request.access, request.user.id),
        preferences:
          request.user === null ? defaultDisplayValues() : readResolvedPreferences(app.db),
        userPreferences:
          request.user === null
            ? DEFAULT_USER_PREFERENCES
            : readUserPreferences(app.db, request.user.id),
      };
    },
  );
};
