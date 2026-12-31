// SPDX-License-Identifier: AGPL-3.0-or-later
// Contenu de la page Plus du mobile (design/cinema/DESIGN.md §3,
// `captures/B2-Menu-Complet-*.png`, `B2-Menu-Minimal-*.png`), tiré des entrées
// du menu du compte (`accountDrawerSections`), dans le même ordre que la barre
// latérale du PC (#557) :
// - EXPLORER, en tête comme la tête du menu : Découvrir, Résumé hebdo, Demandes
//   (Accueil et Calendrier sont dans le dock) ;
// - BIBLIOTHÈQUES : Films, Séries, Musique, Livres, Audible (une ligne par instance),
//   Maintenance pour les admins ;
// - PIPELINE : Téléchargements, Indexeurs, Sous-titres, Activité ;
// - INFRASTRUCTURE : TrueNAS, Glances, Carte graphique, Hôte et Services (admins).
// Le menu du compte (préférence `sidebar`, ticket #408) s'applique comme sur
// PC : sections dans l'ordre choisi, entrées réordonnées, sections et entrées
// masquées retirées. Une section vide disparaît. Les services non activés,
// masqués du menu, sont comptés pour la note des admins.

import {
  DEFAULT_SIDEBAR_LAYOUT,
  type BootstrapServices,
  type ServiceId,
  type SidebarLayout,
} from '@hubarr/shared';
import { accountDrawerSections, SIDEBAR_HOME_KEY, type DrawerServiceSection } from './drawer';
import { isConfigured, SERVICE_PAGES } from './services';

/** Entrées de la tête du menu qui sont dans le dock par défaut, pas dans Plus. */
const IN_DOCK = new Set([SIDEBAR_HOME_KEY, 'calendar']);

export function buildMoreSections(
  services: BootstrapServices,
  options: { admin?: boolean; layout?: SidebarLayout } = {},
): DrawerServiceSection[] {
  const layout = options.layout ?? DEFAULT_SIDEBAR_LAYOUT;
  return accountDrawerSections(services, layout, options)
    .map((section) =>
      section.id === 'head'
        ? {
            titleKey: 'sidebar.section.explore',
            items: section.items.filter((item) => !IN_DOCK.has(item.key)),
          }
        : { titleKey: section.titleKey, items: section.items },
    )
    .filter((section) => section.items.length > 0);
}

/** Nombre de services à pages qui ne sont pas activés (absents du menu). */
export function hiddenServiceCount(services: BootstrapServices): number {
  return (Object.keys(SERVICE_PAGES) as ServiceId[]).filter((id) => !isConfigured(services, id))
    .length;
}
