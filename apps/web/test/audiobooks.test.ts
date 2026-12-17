// SPDX-License-Identifier: AGPL-3.0-or-later
// Chaîne « Livres audio » (#510) : carte des réglages (choix lus à
// l'ouverture, tag sans indexeur signalé, enregistrement, interrupteur) et
// « Chercher » sur un tome disponible de la page Audible (versions acceptées,
// rejetées repliées avec leurs motifs, erreur traduite) ; « Télécharger »
// (#531) : envoi, droits, échec traduit, état du dernier téléchargement.

import type {
  AudibleFollow,
  AudibleFollowsResponse,
  AudiobookDownload,
  AudiobookSearchResponse,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';
import { must, open as openSettings, settingsOf } from './settings-fixtures';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const OPTIONS = {
  prowlarr: true,
  tags: [
    { id: 7, label: 'audiobooks', indexers: 2 },
    { id: 8, label: 'empty', indexers: 0 },
  ],
  clients: [{ id: 'qbittorrent', categories: ['audiobooks', 'movies'] }],
};

describe('carte « Livres audio » des réglages', () => {
  it('choix lus à l’ouverture, tag sans indexeur signalé, enregistrement', async () => {
    const settings = settingsOf();
    settings.audiobooks = { ...settings.audiobooks, tagId: 8, client: 'qbittorrent' };
    const { wrapper, fake } = await openSettings(settings, {
      'GET /api/admin/settings/audiobooks/options': () => ({ body: OPTIONS }),
      'POST /api/admin/settings': () => ({ body: settings }),
    });
    mounted.push(wrapper);
    const card = wrapper.get('[data-service-card="audiobooks"]');
    expect(card.get('[data-test="audiobooks-state"]').text()).toContain('Disabled');
    // Repliée : rien n'est lu tant qu'on ne l'ouvre pas.
    expect(fake.calls.some((call) => call.url.includes('audiobooks/options'))).toBe(false);
    await card.get('.v-expansion-panel-title').trigger('click');
    await settle();
    expect(fake.calls.some((call) => call.url.includes('audiobooks/options'))).toBe(true);
    expect(card.get('[data-test="audiobooks-tag"]').text()).toContain('empty');
    expect(card.find('[data-test="audiobooks-tag-empty"]').exists()).toBe(true);
    expect(card.find('[data-test="audiobooks-no-prowlarr"]').exists()).toBe(false);

    await card.get('form').trigger('submit');
    await settle();
    expect(
      fake.calls.find((call) => call.method === 'POST' && call.url === '/api/admin/settings')?.body,
    ).toEqual({
      audiobooks: {
        tagId: 8,
        client: 'qbittorrent',
        category: 'audiobooks',
        categories: [3030],
        languages: [],
        bookorbitLibraryId: null,
        bookorbitFolderId: null,
        pathMappings: [],
      },
    });
  });

  it('« Activé » s’enregistre seul ; Prowlarr absent et aucun client signalés', async () => {
    const settings = settingsOf();
    const { wrapper, fake } = await openSettings(settings, {
      'GET /api/admin/settings/audiobooks/options': () => ({
        body: { prowlarr: false, tags: null, clients: [] },
      }),
      'POST /api/admin/settings': () => ({ body: settings }),
    });
    mounted.push(wrapper);
    const card = wrapper.get('[data-service-card="audiobooks"]');
    await card.get('.v-expansion-panel-title').trigger('click');
    await settle();
    expect(card.find('[data-test="audiobooks-no-prowlarr"]').exists()).toBe(true);
    expect(card.find('[data-test="audiobooks-no-client"]').exists()).toBe(true);
    await card.get('[data-test="audiobooks-enabled"] input').setValue(true);
    await settle();
    expect(
      fake.calls.find((call) => call.method === 'POST' && call.url === '/api/admin/settings')?.body,
    ).toEqual({ audiobooks: { enabled: true } });
  });

  it('« Activé » garde la saisie pas encore enregistrée', async () => {
    const settings = settingsOf();
    const saved = settingsOf();
    saved.audiobooks = { ...saved.audiobooks, enabled: true };
    const { wrapper, fake } = await openSettings(settings, {
      'GET /api/admin/settings/audiobooks/options': () => ({ body: OPTIONS }),
      'POST /api/admin/settings': () => ({ body: saved }),
    });
    mounted.push(wrapper);
    const card = wrapper.get('[data-service-card="audiobooks"]');
    await card.get('.v-expansion-panel-title').trigger('click');
    await settle();
    // Saisie d'une catégorie, sans l'enregistrer.
    await card.getComponent('[data-test="audiobooks-category"]').setValue('livres');
    await settle();
    await card.get('[data-test="audiobooks-enabled"] input').setValue(true);
    await settle();
    expect(card.get('[data-test="audiobooks-state"]').text()).toContain('Incomplete');
    await card.get('form').trigger('submit');
    await settle();
    const posts = fake.calls.filter(
      (call) => call.method === 'POST' && call.url === '/api/admin/settings',
    );
    expect(posts.at(-1)?.body).toMatchObject({ audiobooks: { category: 'livres' } });
  });

  it('état : incomplet sans tag ni client, prêt sinon', async () => {
    const settings = settingsOf();
    settings.audiobooks = { ...settings.audiobooks, enabled: true };
    let mountedApp = await openSettings(settings, {
      'GET /api/admin/settings/audiobooks/options': () => ({ body: OPTIONS }),
    });
    mounted.push(mountedApp.wrapper);
    expect(mountedApp.wrapper.get('[data-test="audiobooks-state"]').text()).toContain('Incomplete');
    mountedApp.wrapper.unmount();
    mounted.length = 0;
    settings.audiobooks = { ...settings.audiobooks, tagId: 7, client: 'qbittorrent' };
    mountedApp = await openSettings(settings, {
      'GET /api/admin/settings/audiobooks/options': () => ({ body: OPTIONS }),
    });
    mounted.push(mountedApp.wrapper);
    expect(mountedApp.wrapper.get('[data-test="audiobooks-state"]').text()).toContain('Ready');
  });
});

const SERIES: AudibleFollow = {
  id: 1,
  kind: 'series',
  asin: 'B0PHARE001',
  market: 'fr',
  title: 'Les Chroniques du Phare',
  authors: 'Maëlle Kerbrat',
  image: null,
  url: 'https://www.audible.fr/pd/B0PHARE001',
  books: [
    {
      asin: 'B0PHARE101',
      title: 'La Lanterne',
      subtitle: null,
      sequence: '1',
      releaseDate: '2024-03-01',
      state: 'released',
      image: null,
      url: 'https://www.audible.fr/pd/B0PHARE101',
    },
    {
      asin: 'B0PHARE103',
      title: 'Le Dernier Gardien',
      subtitle: null,
      sequence: '3',
      releaseDate: '2027-02-01',
      state: 'announced',
      image: null,
      url: 'https://www.audible.fr/pd/B0PHARE103',
    },
  ],
  nextAsin: 'B0PHARE103',
  lastCheckedAt: null,
  lastError: null,
  createdAt: '2026-12-01T08:00:00.000Z',
};

const FOLLOWS: AudibleFollowsResponse = {
  follows: [SERIES],
  market: 'fr',
  chaptarr: false,
  recipients: { devices: 1, channels: 0 },
  checking: false,
  audiobooks: true,
};

const release = (
  guid: string,
  overrides: Partial<AudiobookSearchResponse['releases'][number]>,
) => ({
  guid,
  title: guid,
  indexerId: 1,
  indexer: 'Audio',
  protocol: 'torrent',
  size: 400_000_000,
  ageHours: 48,
  seeders: 12,
  leechers: 1,
  format: null,
  language: null,
  authorMatch: false,
  unabridged: false,
  score: 40,
  rejections: [],
  excludedWord: null,
  ...overrides,
});

const VERSIONS: AudiobookSearchResponse = {
  query: 'La Lanterne',
  indexers: 2,
  releases: [
    release('Maelle Kerbrat - La Lanterne T01 m4b', {
      format: 'm4b',
      language: 'fr',
      authorMatch: true,
      score: 89,
    }),
    release('La Lanterne SAMPLE', { rejections: ['excluded'], excludedWord: 'sample' }),
  ],
};

const services = {
  states: { audible: { configured: true, disabled: false } },
  instances: { radarr: [], sonarr: [] },
  sidebar: {},
};

/** Clic sur l'élément (dans `root`, sinon le document) ; échec s'il est absent. */
function clickOn(selector: string, root: ParentNode | undefined = document): void {
  must(root.querySelector<HTMLElement>(selector)).click();
}

async function openFollow(
  body: AudibleFollowsResponse,
  versions: () => { status?: number; body?: unknown },
  extra: Parameters<typeof fakeFetch>[0] = {},
) {
  const fetched = fakeFetch({
    'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
    'GET /api/audible': () => ({ body }),
    'GET /api/audible/1/livres/B0PHARE101/versions': versions,
    ...extra,
  });
  const { wrapper } = await mountApp('/audible', bootstrapOf({ user: ADMIN, services }));
  mounted.push(wrapper);
  await settle();
  await wrapper.get('[data-test="audible-follow"] button').trigger('click');
  await settle();
  return fetched;
}

describe('« Chercher » sur la page Audible', () => {
  it('tomes disponibles seulement ; versions acceptées, rejetées repliées', async () => {
    await openFollow(FOLLOWS, () => ({ body: VERSIONS }));
    const books = [...document.querySelectorAll('[data-test="audible-book"]')];
    expect(books[0]?.querySelector('[data-test="audible-audiobook-search"]')).toBeTruthy();
    expect(books[1]?.querySelector('[data-test="audible-audiobook-search"]')).toBeNull();
    clickOn('[data-test="audible-audiobook-search"]', books[0]);
    await settle();
    const dialog = document.querySelector('[data-test="audiobook-versions"]');
    expect(dialog?.textContent).toContain('Versions of La Lanterne');
    expect(
      dialog?.querySelector('[data-test="audiobook-versions-summary"]')?.textContent,
    ).toContain('2 indexers');
    const accepted = [...document.querySelectorAll('[data-test="audiobook-version"]')];
    expect(accepted).toHaveLength(1);
    expect(accepted[0]?.textContent).toContain('M4B');
    expect(accepted[0]?.textContent).toContain('French');
    expect(accepted[0]?.querySelector('[data-test="audiobook-version-score"]')?.textContent).toBe(
      '89',
    );
    expect(document.querySelector('[data-test="audiobook-version-rejected"]')).toBeNull();
    clickOn('[data-test="audiobook-versions-rejected-toggle"]');
    await settle();
    expect(
      document.querySelector('[data-test="audiobook-version-rejection"]')?.textContent,
    ).toContain('Excluded word: sample');
  });

  it('chaîne indisponible : aucun bouton', async () => {
    await openFollow({ ...FOLLOWS, audiobooks: false }, () => ({ body: VERSIONS }));
    expect(document.querySelector('[data-test="audible-audiobook-search"]')).toBeNull();
  });

  it('erreur du serveur traduite', async () => {
    await openFollow(FOLLOWS, () => ({
      status: 409,
      body: {
        code: 'SERVICE_NOT_CONFIGURED',
        service: 'prowlarr',
        message: 'audiobooks.error.no_indexer',
      },
    }));
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    expect(document.querySelector('[data-test="audiobook-versions-error"]')?.textContent).toContain(
      'No enabled Prowlarr indexer carries the Audiobooks tag.',
    );
  });
});

// ── « Télécharger » (#531) ───────────────────────────────────────────────────

const DOWNLOADABLE: AudiobookSearchResponse = {
  ...VERSIONS,
  client: 'qbittorrent',
  canDownload: true,
  releases: [
    ...VERSIONS.releases,
    release('La Lanterne NZB', { protocol: 'usenet', rejections: ['protocol'] }),
  ],
};

const DOWNLOAD: AudiobookDownload = {
  id: 3,
  state: 'downloading',
  client: 'qbittorrent',
  release: 'Maelle Kerbrat - La Lanterne T01 m4b',
  indexer: 'Audio',
  size: 400_000_000,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
  error: null,
};

/** Boîte des versions ouverte (une boîte fermée reste dans le DOM le temps de sa transition). */
function versionsOpen(): boolean {
  return (
    document.querySelector('[data-test="audiobook-versions"]')?.closest('.v-overlay--active') !=
    null
  );
}

/** Suivis dont le tome 1 porte ce téléchargement. */
function withDownload(download: AudiobookDownload | null): AudibleFollowsResponse {
  const [first, ...rest] = SERIES.books;
  return {
    ...FOLLOWS,
    follows: [{ ...SERIES, books: [{ ...must(first), download }, ...rest] }],
  };
}

describe('« Télécharger » une version', () => {
  it('envoie la version choisie, toast, boîte fermée, suivis relus', async () => {
    let follows = 0;
    const { calls } = await openFollow(FOLLOWS, () => ({ body: DOWNLOADABLE }), {
      'GET /api/audible': () => {
        follows += 1;
        return { body: follows > 1 ? withDownload(DOWNLOAD) : FOLLOWS };
      },
      'POST /api/audible/1/livres/B0PHARE101/telecharger': () => ({ body: DOWNLOAD }),
    });
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    const buttons = document.querySelectorAll('[data-test="audiobook-version-download"]');
    expect(buttons).toHaveLength(1);
    clickOn('[data-test="audiobook-versions-rejected-toggle"]');
    await settle();
    // Rejetée pour un autre motif : envoi possible ; mauvais protocole : non.
    const rejected = [...document.querySelectorAll('[data-test="audiobook-version-rejected"]')];
    expect(rejected).toHaveLength(2);
    expect(rejected[0]?.querySelector('[data-test="audiobook-version-download"]')).toBeTruthy();
    expect(rejected[1]?.querySelector('[data-test="audiobook-version-download"]')).toBeNull();
    expect(rejected[1]?.textContent).toContain('Not for the chosen client');

    clickOn('[data-test="audiobook-version"] [data-test="audiobook-version-download"]');
    await settle();
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.body).toEqual({ guid: 'Maelle Kerbrat - La Lanterne T01 m4b' });
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      'Version sent to qBittorrent.',
    );
    expect(versionsOpen()).toBe(false);
    expect(follows).toBeGreaterThan(1);
    const chip = document.querySelector(
      '[data-test="audible-book"] [data-test="audiobook-download-state"]',
    );
    expect(chip?.textContent).toContain('Downloading');
  });

  it('sans droit d’écriture sur le client : aucun bouton', async () => {
    await openFollow(FOLLOWS, () => ({ body: { ...DOWNLOADABLE, canDownload: false } }));
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    expect(document.querySelector('[data-test="audiobook-version"]')).toBeTruthy();
    expect(document.querySelector('[data-test="audiobook-version-download"]')).toBeNull();
  });

  it('échec de l’envoi : motif traduit, boîte gardée', async () => {
    await openFollow(FOLLOWS, () => ({ body: DOWNLOADABLE }), {
      'POST /api/audible/1/livres/B0PHARE101/telecharger': () => ({
        status: 502,
        body: {
          code: 'UPSTREAM_ERROR',
          service: 'qbittorrent',
          message: 'audiobooks.download_error.client_failed',
        },
      }),
    });
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    clickOn('[data-test="audiobook-version-download"]');
    await settle();
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      'The download client refused the version or did not answer.',
    );
    expect(versionsOpen()).toBe(true);
  });

  it('dernier téléchargement : rappelé dans la boîte ; échec avec son motif au survol', async () => {
    const failed = { ...DOWNLOAD, state: 'failed' as const, error: 'fetch_failed' };
    await openFollow(withDownload(failed), () => ({ body: DOWNLOADABLE }));
    const chip = must(
      document.querySelector<HTMLElement>(
        '[data-test="audible-book"] [data-test="audiobook-download-state"]',
      ),
    );
    expect(chip.textContent).toContain('Download failed');
    expect(chip.getAttribute('title')).toContain(
      'Prowlarr could not fetch the version from the indexer.',
    );
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    expect(document.querySelector('[data-test="audiobook-versions"]')?.textContent).toContain(
      'Last download: Maelle Kerbrat - La Lanterne T01 m4b',
    );
  });

  it('tome non surveillé : statut « Non surveillé », sans puce de téléchargement (#582)', async () => {
    const failed = { ...DOWNLOAD, state: 'failed' as const, error: 'missing' };
    const response = withDownload(failed);
    const [follow] = response.follows;
    const [first, ...rest] = must(follow).books;
    await openFollow(
      {
        ...response,
        follows: [
          {
            ...must(follow),
            books: [{ ...must(first), monitored: false, status: 'unmonitored' }, ...rest],
          },
        ],
      },
      () => ({ body: DOWNLOADABLE }),
    );
    const book = must(document.querySelector('[data-test="audible-book"]'));
    expect(book.querySelector('[data-test="audible-book-status"]')?.textContent).toBe(
      'Unmonitored',
    );
    expect(book.querySelector('[data-test="audiobook-download-state"]')).toBeNull();
  });

  it('« Effacer l’échec » (#582) : proposé avec l’envoi au client, suivis relus', async () => {
    const failed = { ...DOWNLOAD, state: 'failed' as const, error: 'missing' };
    let dismissed = false;
    const { calls } = await openFollow(withDownload(failed), () => ({ body: DOWNLOADABLE }), {
      'GET /api/audible': () => ({
        body: { ...withDownload(dismissed ? null : failed), audiobooksDownload: true },
      }),
      'POST /api/audible/1/livres/B0PHARE101/effacer-echec': () => {
        dismissed = true;
        return { body: { dismissed: true } };
      },
    });
    clickOn('[data-test="audible-book"] [data-test="audiobook-download-dismiss"]');
    await settle();
    expect(
      calls.some((call) => call.method === 'POST' && call.url.endsWith('/effacer-echec')),
    ).toBe(true);
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      'Failure cleared: the book is missing again.',
    );
    expect(document.querySelector('[data-test="audiobook-download-state"]')).toBeNull();
  });

  it('sans envoi au client : pas de bouton « Effacer l’échec »', async () => {
    const failed = { ...DOWNLOAD, state: 'failed' as const, error: 'missing' };
    await openFollow(withDownload(failed), () => ({ body: DOWNLOADABLE }));
    expect(document.querySelector('[data-test="audiobook-download-state"]')).toBeTruthy();
    expect(document.querySelector('[data-test="audiobook-download-dismiss"]')).toBeNull();
  });
});
