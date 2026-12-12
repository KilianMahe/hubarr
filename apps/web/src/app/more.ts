// SPDX-License-Identifier: AGPL-3.0-or-later
// Contenu de la page Plus du mobile (design/cinema/DESIGN.md §3,
// `captures/B2-Menu-Complet-*.png`, `B2-Menu-Minimal-*.png`), tiré des entrées
// de la barre latérale (`buildDrawerSections`) :
// - BIBLIOTHÈQUES : Films, Séries, Musique, Livres, Audible (une ligne par instance),
//   Maintenance pour les admins ;
// - PIPELINE : Téléchargements, Indexeurs, Sous-titres, Activité ;
// - INFRASTRUCTURE : TrueNAS, Glances, Hôte et Services (admins) ;
// - EXPLORER : Découvrir, Demandes, Résumé hebdo (Accueil et Calendrier sont
//   dans le dock).
// Une section vide disparaît. Les services non activés, masqués du menu, sont
// comptés pour la note des admins.

import type { BootstrapServices, ServiceId } from '@hubarr/shared';
import { buildDrawerSections, type DrawerServiceSection } from './drawer';
import { isConfigured, SERVICE_PAGES } from './services';

/** Entrées d'Explorer, dans l'ordre de la maquette. */
const EXPLORE_ORDER = ['tmdb', 'seerr', 'weekly-digest'];

export function buildMoreSections(
  services: BootstrapServices,
  options: { admin?: boolean } = {},
): DrawerServiceSection[] {
  const drawer = buildDrawerSections(services, options);
  const byTitle = (key: string) => drawer.find((section) => section.titleKey === key)?.items ?? [];
  const head = drawer.find((section) => section.titleKey === null)?.items ?? [];
  const explore = EXPLORE_ORDER.flatMap((key) => head.filter((item) => item.key === key));
  const sections: DrawerServiceSection[] = [
    { titleKey: 'sidebar.section.library', items: byTitle('sidebar.section.library') },
    { titleKey: 'sidebar.section.pipeline', items: byTitle('sidebar.section.pipeline') },
    {
      titleKey: 'sidebar.section.infrastructure',
      items: byTitle('sidebar.section.infrastructure'),
    },
    { titleKey: 'sidebar.section.explore', items: explore },
  ];
  return sections.filter((section) => section.items.length > 0);
}

/** Nombre de services à pages qui ne sont pas activés (absents du menu). */
export function hiddenServiceCount(services: BootstrapServices): number {
  return (Object.keys(SERVICE_PAGES) as ServiceId[]).filter((id) => !isConfigured(services, id))
    .length;
}
