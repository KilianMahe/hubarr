// SPDX-License-Identifier: AGPL-3.0-or-later
// Sources des notifications d'import (#458) : instances actives de Radarr,
// Sonarr et Lidarr, et Chaptarr (service unique) s'il est configuré.
// L'identifiant d'une source est la clé de droit de son instance
// (`importSourceId`) : le droit de lecture du compte se vérifie directement.

import {
  IMPORT_SERVICES,
  INSTANCE_TYPES,
  SERVICE_SETTINGS,
  importSourceId,
  type ImportService,
  type ImportSource,
  type InstanceType,
} from '@hubarr/shared';
import type { DbExecutor } from '../../db/client';
import { listEnabledInstances, type InstanceRow } from '../instances/instances';
import { isServiceConfigured } from '../services/config';
import type { AccessScope } from '../users/access-scope';

/** Source lue par le sondeur : service, instance (`null` pour Chaptarr) et libellé. */
export interface ImportSourceRow extends ImportSource {
  slug: string | null;
  /** Instance des *arr multi-instances ; absente pour Chaptarr. */
  row: InstanceRow | null;
}

const isInstanceService = (service: ImportService): service is InstanceType =>
  (INSTANCE_TYPES as readonly string[]).includes(service);

/** Toutes les sources actives (sondeur), ou celles que le périmètre peut lire. */
export function listImportSources(db: DbExecutor, scope: AccessScope | null): ImportSourceRow[] {
  return IMPORT_SERVICES.flatMap((service): ImportSourceRow[] => {
    const label = SERVICE_SETTINGS[service].label;
    if (isInstanceService(service)) {
      const rows = scope === null ? listEnabledInstances(db, service) : scope.instances(service);
      return rows.map((row) => ({
        id: importSourceId(service, row.slug),
        service,
        label: `${label} · ${row.name}`,
        slug: row.slug,
        row,
      }));
    }
    const readable = scope === null ? isServiceConfigured(db, service) : scope.configured(service);
    return readable
      ? [{ id: importSourceId(service, null), service, label, slug: null, row: null }]
      : [];
  });
}

/** Sources proposées au réglage (sans l'instance). */
export function importSourcesFor(db: DbExecutor, scope: AccessScope | null): ImportSource[] {
  return listImportSources(db, scope).map(({ id, service, label }) => ({ id, service, label }));
}
