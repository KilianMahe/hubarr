// SPDX-License-Identifier: AGPL-3.0-or-later
// « Rechercher un réglage » (lot 13C) : index, ancres présentes dans les
// sections, recherche insensible à la casse et aux accents, mise en évidence.

import { DISPLAY_CARDS } from '../src/features/settings/display-section';
import { SETTINGS_SECTIONS } from '../src/features/settings/sections';
import {
  SETTINGS_INDEX,
  SETTING_HIGHLIGHT_MS,
  foldText,
  revealSetting,
  searchSettings,
} from '../src/features/settings/settings-search';
import { flattenMessages, loadMessages } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';

const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {});

/** Sources des composants, pour vérifier que chaque ancre y est posée. */
const SOURCES = Object.values(
  import.meta.glob<string>('../src/features/**/*.vue', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
).join('\n');

beforeAll(async () => {
  await setLocale('fr');
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('index des réglages', () => {
  it('chaque section y figure, chaque ancre est unique', () => {
    const sections = SETTINGS_INDEX.filter((entry) => entry.anchor === null).map((e) => e.section);
    expect(sections).toEqual(SETTINGS_SECTIONS.map((section) => section.id));
    const anchors = SETTINGS_INDEX.flatMap((entry) =>
      entry.anchor === null ? [] : [entry.anchor],
    );
    expect(new Set(anchors).size).toBe(anchors.length);
  });

  it('chaque ancre est posée par un composant (`data-setting`)', () => {
    const displayKeys = new Set<string>(
      DISPLAY_CARDS.flatMap((card) => card.rows.map((r) => r.key)),
    );
    for (const entry of SETTINGS_INDEX) {
      const anchor = entry.anchor;
      if (anchor === null) continue;
      if (displayKeys.has(anchor)) {
        expect(SOURCES).toContain(':data-setting="row.key"');
      } else if (anchor.startsWith('service-')) {
        expect(SOURCES).toContain(':data-setting="`service-${id}`"');
        expect(SOURCES).toContain(':data-setting="`service-${type}`"');
      } else {
        expect(SOURCES, anchor).toContain(`data-setting="${anchor}"`);
      }
    }
  });

  it('titres et aides traduits en français et en anglais', async () => {
    const catalogs = (await Promise.all([loadMessages('fr'), loadMessages('en')])).map(
      flattenMessages,
    );
    for (const entry of SETTINGS_INDEX) {
      for (const key of [entry.titleKey, entry.helpKey]) {
        if (key === undefined) continue;
        for (const catalog of catalogs) expect(catalog.has(key), key).toBe(true);
      }
      expect(entry.titleKey ?? entry.label).toBeTruthy();
    }
  });
});

describe('recherche', () => {
  it('saisie vide : aucun résultat', () => {
    expect(searchSettings('   ', t)).toEqual([]);
  });

  it('insensible à la casse et aux accents', () => {
    expect(foldText('  Thème  SOMBRE ')).toBe('theme sombre');
    const anchors = (query: string) =>
      searchSettings(query, t).flatMap((group) => group.hits.map((hit) => hit.entry.anchor));
    expect(anchors('FUSEAU')).toContain('display_timezone');
    expect(anchors('theme')).toContain('theme');
    expect(anchors('délai')).toEqual(anchors('delai'));
  });

  it('groupé par section, titres correspondants en tête', () => {
    const groups = searchSettings('notif', t);
    // La section Notifications (titre) passe devant les réglages trouvés par leur aide.
    expect(groups[0]?.section).toBe('notifications');
    expect(groups[0]?.label).toBe(t('admin.nav.notifications'));
    expect(groups[0]?.hits[0]?.entry.anchor).toBeNull();
    // À pertinence égale, l'ordre des sections.
    const order = SETTINGS_SECTIONS.map((section) => section.id);
    const sections = searchSettings('fuseau horaire', t).map((group) => group.section);
    expect([...sections].sort((x, y) => order.indexOf(x) - order.indexOf(y))).toEqual(sections);
  });

  it('services par leur nom ; réglage d’un service non configuré écarté', () => {
    const radarr = searchSettings('radarr', t).find((group) => group.section === 'services');
    expect(radarr?.hits[0]?.entry.anchor).toBe('service-radarr');
    const plex = (visible: boolean) =>
      searchSettings(t('users.plex.login_enabled'), t, (entry) =>
        entry.service === 'plex' ? visible : true,
      ).some((group) => group.hits.some((hit) => hit.entry.anchor === 'plex-login'));
    expect(plex(true)).toBe(true);
    expect(plex(false)).toBe(false);
  });

  it('plusieurs mots : tous requis, dans le titre, l’aide ou la section', () => {
    const hits = searchSettings('rafraîchissement qbittorrent', t).flatMap((g) => g.hits);
    expect(hits.map((hit) => hit.entry.anchor)).toEqual(['display_qbit_refresh']);
  });
});

describe('mise en évidence', () => {
  it('attend le réglage, le met en évidence et donne le focus à son contrôle', async () => {
    const reveal = revealSetting('stalled-threshold');
    const field = document.createElement('div');
    field.setAttribute('data-setting', 'stalled-threshold');
    field.innerHTML = '<label>Seuil</label><input type="number" />';
    setTimeout(() => {
      document.body.append(field);
    }, 60);
    expect(await reveal).toBe(true);
    expect(field.hasAttribute('data-setting-highlight')).toBe(true);
    expect(document.activeElement).toBe(field.querySelector('input'));
    await new Promise((resolve) => setTimeout(resolve, SETTING_HIGHLIGHT_MS + 20));
    expect(field.hasAttribute('data-setting-highlight')).toBe(false);
  });

  it('réglage absent : abandon après le délai', async () => {
    expect(await revealSetting('inconnu', document, 120)).toBe(false);
  });
});
