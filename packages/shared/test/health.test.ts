// SPDX-License-Identifier: AGPL-3.0-or-later
// Périmètre de la santé des services : chaque carte sondée des paramètres a son
// entrée dans `GET /api/health/services`, sans quoi elle reste « en
// vérification » (#563). Les services sans URL ni clé (Audible) ne sont pas
// sondés en fond : leur carte montre l'état de l'interrupteur.

import { describe, expect, it } from 'vitest';
import { isInstanceType } from '../src';
import {
  SERVICE_SETTINGS,
  SETTINGS_SERVICE_GROUPS,
  isKeylessService,
} from '../src/constants/service-settings';
import { HEALTH_FLAT_SERVICES } from '../src/schemas/health';

describe('santé des services', () => {
  it('chaque service sondé des paramètres est suivi par la santé, sauf les services sans clé', () => {
    const flat = SETTINGS_SERVICE_GROUPS.flatMap((group) => group.ids).filter(
      (id) => !isInstanceType(id),
    );
    const probed = flat.filter((id) => SERVICE_SETTINGS[id].testable && !isKeylessService(id));
    for (const id of probed) expect(HEALTH_FLAT_SERVICES).toContain(id);
    // Audible : pas de sonde de fond (#563).
    expect(flat.filter((id) => isKeylessService(id))).toEqual(['audible']);
    expect(HEALTH_FLAT_SERVICES).not.toContain('audible');
    // Radarr, Sonarr et Lidarr sont suivis par instance.
    expect(HEALTH_FLAT_SERVICES.filter((id) => isInstanceType(id))).toEqual([]);
  });
});
