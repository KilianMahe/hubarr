// SPDX-License-Identifier: AGPL-3.0-or-later
// Chaîne « Livres audio » (#510) : carte des réglages (choix lus à
// l'ouverture, tag sans indexeur signalé, enregistrement, interrupteur) et
// état du dernier téléchargement d'un tome sur la page Audible (#531, #582 :
// puce, motif d'échec, « Effacer l'échec »). Recherches d'un tome :
// `audiobook-searches.test.ts`.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  DOWNLOAD,
  DOWNLOADABLE,
  clickOn,
  mounted,
  openFollow,
  withDownload,
} from './audiobooks-fixtures';
import { settle } from './helpers';
import { must, open as openSettings, settingsOf } from './settings-fixtures';

beforeAll(async () => {
  await setLocale('en');
});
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

describe('dernier téléchargement d’un tome', () => {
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
    clickOn('[data-test="audible-audiobook-interactive"]');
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
