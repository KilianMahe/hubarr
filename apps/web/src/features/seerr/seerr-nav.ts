// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets de Seerr (sous le titre sur mobile, P5b.4, D131) : demandes et utilisateurs. Les
// réglages et le système s'ouvrent depuis les paramètres de Hubarr (P5c.4, D140).
// Sans l'onglet des utilisateurs (non admin), les onglets n'ont plus d'objet.

import { msConfirmationNumber, msGroup } from '../../components/symbols';
import type { RouteTab } from '../../app/navigation';

const name = (value: unknown) => (typeof value === 'string' ? value : '');

export const SEERR_ROUTE_TABS: RouteTab[] = [
  { labelKey: 'jellyseerr.nav.requests', icon: msConfirmationNumber, to: { name: 'seerr' } },
  {
    labelKey: 'jellyseerr.nav.users',
    icon: msGroup,
    to: { name: 'seerr-users' },
    matches: (route) => name(route.name) === 'seerr-user',
    // Gestion des utilisateurs de Seerr : admins de Hubarr seulement.
    visible: ({ isAdmin }) => isAdmin,
  },
];
