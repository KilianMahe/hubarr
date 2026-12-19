// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  accessLevelsFor,
  hasAccess,
  pagesAccessLevel,
  personalOnMediaServer,
  parsePermissionKey,
  permissionKey,
  userCreateRequestSchema,
  userPermissionsSchema,
  userUpdateRequestSchema,
  type AccessSubject,
} from '../src';

const user = (permissions: AccessSubject['permissions']): AccessSubject => ({
  role: 'user',
  permissions,
});

describe('clés de droit', () => {
  it('par instance pour Radarr/Sonarr, par service sinon', () => {
    expect(permissionKey('radarr', '4k')).toBe('radarr:4k');
    expect(permissionKey('prowlarr', 'ignored')).toBe('prowlarr');
    expect(parsePermissionKey('sonarr:series')).toEqual({ service: 'sonarr', slug: 'series' });
    expect(parsePermissionKey('tmdb')).toEqual({ service: 'tmdb', slug: null });
  });

  it('refuse les clés incomplètes ou inconnues', () => {
    for (const key of ['radarr', 'radarr:', 'tmdb:x', 'nope', 'radarr:a:b', ''])
      expect(parsePermissionKey(key)).toBeNull();
  });
});

describe('hasAccess', () => {
  it('admin : tous les droits ; sans compte : aucun', () => {
    expect(hasAccess({ role: 'admin', permissions: {} }, 'seerr', null, 'write')).toBe(true);
    expect(hasAccess(null, 'seerr', null, 'read')).toBe(false);
  });

  it('l’écriture inclut la lecture, pas l’inverse', () => {
    const subject = user({ seerr: 'write', tmdb: 'read' });
    expect(hasAccess(subject, 'seerr', null, 'read')).toBe(true);
    expect(hasAccess(subject, 'tmdb', null, 'read')).toBe(true);
    expect(hasAccess(subject, 'tmdb', null, 'write')).toBe(false);
    expect(hasAccess(subject, 'bazarr', null, 'read')).toBe(false);
  });

  it('Seerr : la demande inclut la lecture, l’écriture inclut la demande', () => {
    const subject = user({ seerr: 'request' });
    expect(hasAccess(subject, 'seerr', null, 'read')).toBe(true);
    expect(hasAccess(subject, 'seerr', null, 'request')).toBe(true);
    expect(hasAccess(subject, 'seerr', null, 'write')).toBe(false);
    expect(hasAccess(user({ seerr: 'write' }), 'seerr', null, 'request')).toBe(true);
    expect(hasAccess(user({ seerr: 'read' }), 'seerr', null, 'request')).toBe(false);
    expect(accessLevelsFor('seerr')).toEqual(['read', 'request', 'write']);
    expect(accessLevelsFor('prowlarr')).toEqual(['read', 'write']);
  });

  it('Plex/Emby : le suivi personnel est en deçà de la lecture', () => {
    const subject = user({ plex: 'personal' });
    expect(hasAccess(subject, 'plex', null, 'personal')).toBe(true);
    expect(hasAccess(subject, 'plex', null, 'read')).toBe(false);
    expect(hasAccess(subject, 'emby', null, 'personal')).toBe(false);
    expect(hasAccess(user({ emby: 'read' }), 'emby', null, 'personal')).toBe(true);
    expect(hasAccess(user({ plex: 'write' }), 'plex', null, 'personal')).toBe(true);
    expect(accessLevelsFor('plex')).toEqual(['personal', 'read', 'write']);
    expect(accessLevelsFor('emby')).toEqual(['personal', 'read', 'write']);
  });

  it('Audiobookshelf : niveau personnel (« Mon Audiobookshelf »), sans ouvrir ses pages (#619)', () => {
    expect(accessLevelsFor('audiobookshelf')).toEqual(['personal', 'read', 'write']);
    expect(userPermissionsSchema.safeParse({ audiobookshelf: 'personal' }).success).toBe(true);
    expect(pagesAccessLevel('audiobookshelf')).toBe('read');
    const subject = user({ audiobookshelf: 'personal', tracearr: 'read' });
    expect(personalOnMediaServer(subject)).toBe(false);
    expect(hasAccess(subject, 'audiobookshelf', null, 'personal')).toBe(true);
    expect(hasAccess(subject, 'audiobookshelf', null, 'read')).toBe(false);
  });

  it('BookOrbit : niveau personnel (« Mon BookOrbit »), sans ouvrir ses pages (#527)', () => {
    expect(accessLevelsFor('bookorbit')).toEqual(['personal', 'read', 'write']);
    expect(userPermissionsSchema.safeParse({ bookorbit: 'personal' }).success).toBe(true);
    expect(userPermissionsSchema.safeParse({ chaptarr: 'personal' }).success).toBe(false);
    expect(pagesAccessLevel('bookorbit')).toBe('read');
    expect(pagesAccessLevel('plex')).toBe('personal');
    expect(pagesAccessLevel('seerr')).toBe('read');
    // Le niveau personnel sur BookOrbit ne ferme ni Tracearr ni Tautulli.
    const subject = user({ bookorbit: 'personal', tracearr: 'read' });
    expect(personalOnMediaServer(subject)).toBe(false);
    expect(hasAccess(subject, 'tracearr', null, 'read')).toBe(true);
  });

  it('« Personnel » sur un serveur média ferme Tracearr et Tautulli (#418)', () => {
    for (const server of ['plex', 'emby', 'jellyfin']) {
      const subject = user({ [server]: 'personal', tracearr: 'write', tautulli: 'read' });
      expect(hasAccess(subject, 'tracearr', null, 'read')).toBe(false);
      expect(hasAccess(subject, 'tracearr', null, 'write')).toBe(false);
      expect(hasAccess(subject, 'tautulli', null, 'read')).toBe(false);
      expect(hasAccess(subject, server as 'plex', null, 'personal')).toBe(true);
      expect(personalOnMediaServer(subject)).toBe(true);
    }
    const reader = user({ plex: 'read', tracearr: 'read', tautulli: 'read' });
    expect(hasAccess(reader, 'tracearr', null, 'read')).toBe(true);
    expect(hasAccess(reader, 'tautulli', null, 'read')).toBe(true);
    expect(personalOnMediaServer(reader)).toBe(false);
    expect(personalOnMediaServer({ role: 'admin', permissions: { plex: 'personal' } })).toBe(false);
    // Les autres services ne sont pas concernés.
    expect(hasAccess(user({ plex: 'personal', prowlarr: 'read' }), 'prowlarr', null, 'read')).toBe(
      true,
    );
    expect(hasAccess(user({ plex: 'personal', seerr: 'read' }), 'seerr', null, 'read')).toBe(true);
  });

  it('niveaux propres à un service refusés ailleurs', () => {
    expect(userPermissionsSchema.safeParse({ plex: 'personal', seerr: 'request' }).success).toBe(
      true,
    );
    expect(userPermissionsSchema.safeParse({ seerr: 'personal' }).success).toBe(false);
    expect(userPermissionsSchema.safeParse({ 'radarr:films': 'personal' }).success).toBe(false);
    expect(userPermissionsSchema.safeParse({ plex: 'request' }).success).toBe(false);
    expect(userPermissionsSchema.safeParse({ inconnu: 'personal' }).success).toBe(false);
    expect(userPermissionsSchema.safeParse({ inconnu: 'read' }).success).toBe(true);
  });

  it('Radarr/Sonarr : par instance ; sans slug, sur au moins une', () => {
    const subject = user({ 'radarr:films': 'read', 'radarr:4k': 'write' });
    expect(hasAccess(subject, 'radarr', 'films', 'write')).toBe(false);
    expect(hasAccess(subject, 'radarr', '4k', 'write')).toBe(true);
    expect(hasAccess(subject, 'radarr', 'autre', 'read')).toBe(false);
    expect(hasAccess(subject, 'radarr', null, 'write')).toBe(true);
    expect(hasAccess(subject, 'sonarr', null, 'read')).toBe(false);
  });
});

describe('contrats d’administration', () => {
  it('création : e-mail normalisé, rôle et droits par défaut, mot de passe de 8 caractères', () => {
    expect(
      userCreateRequestSchema.parse({ email: ' Bob@Example.COM ', password: 'password' }),
    ).toEqual({
      email: 'bob@example.com',
      displayName: '',
      password: 'password',
      role: 'user',
      permissions: {},
    });
    const short = userCreateRequestSchema.safeParse({ email: 'a@b.co', password: 'short' });
    expect(short.success).toBe(false);
    expect(short.error?.issues[0]?.message).toBe('users.error.password_too_short');
  });

  it('modification : tout est facultatif ; niveau inconnu refusé', () => {
    expect(userUpdateRequestSchema.parse({})).toEqual({});
    expect(userUpdateRequestSchema.safeParse({ permissions: { tmdb: 'admin' } }).success).toBe(
      false,
    );
  });

  it('le niveau « demande » n’existe que pour Seerr', () => {
    expect(userUpdateRequestSchema.safeParse({ permissions: { seerr: 'request' } }).success).toBe(
      true,
    );
    const refused = userUpdateRequestSchema.safeParse({ permissions: { tmdb: 'request' } });
    expect(refused.error?.issues[0]?.message).toBe('users.error.permission_level');
    expect(userUpdateRequestSchema.safeParse({ seerrUserId: null }).success).toBe(true);
    expect(userUpdateRequestSchema.safeParse({ seerrUserId: 0 }).success).toBe(false);
  });
});
