// SPDX-License-Identifier: AGPL-3.0-or-later
// Clé de cache des agrégats (#245) : elle porte le niveau d'accès, pour qu'un
// agrégat calculé pour un niveau ne soit jamais servi à un autre.

import type { AuthUser, UserPermissions } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { accessScope } from '../../../src/modules/users/access-scope';
import { createTestDatabase } from '../../helpers';

const account = (permissions: UserPermissions, role: AuthUser['role'] = 'user'): AuthUser => ({
  id: 7,
  email: 'u@example.com',
  role,
  displayName: 'u',
  avatarUrl: null,
  permissions,
});

describe('accessScope.cacheKey', () => {
  it('niveau compris : lecture et personnel ne partagent pas l’entrée', async () => {
    const { db } = await createTestDatabase();
    const read = accessScope(db, account({ plex: 'read', 'radarr:films': 'write' })).cacheKey;
    const personal = accessScope(
      db,
      account({ plex: 'personal', 'radarr:films': 'write' }),
    ).cacheKey;
    expect(read).not.toBe(personal);
    expect(read).toBe(':u[plex=read,radarr:films=write]');
    // Mêmes droits, ordre différent : même entrée.
    expect(accessScope(db, account({ 'radarr:films': 'write', plex: 'read' })).cacheKey).toBe(read);
    expect(accessScope(db, account({}, 'admin')).cacheKey).toBe('');
    expect(accessScope(db, null).cacheKey).toBe(':u[]');
  });
});
