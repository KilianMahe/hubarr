// SPDX-License-Identifier: AGPL-3.0-or-later
// Sections de la page des paramètres (lot 13) : six groupes, une route par
// section (`/admin/settings/<groupe>/<section>`, ou `/admin/settings/<groupe>`
// pour un groupe d'une seule section). Desktop : liste latérale groupée ;
// mobile : `/admin/settings` liste les sections, chacune s'ouvre en page avec
// un retour vers la liste. Les anciennes adresses `#section-<id>` redirigent.

import {
  msDeleteSweep,
  msFindInPage,
  msFolderOpen,
  msGroup,
  msHistory,
  msHourglassTop,
  msLan,
  msLiveTv,
  msMonitorHeart,
  msNotifications,
  msPalette,
  msSchedule,
  msSettingsBackupRestore,
  msSubtitles,
  msTranslate,
  msUpdate,
} from '../../components/symbols';
import type { RouteLocationRaw } from 'vue-router';

export const SETTINGS_SECTIONS = [
  { id: 'services', group: 'services', labelKey: 'admin.nav.services', icon: msLan },
  { id: 'users', group: 'users', labelKey: 'admin.nav.users', icon: msGroup },
  { id: 'display', group: 'interface', labelKey: 'admin.nav.display', icon: msPalette },
  {
    id: 'languages',
    group: 'interface',
    labelKey: 'admin.languages.tab_label',
    icon: msTranslate,
  },
  { id: 'tasks', group: 'automation', labelKey: 'admin.nav.tasks', icon: msSchedule },
  { id: 'stalled', group: 'automation', labelKey: 'admin.nav.stalled', icon: msHourglassTop },
  {
    id: 'playback-alerts',
    group: 'automation',
    labelKey: 'admin.nav.playback_alerts',
    icon: msLiveTv,
  },
  { id: 'cleanup', group: 'automation', labelKey: 'admin.nav.cleanup', icon: msDeleteSweep },
  { id: 'orphans', group: 'automation', labelKey: 'admin.nav.orphans', icon: msFolderOpen },
  {
    id: 'plex-languages',
    group: 'automation',
    labelKey: 'admin.nav.plex_languages',
    icon: msSubtitles,
  },
  {
    id: 'monitoring',
    group: 'automation',
    labelKey: 'admin.nav.monitoring',
    icon: msMonitorHeart,
  },
  {
    id: 'github-releases',
    group: 'automation',
    labelKey: 'admin.nav.github_releases',
    icon: msUpdate,
  },
  {
    id: 'notifications',
    group: 'notifications',
    labelKey: 'admin.nav.notifications',
    icon: msNotifications,
  },
  { id: 'backup', group: 'system', labelKey: 'admin.nav.backup', icon: msSettingsBackupRestore },
  { id: 'audit', group: 'system', labelKey: 'admin.nav.audit', icon: msHistory },
  { id: 'logs', group: 'system', labelKey: 'admin.nav.logs', icon: msFindInPage },
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]['id'];
export type SettingsSectionInfo = (typeof SETTINGS_SECTIONS)[number];

export const SETTINGS_GROUPS = [
  { id: 'services', labelKey: 'admin.nav.group_services' },
  { id: 'users', labelKey: 'admin.nav.users' },
  { id: 'interface', labelKey: 'admin.nav.group_interface' },
  { id: 'automation', labelKey: 'admin.nav.group_automation' },
  { id: 'notifications', labelKey: 'admin.nav.notifications' },
  { id: 'system', labelKey: 'admin.nav.group_system' },
] as const;
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number]['id'];

/** Groupes avec leurs sections, dans l'ordre d'affichage. */
export const SETTINGS_TREE = SETTINGS_GROUPS.map((group) => ({
  ...group,
  sections: SETTINGS_SECTIONS.filter((section) => section.group === group.id),
}));

/** Nom de la route d'une section. */
export const settingsRouteName = (id: SettingsSection) => `settings-${id}`;

/** Lien vers une section des paramètres. */
export const settingsLocation = (id: SettingsSection): RouteLocationRaw => ({
  name: settingsRouteName(id),
});

/** Chemin d'une section, relatif à `admin/settings`. */
export function settingsSectionPath(id: SettingsSection): string {
  const section = settingsSection(id);
  const single = SETTINGS_SECTIONS.filter((item) => item.group === section.group).length === 1;
  return single ? section.group : `${section.group}/${section.id}`;
}

export function settingsSection(id: SettingsSection): SettingsSectionInfo {
  const section = SETTINGS_SECTIONS.find((item) => item.id === id);
  if (section === undefined) throw new Error(`section inconnue : ${id}`);
  return section;
}

export function settingsGroupLabelKey(id: SettingsSection): string {
  const group = settingsSection(id).group;
  return SETTINGS_GROUPS.find((item) => item.id === group)?.labelKey ?? '';
}

/** Ancienne adresse `#section-<id>` → section ; fragment inconnu ou absent → `null`. */
export function sectionFromHash(hash: string): SettingsSection | null {
  if (!hash.startsWith('#section-')) return null;
  const id = hash.slice('#section-'.length);
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.id ?? null;
}
