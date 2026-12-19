// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Activité unique (lot 9 de la refonte Cinéma) : onglets selon les
// sources configurées et les droits du compte, onglet d'une route, barre
// d'onglets mobile, redirection des anciennes adresses de Tracearr, de
// Tautulli, de Plex, d'Emby et de Jellyfin ; onglet « Mon BookOrbit » (#527).

import {
  hasAccess,
  type AccessLevel,
  type BootstrapServices,
  type ServiceId,
  type UserPermissions,
} from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router';
import { buildDrawerSections } from '../src/app/drawer';
import { visibleRouteTabs } from '../src/app/home-tabs';
import { routes as appRoutes } from '../src/app/router';
import { resolveServiceAccess } from '../src/app/router/guards';
import {
  ACTIVITY_ROUTES,
  ACTIVITY_SECTIONS,
  ACTIVITY_TABS,
  SERVER_USER_ROUTE,
  TRACEARR_USER_ROUTE,
  activitySectionOf,
  activitySections,
  activityVisible,
  hasActivitySource,
  sectionLabelKey,
} from '../src/features/activity/activity-nav';
import { ACTIVITY_REDIRECTS } from '../src/features/activity/activity-redirects';

/**
 * Services configurés ; BookOrbit ou Audiobookshelf parmi eux : « Mon
 * BookOrbit » ou « Mon Audiobookshelf » proposé (clé enregistrée).
 */
function services(...ids: ServiceId[]): BootstrapServices {
  return {
    states: Object.fromEntries(ids.map((id) => [id, { configured: true }])),
    instances: { radarr: [], sonarr: [] },
    sidebar: {},
    myBookorbit: ids.includes('bookorbit'),
    myAudiobookshelf: ids.includes('audiobookshelf'),
  } as unknown as BootstrapServices;
}
/** Compte : admin, même niveau sur chaque source (`level`), ou droits précis. */
const viewer = (
  ids: ServiceId[],
  isAdmin: boolean,
  level: AccessLevel | UserPermissions = 'read',
) => {
  const permissions: UserPermissions =
    typeof level === 'string' ? Object.fromEntries(ids.map((id) => [id, level])) : level;
  const subject = { role: isAdmin ? ('admin' as const) : ('user' as const), permissions };
  return {
    services: services(...ids),
    isAdmin,
    can: (service: ServiceId, slug: string | null, wanted: AccessLevel) =>
      hasAccess(subject, service, slug, wanted),
  };
};

describe('onglets', () => {
  it('toutes les sources, admin : tous les onglets, dans l’ordre', () => {
    expect(
      activitySections(
        viewer(
          ['tracearr', 'tautulli', 'plex', 'emby', 'jellyfin', 'bookorbit', 'audiobookshelf'],
          true,
        ),
      ),
    ).toEqual([...ACTIVITY_SECTIONS]);
  });

  it('« Mon Plex / Emby / Jellyfin / BookOrbit / Audiobookshelf » juste après « En cours » (#490, #527, #619)', () => {
    expect([...ACTIVITY_SECTIONS]).toEqual([
      'summary',
      'now',
      'mine-plex',
      'mine-emby',
      'mine-jellyfin',
      'mine-bookorbit',
      'mine-audiobookshelf',
      'stats',
      'history',
      'users',
      'compare',
      'tautulli',
    ]);
  });

  it('« Mon Audiobookshelf » : seulement avec la clé personnelle, page avec cet onglet seul (#619)', () => {
    const personal = viewer(['audiobookshelf'], false, 'personal');
    expect(activitySections(personal)).toEqual(['mine-audiobookshelf']);
    expect(activityVisible(personal)).toBe(true);
    expect(hasActivitySource(personal.services)).toBe(true);
    const noKey = { ...personal, services: { ...personal.services, myAudiobookshelf: false } };
    expect(activitySections(noKey)).toEqual([]);
    expect(hasActivitySource(noKey.services)).toBe(false);
    expect(sectionLabelKey('mine-audiobookshelf')).toBe('activity.nav.mine_audiobookshelf');
    expect(ACTIVITY_ROUTES['mine-audiobookshelf'].path).toBe('activite/mon-audiobookshelf');
  });

  it('« Mon BookOrbit » : seulement avec la clé personnelle, page avec cet onglet seul (#527)', () => {
    // Indicateur du serveur : BookOrbit actif, niveau personnel au moins, clé enregistrée.
    const personal = viewer(['bookorbit'], false, 'personal');
    expect(activitySections(personal)).toEqual(['mine-bookorbit']);
    expect(activityVisible(personal)).toBe(true);
    expect(hasActivitySource(personal.services)).toBe(true);
    // BookOrbit lisible, mais sans clé : ni onglet, ni page.
    const noKey = { ...personal, services: { ...personal.services, myBookorbit: false } };
    expect(activitySections(noKey)).toEqual([]);
    expect(hasActivitySource(noKey.services)).toBe(false);
    expect(activitySections(viewer(['tracearr', 'plex', 'bookorbit'], false))).toEqual([
      'summary',
      'now',
      'mine-plex',
      'mine-bookorbit',
      'stats',
      'history',
      'compare',
    ]);
    expect(activitySectionOf('activity-mine-bookorbit')).toBe('mine-bookorbit');
    expect(ACTIVITY_ROUTES['mine-bookorbit'].path).toBe('activite/mon-bookorbit');
    expect(sectionLabelKey('mine-bookorbit')).toBe('activity.nav.mine_bookorbit');
  });

  it('Plex seul, lecteur : onglets communs et « Mon Plex », ni Utilisateurs ni Tautulli', () => {
    expect(activitySections(viewer(['plex'], false))).toEqual([
      'summary',
      'now',
      'mine-plex',
      'stats',
      'history',
    ]);
  });

  it('Plex seul, admin ou écriture : Utilisateurs en plus', () => {
    expect(activitySections(viewer(['plex'], true))).toContain('users');
    expect(activitySections(viewer(['plex'], false, 'write'))).toContain('users');
  });

  it('niveau personnel : « Mon Plex » / « Mon Emby » seuls', () => {
    expect(
      activitySections(
        viewer(['plex', 'emby', 'tracearr'], false, { plex: 'personal', emby: 'personal' }),
      ),
    ).toEqual(['mine-plex', 'mine-emby']);
  });

  it('niveau personnel : Tracearr et Tautulli ignorés, même en écriture (#418)', () => {
    const ids: ServiceId[] = ['plex', 'tracearr', 'tautulli'];
    expect(
      activitySections(
        viewer(ids, false, { plex: 'personal', tracearr: 'write', tautulli: 'read' }),
      ),
    ).toEqual(['mine-plex']);
    // « Personnel » sur Emby ferme aussi Tracearr, Plex restant lisible.
    expect(
      activitySections(
        viewer([...ids, 'emby'], false, { plex: 'read', emby: 'personal', tracearr: 'read' }),
      ),
    ).toEqual(['summary', 'now', 'mine-plex', 'mine-emby', 'stats', 'history']);
  });

  it('Emby ou Jellyfin seul : ni résumé, ni statistiques, ni historique', () => {
    expect(activitySections(viewer(['jellyfin'], false))).toEqual(['now', 'mine-jellyfin']);
  });

  it('Tracearr seul : Comparaison pour tout lecteur, Utilisateurs à l’écriture (#418)', () => {
    expect(activitySections(viewer(['tracearr'], false))).toEqual([
      'summary',
      'now',
      'stats',
      'history',
      'compare',
    ]);
    expect(activitySections(viewer(['tracearr'], false, 'write'))).toEqual([
      'summary',
      'now',
      'stats',
      'history',
      'users',
      'compare',
    ]);
  });

  it('aucune source : pas de page', () => {
    expect(activityVisible(viewer([], true))).toBe(false);
  });

  it('libellés : « Mon Plex » au nom du serveur, sinon l’onglet', () => {
    expect(sectionLabelKey('mine-plex')).toBe('media_server.nav.mine_plex');
    expect(sectionLabelKey('stats')).toBe('activity.nav.stats');
  });

  it('onglet d’une route : les fiches utilisateur relèvent de « Utilisateurs »', () => {
    expect(activitySectionOf('activity')).toBe('summary');
    expect(activitySectionOf('activity-mine-emby')).toBe('mine-emby');
    expect(activitySectionOf(TRACEARR_USER_ROUTE.name)).toBe('users');
    expect(activitySectionOf(SERVER_USER_ROUTE.name)).toBe('users');
    expect(activitySectionOf('dashboard')).toBeNull();
  });

  it('onglets sous le titre (mobile) : un seul onglet, pas de rangée', () => {
    const shown = (v: ReturnType<typeof viewer>) =>
      visibleRouteTabs(ACTIVITY_TABS, v).map((item) => item.to.name);
    expect(shown(viewer(['plex'], false, 'personal'))).toEqual([]);
    expect(
      shown(viewer(['plex', 'tracearr'], false, { plex: 'personal', tracearr: 'read' })),
    ).toEqual([]);
    expect(shown(viewer(['emby'], false))).toEqual(['activity-now', 'activity-mine-emby']);
  });
});

describe('anciennes adresses', () => {
  const page = { template: '<div />' };
  const routes: RouteRecordRaw[] = [
    ...ACTIVITY_SECTIONS.map((section) => ({ ...ACTIVITY_ROUTES[section], component: page })),
    { ...TRACEARR_USER_ROUTE, component: page },
    { ...SERVER_USER_ROUTE, component: page },
    ...ACTIVITY_REDIRECTS,
  ].map((route) => ({ ...route, path: `/${route.path}` }));
  const router = createRouter({ history: createMemoryHistory(), routes });
  const resolve = async (path: string) => {
    await router.push(path);
    const { name, params, query } = router.currentRoute.value;
    return { name, params, query };
  };

  it.each([
    ['/tracearr', 'activity'],
    ['/tracearr/en-cours', 'activity-now'],
    ['/tracearr/statistiques', 'activity-stats'],
    ['/tracearr/historique', 'activity-history'],
    ['/tracearr/utilisateurs', 'activity-users'],
    ['/tracearr/comparaison', 'activity-compare'],
    ['/tautulli', 'activity-tautulli'],
    ['/tautulli/statistiques', 'activity-tautulli'],
    ['/plex', 'activity'],
    ['/plex/moi', 'activity-mine-plex'],
    ['/emby', 'activity'],
    ['/emby/en-cours', 'activity-now'],
    ['/jellyfin/moi', 'activity-mine-jellyfin'],
    ['/plex/utilisateurs', 'activity-users'],
    ['/emby/suivi', 'activity-users'],
  ])('%s → %s', async (path, name) => {
    expect((await resolve(path)).name).toBe(name);
  });

  it('fiches utilisateur : paramètres repris', async () => {
    expect(await resolve('/tracearr/utilisateurs/abc')).toMatchObject({
      name: TRACEARR_USER_ROUTE.name,
      params: { key: 'abc' },
    });
    expect(await resolve('/plex/utilisateurs/42')).toMatchObject({
      name: SERVER_USER_ROUTE.name,
      params: { service: 'plex', user: '42' },
    });
    expect(await resolve('/jellyfin/suivi/7')).toMatchObject({
      name: SERVER_USER_ROUTE.name,
      params: { service: 'jellyfin', user: '7' },
    });
  });

  it('paramètres de requête gardés ; anciens noms de route encore valables', async () => {
    expect(await resolve('/tracearr/historique?x=1')).toMatchObject({ query: { x: '1' } });
    expect(router.resolve({ name: 'plex' }).fullPath).toBe('/plex');
    expect(router.hasRoute('tautulli-stats')).toBe(true);
  });
});

describe('« Mon BookOrbit » sans les pages de BookOrbit (#527)', () => {
  // Compte au niveau personnel sur BookOrbit seul, clé enregistrée : BookOrbit
  // n'est pas « configuré » pour lui (pas de Livres ni de Demandes), mais la
  // page Activité s'ouvre sur « Mon BookOrbit ».
  const only = (myBookorbit: boolean): BootstrapServices => ({
    states: { bookorbit: { configured: false, disabled: false } },
    instances: { radarr: [], sonarr: [] },
    sidebar: {},
    bookorbitPersonal: true,
    myBookorbit,
  });
  const keys = (services: BootstrapServices) =>
    buildDrawerSections(services).flatMap((section) => section.items.map((item) => item.key));
  const router = createRouter({ history: createMemoryHistory(), routes: appRoutes });
  const user = { isAdmin: false, services: only(true) };

  it('menu : Activité, ni Livres ni Demandes ; rien sans la clé', () => {
    expect(keys(only(true))).toContain('activity');
    expect(keys(only(true))).not.toContain('bookorbit');
    expect(keys(only(true))).not.toContain('bookorbit-requests');
    expect(keys(only(false))).not.toContain('activity');
  });

  it('garde : la page Activité s’ouvre, pas la page BookOrbit', () => {
    expect(resolveServiceAccess(router.resolve('/activite/mon-bookorbit'), user)).toBe(true);
    expect(
      resolveServiceAccess(router.resolve('/activite/mon-bookorbit'), {
        ...user,
        services: only(false),
      }),
    ).toMatchObject({ to: { name: 'home' } });
    expect(resolveServiceAccess(router.resolve('/livres/bookorbit'), user)).toMatchObject({
      to: { name: 'home' },
    });
  });
});
