// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Fichiers orphelins (lot 16) : filtres, totaux, actions proposées ;
// écran monté (indicateurs, liste, ignorer une entrée, serveur sans
// correspondance), section des réglages, entrée du menu ; import des fichiers
// identifiés par Lidarr (lot 35d) ou Chaptarr (lot 36d).

import type { OrphanEntry, OrphanResponse, OrphanResult } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { setLocale } from '../src/app/plugins/i18n';
import {
  HIDDEN_KINDS_KEY,
  bookFileLabel,
  entryActions,
  filterEntries,
  musicFileLabel,
  isWithin,
  totalBytes,
  withoutEntries,
} from '../src/features/orphans/orphans-api';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  settingsOf,
  settle,
  type FakeCall,
} from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  localStorage.clear();
});

const GB = 1024 ** 3;

function entry(overrides: Partial<OrphanEntry>): OrphanEntry {
  return {
    key: 'radarr:films:/movies/x.mkv',
    kind: 'untracked',
    service: 'radarr',
    slug: 'films',
    instance: 'Films',
    path: '/movies/x.mkv',
    name: 'x.mkv',
    folder: false,
    fileCount: 1,
    sizeBytes: GB,
    modifiedAt: null,
    title: null,
    inMediaServer: null,
    missingFrom: [],
    ...overrides,
  };
}

const FOLDER = entry({
  key: 'radarr:films:/movies/Inconnu (2020)',
  path: '/movies/Inconnu (2020)',
  name: 'Inconnu (2020)',
  folder: true,
  fileCount: 2,
  sizeBytes: 5 * GB,
  inMediaServer: false,
});
const MISSING = entry({
  key: 'sonarr:series:/tv/Show/S01E01.mkv',
  kind: 'not_in_media_server',
  service: 'sonarr',
  slug: 'series',
  instance: 'Séries',
  path: '/tv/Show/S01E01.mkv',
  name: 'Show/S01E01.mkv',
  title: 'Show',
  sizeBytes: 2 * GB,
  inMediaServer: false,
  missingFrom: ['plex'],
});
const EMPTY = entry({
  key: 'sonarr:series:/tv/Show/Season 2',
  kind: 'empty_folder',
  service: 'sonarr',
  slug: 'series',
  path: '/tv/Show/Season 2',
  name: 'Show/Season 2',
  folder: true,
  fileCount: 0,
  sizeBytes: 0,
});

const RESULT: OrphanResult = {
  computedAt: '2026-11-30T10:00:00.000Z',
  servers: { plex: 'ok', emby: 'unmatched', jellyfin: 'unconfigured' },
  mappings: [{ server: 'plex', from: '/data/movies', to: '/movies', detected: true }],
  failed: [],
  scannedFolders: 12,
  items: [FOLDER, MISSING, EMPTY],
};
const RESPONSE: OrphanResponse = { result: RESULT, running: false, error: null };

describe('logique', () => {
  it('filtre par nature et par application, totaux', () => {
    const items = [FOLDER, MISSING, EMPTY];
    expect(filterEntries(items, 'untracked')).toEqual([FOLDER]);
    expect(filterEntries(items, 'not_in_media_server')).toEqual([MISSING]);
    expect(filterEntries(items, 'leftovers')).toEqual([EMPTY]);
    expect(filterEntries(items, 'all', 'sonarr')).toEqual([MISSING, EMPTY]);
    expect(totalBytes(items)).toBe(7 * GB);
    expect(filterEntries(items, 'all', 'all', ['untracked'])).toEqual([MISSING, EMPTY]);
    expect(filterEntries(items, 'untracked', 'all', ['untracked'])).toEqual([]);
    expect(filterEntries(items, 'leftovers', 'all', ['empty_folder'])).toEqual([]);
  });

  it('actions proposées', () => {
    expect(entryActions(FOLDER)).toEqual({ import: true, refreshMedia: true });
    expect(entryActions(MISSING)).toEqual({ import: false, refreshMedia: true });
    expect(entryActions(EMPTY)).toEqual({ import: false, refreshMedia: false });
    expect(entryActions(entry({ inMediaServer: true }))).toEqual({
      import: true,
      refreshMedia: false,
    });
    // Lidarr : import (lot 35d), jamais le serveur média.
    expect(
      entryActions(entry({ service: 'lidarr', slug: 'musique', inMediaServer: null })),
    ).toEqual({ import: true, refreshMedia: false });
    // Chaptarr : import (lot 36d), jamais le serveur média.
    expect(
      entryActions(entry({ service: 'chaptarr', slug: 'chaptarr', inMediaServer: null })),
    ).toEqual({ import: true, refreshMedia: false });
  });

  it('une entrée ignorée emporte son contenu, même instance seulement', () => {
    const inside = entry({
      key: 'radarr:films:/movies/Inconnu (2020)/a.srt',
      path: '/movies/Inconnu (2020)/a.srt',
    });
    const sibling = entry({
      key: 'radarr:films:/movies/Inconnu (2020) 2',
      path: '/movies/Inconnu (2020) 2',
    });
    expect(isWithin(inside, FOLDER)).toBe(true);
    expect(isWithin(sibling, FOLDER)).toBe(false);
    expect(isWithin({ ...inside, slug: 'autre' }, FOLDER)).toBe(false);
    const next = withoutEntries(
      { ...RESPONSE, result: { ...RESULT, items: [FOLDER, inside, sibling] } },
      (item) => isWithin(item, FOLDER),
    );
    expect(next?.result?.items).toEqual([sibling]);
  });
});

describe('écran', () => {
  // Rien de masqué, sauf dans les tests des interrupteurs (masquage par défaut).
  beforeEach(() => {
    localStorage.setItem(HIDDEN_KINDS_KEY, '[]');
  });
  function routes(calls: FakeCall[], response: OrphanResponse = RESPONSE) {
    return fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/fichiers-orphelins': () => ({ body: response }),
      'POST /api/fichiers-orphelins/refresh': () => ({ body: RESPONSE }),
      'POST /api/fichiers-orphelins/ignore': (call) => {
        calls.push(call);
        return { body: { ok: true } };
      },
      'GET /api/admin/settings/orphans': () => ({
        body: {
          settings: {
            pathMappings: [],
            exclusions: [{ key: 'radarr:films:/movies/old', path: '/movies/old' }],
          },
        },
      }),
      'POST /api/admin/settings/orphans': (call) => {
        calls.push(call);
        return {
          body: { settings: { pathMappings: [], exclusions: [], ...(call.body as object) } },
        };
      },
    });
  }

  it('indicateurs, liste, bandeau de correspondance, ignorer une entrée', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();

    expect(wrapper.get('[data-test="orphans-stats"]').text()).toContain('7.0');
    expect(wrapper.find('[data-test="orphans-server-emby"]').exists()).toBe(true);
    const rows = wrapper.findAll('[data-test="orphans-item"]');
    expect(rows.map((row) => row.attributes('data-orphan-key'))).toEqual([
      FOLDER.key,
      MISSING.key,
      EMPTY.key,
    ]);
    expect(rows[0]?.text()).toContain('2 files');
    expect(rows[0]?.text()).toContain('Unknown to the media server');
    expect(rows[1]?.text()).toContain('Missing from Plex');

    // Filtre par indicateur.
    await wrapper.get('[data-test="orphans-stat-leftovers"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="orphans-item"]')).toHaveLength(1);
    await wrapper.get('[data-test="orphans-stat-leftovers"]').trigger('click');
    await settle();

    await wrapper.findAll('[data-test="orphans-item-menu"]')[0]?.trigger('click');
    await settle();
    expect(document.querySelector('[data-test="orphans-item-import"]')).not.toBeNull();
    document.querySelector<HTMLElement>('[data-test="orphans-item-ignore"]')?.click();
    await settle();
    expect(calls.map((call) => [call.url, call.body])).toEqual([
      ['/api/fichiers-orphelins/ignore', { key: FOLDER.key }],
    ]);
    expect(wrapper.findAll('[data-test="orphans-item"]')).toHaveLength(2);
  });

  it('par défaut, non suivis et dossiers vides masqués', async () => {
    localStorage.removeItem(HIDDEN_KINDS_KEY);
    routes([]);
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    expect(
      wrapper.findAll('[data-test="orphans-item"]').map((row) => row.attributes('data-orphan-key')),
    ).toEqual([MISSING.key]);
    for (const id of ['orphans-hide-untracked', 'orphans-hide-empty']) {
      expect((wrapper.get(`[data-test="${id}"] input`).element as HTMLInputElement).checked).toBe(
        true,
      );
    }
  });

  it('masquer les non suivis : liste et totaux, choix mémorisé, indicateur qui les réaffiche', async () => {
    routes([]);
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="orphans-hide-untracked"] input').setValue(true);
    await settle();
    const keys = () =>
      wrapper.findAll('[data-test="orphans-item"]').map((row) => row.attributes('data-orphan-key'));
    expect(keys()).toEqual([MISSING.key, EMPTY.key]);
    expect(wrapper.get('[data-test="orphans-stats"]').text()).toContain('2.0');
    expect(localStorage.getItem('hubarr.orphans.hidden')).toBe('["untracked"]');
    // L'indicateur des non suivis garde son nombre et les réaffiche.
    expect(wrapper.get('[data-test="orphans-stat-untracked"]').text()).toContain('1');
    await wrapper.get('[data-test="orphans-stat-untracked"]').trigger('click');
    await settle();
    expect(keys()).toEqual([FOLDER.key]);
    expect(localStorage.getItem('hubarr.orphans.hidden')).toBe('[]');
  });

  it('masquer les dossiers vides : liste et indicateur, choix relu au retour sur la page', async () => {
    localStorage.setItem('hubarr.orphans.hidden', '["empty_folder"]');
    routes([]);
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    expect(
      wrapper.findAll('[data-test="orphans-item"]').map((row) => row.attributes('data-orphan-key')),
    ).toEqual([FOLDER.key, MISSING.key]);
    expect(wrapper.get('[data-test="orphans-stat-leftovers"]').text()).toContain('0');
    await wrapper.get('[data-test="orphans-hide-empty"] input').setValue(false);
    await settle();
    expect(wrapper.findAll('[data-test="orphans-item"]')).toHaveLength(3);
    expect(localStorage.getItem('hubarr.orphans.hidden')).toBe('[]');
  });

  it('copier le chemin : toast seulement, rien dans le centre de notifications', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    routes([]);
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    await wrapper.findAll('[data-test="orphans-item-menu"]')[0]?.trigger('click');
    await settle();
    document.querySelector<HTMLElement>('[data-test="orphans-item-copy"]')?.click();
    await settle();
    expect(writeText).toHaveBeenCalledWith(FOLDER.path);
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      'Copied to clipboard',
    );
    const history = Object.keys(localStorage)
      .filter((key) => key.startsWith('hubarr.notifications.'))
      .map((key) => localStorage.getItem(key) ?? '')
      .join('');
    expect(history).not.toContain('copied');
  });

  it('page Maintenance : titre et onglets Nettoyage et Fichiers orphelins', async () => {
    routes([]);
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    expect(wrapper.get('h1').text()).toBe('Maintenance');
    const tabs = wrapper.findAll('.v-tab');
    expect(tabs.map((tab) => tab.text())).toEqual(['Cleanup', 'Orphan files']);
    expect(tabs[0]?.attributes('href')).toContain('nettoyage');
    expect(tabs[1]?.classes()).toContain('v-tab--selected');
  });

  it('premier calcul', async () => {
    routes([], { result: null, running: false, error: null });
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="orphans-first-run"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="orphans-item"]')).toHaveLength(3);
  });

  it('réglages : garder une correspondance détectée, ne plus ignorer un chemin', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp(
      '/admin/settings/automation/orphans',
      bootstrapOf({ user: ADMIN }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.findAll('[data-test="orphans-exclusion"]')).toHaveLength(1);
    await wrapper.get('[data-test="orphans-detected"] .v-chip').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="orphans-mapping"]')).toHaveLength(1);
    await wrapper.get('[data-test="orphans-exclusion"] button').trigger('click');
    await settle();
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(calls.at(-1)?.body).toEqual({
      pathMappings: [{ server: 'plex', from: '/data/movies', to: '/movies' }],
      exclusions: [],
    });
  });

  it('réservé aux admins', async () => {
    routes([]);
    const { wrapper, router } = await mountApp('/fichiers-orphelins', bootstrapOf());
    mounted.push(wrapper);
    await settle();
    expect(router.currentRoute.value.name).not.toBe('orphans');
  });
});

describe('import Lidarr (lot 35d)', () => {
  it('libellé : artiste, album, année et pistes ; rien sans album', () => {
    const base = {
      path: '/music/A/02.flac',
      name: '02.flac',
      size: 1,
      quality: 'FLAC',
      rejections: [],
      tracks: [{ id: 2, trackNumber: '2', title: 'Deux' }],
      importable: true,
    };
    expect(
      musicFileLabel({
        ...base,
        artist: { id: 1, name: 'Artiste' },
        album: { id: 5, title: 'Album', year: 2026 },
      }),
    ).toBe('Artiste — Album (2026) · 2. Deux');
    expect(musicFileLabel({ ...base, artist: null, album: null })).toBeNull();
  });
});

describe('import Chaptarr (lot 36d)', () => {
  const BOOK = entry({
    key: 'chaptarr:chaptarr:/books/A/Livre.mobi',
    service: 'chaptarr',
    slug: 'chaptarr',
    instance: 'Chaptarr',
    path: '/books/A/Livre.mobi',
    name: 'A/Livre.mobi',
  });
  const file = {
    path: '/books/A/Livre.mobi',
    name: 'Livre.mobi',
    size: 2_000_000,
    quality: 'MOBI',
    rejections: [],
    author: { id: 1, name: 'Autrice' },
    book: { id: 7, title: 'Livre', year: 1968, mediaType: 'ebook' as const },
    importable: true,
  };

  it('libellé : auteur, livre et année ; rien sans livre', () => {
    expect(bookFileLabel(file)).toBe('Autrice — Livre (1968)');
    expect(bookFileLabel({ ...file, book: { ...file.book, year: null }, author: null })).toBe(
      'Livre',
    );
    expect(bookFileLabel({ ...file, author: null, book: null })).toBeNull();
  });

  it('fenêtre : livre identifié coché, import par Chaptarr', async () => {
    localStorage.setItem(HIDDEN_KINDS_KEY, '[]');
    const calls: FakeCall[] = [];
    fakeFetch({
      'GET /api/health/services': () => ({
        body: { services: {}, instances: { radarr: [], sonarr: [] }, ok: 0, total: 0 },
      }),
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/fichiers-orphelins': () => ({
        body: { ...RESPONSE, result: { ...RESULT, items: [BOOK] } },
      }),
      'GET /api/fichiers-orphelins/import/chaptarr': () => ({
        body: {
          files: [
            file,
            {
              ...file,
              path: '/books/A/x.pdf',
              name: 'x.pdf',
              author: null,
              book: null,
              importable: false,
            },
          ],
        },
      }),
      'POST /api/fichiers-orphelins/import/chaptarr': (call) => {
        calls.push(call);
        return { body: { ok: true, cmdId: 3 } };
      },
    });
    const { wrapper } = await mountApp('/fichiers-orphelins', bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-test="orphans-item-menu"]').trigger('click');
    await settle();
    document.querySelector<HTMLElement>('[data-test="orphans-item-import"]')?.click();
    await settle();

    const dialog = document.querySelector('[data-test="orphan-identified-import"]');
    expect(dialog?.textContent).toContain('Only the books Chaptarr identifies itself');
    const files = [...document.querySelectorAll('[data-test="orphan-identified-file"]')];
    expect(files.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Autrice — Livre (1968)'),
      expect.stringContaining('Not identified by Chaptarr'),
    ]);
    const boxes = [
      ...document.querySelectorAll<HTMLInputElement>(
        '[data-test="orphan-identified-file-select"] input',
      ),
    ];
    expect(boxes.map((box) => [box.checked, box.disabled])).toEqual([
      [true, false],
      [false, true],
    ]);
    document.querySelector<HTMLElement>('[data-test="orphan-import-confirm"]')?.click();
    await settle();
    expect(calls.map((call) => [call.url, call.body])).toEqual([
      ['/api/fichiers-orphelins/import/chaptarr', { key: BOOK.key, paths: [file.path] }],
    ]);
    expect(wrapper.findAll('[data-test="orphans-item"]')).toHaveLength(0);
  });
});
