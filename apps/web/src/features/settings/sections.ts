// SPDX-License-Identifier: AGPL-3.0-or-later
// Sections (onglets) de la page des paramètres et ancre correspondante.
// Pas de section « Mises à jour ». Les journaux de l'application sont une
// section (lot 9) ; l'adresse `admin/logs` y redirige. Sur mobile, les sections sont dans la barre
// basse (`SETTINGS_BOTTOM_NAV`, `meta.bottomNav` de la route).

import {
  msFindInPage,
  msGroup,
  msInfo,
  msLan,
  msPalette,
  msSchedule,
  msSettings,
  msSettingsBackupRestore,
  msTranslate,
} from '../../components/symbols';
import type { RouteLocationNormalizedLoaded } from 'vue-router';
import type { BottomNavItem } from '../../app/navigation';

export const SETTINGS_SECTIONS = [
  { id: 'services', labelKey: 'admin.nav.services', icon: msLan },
  { id: 'users', labelKey: 'admin.nav.users', icon: msGroup },
  { id: 'display', labelKey: 'admin.nav.display', icon: msPalette },
  { id: 'languages', labelKey: 'admin.languages.tab_label', icon: msTranslate },
  { id: 'tasks', labelKey: 'admin.nav.tasks', icon: msSchedule },
  { id: 'backup', labelKey: 'admin.nav.backup', icon: msSettingsBackupRestore },
  { id: 'logs', labelKey: 'admin.nav.logs', icon: msFindInPage },
  { id: 'about', labelKey: 'admin.nav.about', icon: msInfo },
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]['id'];

/** `#section-<id>` → section ; inconnue ou absente → services. */
export function sectionFromHash(hash: string): SettingsSection {
  const id = hash.replace(/^#section-/, '');
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.id ?? 'services';
}

/** Section des paramètres affichée par la route (libellé du titre de la barre du haut). */
export function settingsSectionLabelKey(hash: string): string {
  const id = sectionFromHash(hash);
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.labelKey ?? '';
}

/**
 * Regroupement des sections dans la barre basse (mobile) : huit onglets y
 * seraient trop serrés. Une section seule est un onglet direct ; un groupe
 * ouvre la liste de ses sections. Le menu latéral (desktop) les liste toutes.
 */
const BOTTOM_NAV_GROUPS: {
  /** `data-test="tab-group-<id>"` d'un groupe. */
  id: string;
  labelKey: string;
  icon: string;
  sections: readonly SettingsSection[];
}[] = [
  { id: 'services', labelKey: 'admin.nav.services', icon: msLan, sections: ['services'] },
  { id: 'users', labelKey: 'admin.nav.users', icon: msGroup, sections: ['users'] },
  {
    id: 'interface',
    labelKey: 'admin.nav.group_interface',
    icon: msPalette,
    sections: ['display', 'languages'],
  },
  {
    id: 'system',
    labelKey: 'admin.nav.group_system',
    icon: msSettings,
    sections: ['tasks', 'backup', 'logs', 'about'],
  },
];

const sectionTo = (id: SettingsSection) => ({ name: 'settings', hash: `#section-${id}` });
// Sans fragment (ou fragment inconnu), la page affiche « Services ».
const onSection = (id: SettingsSection) => (route: RouteLocationNormalizedLoaded) =>
  route.name === 'settings' && sectionFromHash(route.hash) === id;

function sectionOf(id: SettingsSection) {
  const section = SETTINGS_SECTIONS.find((item) => item.id === id);
  if (section === undefined) throw new Error(`section inconnue : ${id}`);
  return section;
}

/** Barre basse de la page des paramètres (mobile). */
export const SETTINGS_BOTTOM_NAV: BottomNavItem[] = BOTTOM_NAV_GROUPS.map((group) => {
  const [first] = group.sections;
  if (first === undefined) throw new Error(`groupe vide : ${group.labelKey}`);
  if (group.sections.length === 1) {
    return {
      labelKey: group.labelKey,
      icon: group.icon,
      to: sectionTo(first),
      replace: true,
      testId: `tab-${first}`,
      matches: onSection(first),
    };
  }
  return {
    labelKey: group.labelKey,
    icon: group.icon,
    to: sectionTo(first),
    testId: `tab-group-${group.id}`,
    menu: group.sections.map((id) => {
      const section = sectionOf(id);
      return {
        id: `settings-${id}`,
        labelKey: section.labelKey,
        icon: section.icon,
        to: sectionTo(id),
        replace: true,
        testId: `tab-${id}`,
        active: onSection(id),
      };
    }),
  };
});
