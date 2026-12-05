// SPDX-License-Identifier: AGPL-3.0-or-later
// Périmètre d'accès d'un compte, pour les pages qui agrègent plusieurs
// services (dashboard, calendrier, découverte, recherche, flux temps réel,
// bootstrap) : elles ne lisent que les services et les instances que le
// compte peut lire, au lieu de répondre 403 en bloc.
//
// `cacheKey` distingue les agrégats mis en cache : vide pour un admin (les
// clés restent celles d'avant), dérivé des droits sinon, niveau compris
// (`radarr=read`) : deux comptes aux mêmes droits partagent l'entrée, mais un
// agrégat qui dépend du niveau (personnel, lecture…) n'est jamais servi à un
// compte d'un autre niveau (#245).

import {
  hasAccess,
  isInstanceType,
  type AccessLevel,
  type AuthUser,
  type InstanceType,
  type ServiceId,
} from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { listEnabledInstances, type InstanceRow } from '../instances/instances';
import { isServiceConfigured } from '../services/config';

export interface AccessScope {
  readonly admin: boolean;
  /** Suffixe des clés de cache des agrégats (`''` pour un admin). */
  readonly cacheKey: string;
  /** Niveau d'accès au service (instance Radarr/Sonarr ; sans slug : au moins une). */
  can(service: ServiceId, slug: string | null, level?: AccessLevel): boolean;
  /** Instances actives que le compte peut lire (ou modifier). */
  instances(type: InstanceType, level?: AccessLevel): InstanceRow[];
  /**
   * Service utilisable et lisible (Radarr/Sonarr : une instance active
   * lisible), ou accessible au niveau donné (`personal` : suivi de Plex/Emby).
   */
  configured(service: ServiceId, level?: AccessLevel): boolean;
}

export function accessScope(db: DbExecutor, user: AuthUser | null): AccessScope {
  const admin = user?.role === 'admin';
  const can = (service: ServiceId, slug: string | null, level: AccessLevel = 'read') =>
    hasAccess(user, service, slug, level);
  const instances = (type: InstanceType, level: AccessLevel = 'read') =>
    listEnabledInstances(db, type).filter((row) => admin || can(type, row.slug, level));
  const granted =
    user === null || admin
      ? []
      : Object.entries(user.permissions)
          .map(([key, level]) => `${key}=${level}`)
          .sort();
  return {
    admin,
    cacheKey: admin ? '' : `:u[${granted.join(',')}]`,
    can,
    instances,
    configured: (service, level = 'read') => {
      if (!isServiceConfigured(db, service)) return false;
      if (admin) return true;
      if (isInstanceType(service)) return instances(service, level).length > 0;
      return can(service, null, level);
    },
  };
}
