// SPDX-License-Identifier: AGPL-3.0-or-later
// « Rechercher un réglage » (lot 13C, design/cinema/DESIGN.md §4 Paramètres) :
// index des réglages de chaque section, déclaré ici à côté de
// `SETTINGS_SECTIONS` (source unique, jamais extrait du DOM). Chaque entrée
// porte une ancre : l'élément du réglage a l'attribut `data-setting="<ancre>"`
// (test `settings-search.test.ts`). Choisir un résultat ouvre la section avec
// `?reglage=<ancre>` ; la page fait défiler jusqu'au réglage, le met en
// évidence et donne le focus à son contrôle (`revealSetting`).

import {
  DISPLAY_OPTIONS,
  DOCK_MAX_ENTRIES,
  SETTINGS_SERVICE_GROUPS,
  type DisplayOptionSpec,
  type ServiceId,
} from '@hubarr/shared';
import { serviceLabel } from '../../app/services';
import { DISPLAY_CARDS, REFRESH_SERVICE } from './display-section';
import { SETTINGS_SECTIONS, settingsGroupLabelKey, type SettingsSection } from './sections';

/** Paramètre de requête qui désigne le réglage à montrer. */
export const SETTING_QUERY = 'reglage';
/** Attribut qui marque l'élément d'un réglage. */
export const SETTING_ATTRIBUTE = 'data-setting';

export interface SettingEntry {
  /** Ancre (`data-setting`) ; `null` : la section elle-même. */
  anchor: string | null;
  section: SettingsSection;
  /** Titre : clé i18n, ou libellé fixe (nom d'un service). */
  titleKey?: string;
  label?: string;
  helpKey?: string;
  helpParams?: Record<string, unknown>;
  /** Réglage affiché seulement si ce service est configuré. */
  service?: ServiceId;
}

type Fields = readonly (readonly [anchor: string, titleKey: string, helpKey?: string])[];

const fields = (section: SettingsSection, list: Fields): SettingEntry[] =>
  list.map(([anchor, titleKey, helpKey]) => ({
    anchor,
    section,
    titleKey,
    ...(helpKey === undefined ? {} : { helpKey }),
  }));

/** Une entrée par service, vers sa carte de « Services externes ». */
const serviceEntries: SettingEntry[] = SETTINGS_SERVICE_GROUPS.flatMap((group) =>
  group.ids.map((id) => ({
    anchor: `service-${id}`,
    section: 'services' as const,
    label: serviceLabel(id),
    helpKey: `admin.services.subtitle.${id === 'seerr' ? 'jellyseerr' : id}`,
  })),
);

/** Lignes de préférences d'Affichage, d'après `DISPLAY_CARDS`. */
const displayEntries: SettingEntry[] = DISPLAY_CARDS.flatMap((card) =>
  card.rows.flatMap((row) => {
    const spec: DisplayOptionSpec = DISPLAY_OPTIONS[row.key];
    const helpKey = row.key === 'display_timezone' ? 'admin.display.timezone.help' : spec.helpKey;
    const service = REFRESH_SERVICE[row.key];
    const entry: SettingEntry = {
      anchor: row.key,
      section: 'display',
      titleKey: spec.labelKey,
      ...(helpKey === undefined ? {} : { helpKey }),
      ...(service === undefined ? {} : { service }),
    };
    // Le thème s'affiche juste après la page d'accueil.
    return row.key === 'display_home_page'
      ? [
          entry,
          {
            anchor: 'theme',
            section: 'display' as const,
            titleKey: 'admin.display.theme.label',
            helpKey: 'admin.display.theme.help',
          },
        ]
      : [entry];
  }),
);

/** Index complet : les sections, puis leurs réglages. */
export const SETTINGS_INDEX: readonly SettingEntry[] = [
  ...SETTINGS_SECTIONS.map((section) => ({
    anchor: null,
    section: section.id,
    titleKey: section.labelKey,
  })),
  ...serviceEntries,
  {
    anchor: 'service-audiobooks',
    section: 'services',
    titleKey: 'admin.audiobooks.title',
    helpKey: 'admin.audiobooks.subtitle',
  },
  {
    anchor: 'plex-login',
    section: 'users',
    titleKey: 'users.plex.login_enabled',
    helpKey: 'users.plex.login_enabled_hint',
    service: 'plex',
  },
  ...displayEntries,
  ...fields('display', [
    ['sidebar', 'admin.display.sidebar.title', 'admin.display.sidebar.mobile_description'],
    [
      'dashboard-layout',
      'admin.display.dashboard_layout.title',
      'admin.display.dashboard_layout.description',
    ],
    ['display-reset', 'admin.backup.reset.title', 'admin.backup.reset.subtitle'],
  ]),
  {
    anchor: 'dock',
    section: 'display',
    titleKey: 'profile.dock.title',
    helpKey: 'profile.dock.hint',
    helpParams: { max: DOCK_MAX_ENTRIES },
  },
  ...fields('languages', [
    ['hubarr-ui', 'admin.languages.hubarr_ui_label', 'admin.languages.hubarr_ui_help'],
    [
      'hubarr-metadata',
      'admin.languages.hubarr_metadata_label',
      'admin.languages.hubarr_metadata_help',
    ],
    ['services-languages', 'admin.languages.services_section'],
  ]),
  ...fields('stalled', [
    ['stalled-threshold', 'admin.stalled.threshold', 'admin.stalled.threshold_hint'],
    ['stalled-auto', 'admin.stalled.auto_action', 'admin.stalled.auto_action_hint'],
  ]),
  ...fields('playback-alerts', [
    [
      'playback-transcodes',
      'admin.playback_alerts.transcodes',
      'admin.playback_alerts.transcodes_hint',
    ],
    [
      'playback-bandwidth',
      'admin.playback_alerts.bandwidth',
      'admin.playback_alerts.bandwidth_hint',
    ],
    [
      'playback-4k',
      'admin.playback_alerts.transcode_4k',
      'admin.playback_alerts.transcode_4k_hint',
    ],
  ]),
  ...fields('cleanup', [
    ['cleanup-rules', 'cleanup.settings.rules'],
    ['cleanup-protect', 'cleanup.settings.protect'],
  ]),
  ...fields('orphans', [['orphans-mappings', 'orphans.settings.mappings']]),
  ...fields('plex-languages', [
    ['plex-languages-enabled', 'admin.plex_languages.enabled'],
    [
      'plex-languages-subtitles',
      'admin.plex_languages.subtitles',
      'admin.plex_languages.subtitles_hint',
    ],
    [
      'plex-languages-new-episodes',
      'admin.plex_languages.new_episodes',
      'admin.plex_languages.new_episodes_hint',
    ],
    ['plex-languages-notify', 'admin.plex_languages.notify', 'admin.plex_languages.notify_hint'],
  ]),
  ...fields('monitoring', [
    ['monitoring-interval', 'monitoring.settings.interval', 'monitoring.settings.interval_hint'],
    [
      'monitoring-down-after',
      'monitoring.settings.down_after',
      'monitoring.settings.down_after_hint',
    ],
    [
      'monitoring-storage-alert',
      'monitoring.settings.storage_alert',
      'monitoring.settings.storage_alert_hint',
    ],
    ['monitoring-github', 'monitoring.settings.github', 'monitoring.settings.github_hint'],
  ]),
  ...fields('github-releases', [
    ['github-releases-repos', 'admin.github_releases.repos_title'],
    [
      'github-releases-token',
      'admin.github_releases.token_label',
      'admin.github_releases.token_hint',
    ],
  ]),
  ...fields('notifications', [
    ['notifications-channels', 'admin.notifications.channels_title'],
    [
      'notifications-public-url',
      'admin.notifications.public_url',
      'admin.notifications.public_url_hint',
    ],
    [
      'notifications-digest',
      'admin.notifications.digest.title',
      'admin.notifications.digest.description',
    ],
    ['notifications-log', 'admin.notifications.log_title'],
  ]),
  ...fields('backup', [
    ['backup-export', 'admin.backup.export.title'],
    ['backup-import', 'admin.backup.import.title', 'admin.backup.import.subtitle'],
  ]),
  ...fields('audit', [
    ['audit-retention', 'admin.audit.retention.label', 'admin.audit.retention.hint'],
  ]),
  ...fields('logs', [['logs-auto-refresh', 'admin.logs.auto_refresh']]),
];

/** Texte comparable : minuscules, sans accents ni espaces superflus. */
export function foldText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export interface SettingHit {
  entry: SettingEntry;
  title: string;
  help: string | undefined;
  /** Libellé de la section (sous-titre du résultat). */
  sectionLabel: string;
}

export interface SettingResultGroup {
  section: SettingsSection;
  label: string;
  hits: SettingHit[];
}

type Translate = (key: string, params?: Record<string, unknown>) => string;

/**
 * Résultats d'une saisie, groupés par section, les plus pertinentes d'abord :
 * chaque mot doit figurer dans le titre, l'aide ou le nom de la section
 * (insensible à la casse et aux accents) ; les réglages dont le titre
 * correspond passent devant. `visible` écarte les réglages d'un service non
 * configuré. Saisie vide : aucun résultat.
 */
export function searchSettings(
  query: string,
  t: Translate,
  visible: (entry: SettingEntry) => boolean = () => true,
): SettingResultGroup[] {
  const words = foldText(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const groups = new Map<SettingsSection, SettingResultGroup>();
  for (const section of SETTINGS_SECTIONS) {
    groups.set(section.id, { section: section.id, label: t(section.labelKey), hits: [] });
  }
  const scored: { hit: SettingHit; score: number; order: number }[] = [];
  SETTINGS_INDEX.forEach((entry, order) => {
    if (!visible(entry)) return;
    const group = groups.get(entry.section);
    if (group === undefined) return;
    const title = entry.label ?? t(entry.titleKey ?? '');
    const help = entry.helpKey === undefined ? undefined : t(entry.helpKey, entry.helpParams);
    const folded = foldText(title);
    const haystack = foldText(
      [title, help ?? '', group.label, t(settingsGroupLabelKey(entry.section))].join(' '),
    );
    if (!words.every((word) => haystack.includes(word))) return;
    const score =
      (entry.anchor === null ? 0 : 1) + (words.every((word) => folded.includes(word)) ? 0 : 2);
    scored.push({ hit: { entry, title, help, sectionLabel: group.label }, score, order });
  });
  scored.sort((a, b) => a.score - b.score || a.order - b.order);
  for (const { hit } of scored) groups.get(hit.entry.section)?.hits.push(hit);
  // Groupes dans l'ordre de leur meilleur résultat (tri stable : à égalité,
  // l'ordre des sections).
  const best = new Map<SettingsSection, number>();
  for (const { hit, score } of scored) {
    if (!best.has(hit.entry.section)) best.set(hit.entry.section, score);
  }
  return [...groups.values()]
    .filter((group) => group.hits.length > 0)
    .sort((a, b) => (best.get(a.section) ?? 0) - (best.get(b.section) ?? 0));
}

/** Délai de la mise en évidence d'un réglage atteint par la recherche. */
export const SETTING_HIGHLIGHT_MS = 2000;
// Attribut plutôt que classe : Vue réécrit `class` à chaque rendu du composant.
const HIGHLIGHT_ATTRIBUTE = 'data-setting-highlight';
const FOCUSABLE =
  'input:not([type="hidden"]):not([disabled]), select, textarea, button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Fait défiler jusqu'au réglage `anchor`, le met en évidence et donne le focus
 * à son premier contrôle. Attend qu'il soit rendu (données chargées), au plus
 * `timeoutMs` ; `false` si l'élément n'est jamais apparu.
 */
export async function revealSetting(
  anchor: string,
  root: ParentNode = document,
  timeoutMs = 3000,
): Promise<boolean> {
  const selector = `[${SETTING_ATTRIBUTE}="${CSS.escape(anchor)}"]`;
  const deadline = Date.now() + timeoutMs;
  let element = root.querySelector<HTMLElement>(selector);
  while (element === null && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    element = root.querySelector<HTMLElement>(selector);
  }
  if (element === null) return false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  element.setAttribute(HIGHLIGHT_ATTRIBUTE, '');
  setTimeout(() => {
    element.removeAttribute(HIGHLIGHT_ATTRIBUTE);
  }, SETTING_HIGHLIGHT_MS);
  const control = element.matches(FOCUSABLE)
    ? element
    : element.querySelector<HTMLElement>(FOCUSABLE);
  control?.focus({ preventScroll: true });
  return true;
}
