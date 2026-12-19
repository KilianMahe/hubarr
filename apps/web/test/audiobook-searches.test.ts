// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherches d'un tome Audible (#628), comme celles de Radarr et Sonarr :
// - boutons de la ligne d'un tome (disponible seulement ; automatique avec
//   l'envoi au client) ;
// - recherche interactive (`ReleaseList`) : colonnes, rejets et leurs motifs,
//   tri, filtres, « Télécharger » (rejetée comprise, sauf mauvais protocole),
//   droits, erreur traduite, carte mobile ;
// - recherche automatique : toast lié (version envoyée, aucune version, erreur) ;
// - fiche d'un tome : « Rechercher » et « Recherche interactive ».

import type { AudiobookAutoSearchResponse, AudiobookRelease } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import {
  EMPTY_RELEASE_FILTERS,
  filterReleases,
  releaseFilterOptions,
} from '../src/features/audible/audiobook-releases';
import {
  DOWNLOAD,
  DOWNLOADABLE,
  FOLLOWS,
  VERSIONS,
  clickOn,
  mounted,
  openFollow,
  release,
  services,
  versionsOpen,
} from './audiobooks-fixtures';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';
import { must } from './settings-fixtures';

beforeAll(async () => {
  await setLocale('en');
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const CAN_DOWNLOAD = { ...FOLLOWS, audiobooksDownload: true };
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-test="release-row"]')];
/** Boutons « Télécharger » visibles (`v-write` masque les autres). */
const grabButtons = () =>
  [...document.querySelectorAll<HTMLElement>('[data-test="release-grab"]')].filter(
    (button) => button.style.display !== 'none',
  );
const toasts = () => document.querySelector('[data-test="toast-region"]')?.textContent ?? '';

async function openInteractive(...args: Parameters<typeof openFollow>) {
  const fetched = await openFollow(...args);
  clickOn('[data-test="audible-audiobook-interactive"]');
  await settle();
  return fetched;
}

describe('ligne d’un tome', () => {
  it('tome disponible : deux recherches ; automatique seulement avec l’envoi au client', async () => {
    await openFollow(CAN_DOWNLOAD, () => ({ body: VERSIONS }));
    const books = [...document.querySelectorAll('[data-test="audible-book"]')];
    const search = books[0]?.querySelector('[data-test="audible-audiobook-search"]');
    expect(search?.getAttribute('aria-label')).toBe('Search');
    expect(
      books[0]?.querySelector('[data-test="audible-audiobook-interactive"]')?.getAttribute('title'),
    ).toBe('Interactive search');
    // Tome annoncé : aucune recherche.
    expect(books[1]?.querySelector('[data-test="audible-audiobook-search"]')).toBeNull();
    expect(books[1]?.querySelector('[data-test="audible-audiobook-interactive"]')).toBeNull();
  });

  it('sans envoi au client : interactive seule ; chaîne indisponible : aucune', async () => {
    await openFollow(FOLLOWS, () => ({ body: VERSIONS }));
    expect(document.querySelector('[data-test="audible-audiobook-search"]')).toBeNull();
    expect(document.querySelector('[data-test="audible-audiobook-interactive"]')).toBeTruthy();
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    await openFollow({ ...FOLLOWS, audiobooks: false }, () => ({ body: VERSIONS }));
    expect(document.querySelector('[data-test="audible-audiobook-interactive"]')).toBeNull();
  });
});

describe('recherche interactive', () => {
  it('tableau comme Radarr : colonnes, rejet et son motif, tri du score', async () => {
    await openInteractive(FOLLOWS, () => ({ body: VERSIONS }));
    const dialog = must(document.querySelector('[data-test="audiobook-versions"]'));
    expect(dialog.textContent).toContain('Versions of La Lanterne');
    expect(dialog.querySelector('[data-test="audiobook-versions-summary"]')?.textContent).toContain(
      '2 indexers',
    );
    expect(dialog.querySelector('[data-test="release-toolbar"]')?.textContent).toContain(
      '2 versions',
    );
    const headers = [...dialog.querySelectorAll('th')].map((th) => th.textContent.trim());
    expect(headers).toEqual([
      'Version',
      'Indexer',
      'Format',
      'Language',
      'Highlights',
      'Score',
      'Size',
      'Sources',
      'Age',
      '',
    ]);
    const [accepted, rejected] = rows();
    expect(accepted?.textContent).toContain('M4B');
    expect(accepted?.textContent).toContain('French');
    expect(accepted?.textContent).toContain('Author found');
    expect(accepted?.querySelector('[data-test="audiobook-version-score"]')?.textContent).toBe(
      '89',
    );
    expect(accepted?.querySelector('[data-test="release-rejected"]')).toBeNull();
    expect(
      rejected?.querySelector('[data-test="release-rejected"]')?.getAttribute('title'),
    ).toContain('Excluded word: sample');

    // Score : du plus petit au plus grand au second clic, puis pertinence.
    clickOn('[data-test="release-col-score"]');
    await settle();
    expect(rows()[0]?.textContent).toContain('Maelle Kerbrat');
    clickOn('[data-test="release-col-score"]');
    await settle();
    expect(rows()[0]?.textContent).toContain('SAMPLE');
    clickOn('[data-test="release-sort-relevance"]');
    await settle();
    expect(rows()[0]?.textContent).toContain('Maelle Kerbrat');
  });

  it('filtre « Acceptées » ; aucune version filtrée : effacer les filtres', async () => {
    const onlyRejected = { ...VERSIONS, releases: VERSIONS.releases.slice(1) };
    await openInteractive(FOLLOWS, () => ({ body: onlyRejected }));
    expect(rows()).toHaveLength(1);
    clickOn('[data-test="audiobook-versions-scope-accepted"]');
    await settle();
    expect(rows()).toHaveLength(0);
    expect(
      document.querySelector('[data-test="audiobook-versions-filtered-out"]')?.textContent,
    ).toContain('No version matches the filters.');
    clickOn('[data-test="audiobook-versions-filtered-out"] button');
    await settle();
    expect(rows()).toHaveLength(1);
  });

  it('filtres d’indexeur, de format et de langue : proposés s’il y a un choix', async () => {
    await openInteractive(FOLLOWS, () => ({ body: VERSIONS }));
    // Un seul indexeur et un seul format ou langue connus : pas de liste.
    expect(document.querySelector('[data-test="audiobook-versions-indexer"]')).toBeNull();
    expect(document.querySelector('[data-test="audiobook-versions-format"]')).toBeNull();
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    const varied = {
      ...VERSIONS,
      releases: [
        ...VERSIONS.releases,
        release('La Lanterne mp3', { indexer: 'Books', format: 'mp3', language: 'en' }),
      ],
    };
    await openInteractive(FOLLOWS, () => ({ body: varied }));
    for (const filter of ['indexer', 'format', 'language']) {
      expect(document.querySelector(`[data-test="audiobook-versions-${filter}"]`)).toBeTruthy();
    }
  });

  it('« Télécharger » : rejetée comprise sauf mauvais protocole ; envoi, toast, boîte gardée', async () => {
    let follows = 0;
    const { calls } = await openInteractive(FOLLOWS, () => ({ body: DOWNLOADABLE }), {
      'GET /api/audible': () => {
        follows += 1;
        return { body: FOLLOWS };
      },
      'POST /api/audible/1/livres/B0PHARE101/telecharger': () => ({ body: DOWNLOAD }),
    });
    expect(rows()).toHaveLength(3);
    // Mauvais protocole : motif, sans bouton.
    expect(grabButtons()).toHaveLength(2);
    expect(
      rows()[2]?.querySelector('[data-test="release-rejected"]')?.getAttribute('title'),
    ).toContain('Not for the chosen client');

    must(grabButtons()[0]).click();
    await settle();
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.body).toEqual({ guid: 'Maelle Kerbrat - La Lanterne T01 m4b' });
    expect(toasts()).toContain('Version sent to qBittorrent.');
    expect(versionsOpen()).toBe(true);
    expect(must(grabButtons()[0]).hasAttribute('disabled')).toBe(true);
    expect(follows).toBeGreaterThan(1);
  });

  it('sans droit d’écriture sur le client : aucun bouton', async () => {
    await openInteractive(FOLLOWS, () => ({ body: { ...DOWNLOADABLE, canDownload: false } }));
    expect(rows()).toHaveLength(3);
    expect(grabButtons()).toHaveLength(0);
  });

  it('échec de l’envoi : motif traduit, boîte gardée', async () => {
    await openInteractive(FOLLOWS, () => ({ body: DOWNLOADABLE }), {
      'POST /api/audible/1/livres/B0PHARE101/telecharger': () => ({
        status: 502,
        body: {
          code: 'UPSTREAM_ERROR',
          service: 'qbittorrent',
          message: 'audiobooks.download_error.client_failed',
        },
      }),
    });
    must(grabButtons()[0]).click();
    await settle();
    expect(toasts()).toContain('The download client refused the version or did not answer.');
    expect(versionsOpen()).toBe(true);
  });

  it('erreur du serveur traduite', async () => {
    await openInteractive(FOLLOWS, () => ({
      status: 409,
      body: {
        code: 'SERVICE_NOT_CONFIGURED',
        service: 'prowlarr',
        message: 'audiobooks.error.no_indexer',
      },
    }));
    expect(document.querySelector('[data-test="audiobook-versions-error"]')?.textContent).toContain(
      'No enabled Prowlarr indexer carries the Audiobooks tag.',
    );
  });

  it('mobile : cartes avec le format, la langue et les motifs de rejet', async () => {
    setViewportWidth(390);
    try {
      await openInteractive(FOLLOWS, () => ({ body: VERSIONS }));
      expect(document.querySelector('[data-test="audiobook-versions"] table')).toBeNull();
      const [accepted, rejected] = rows();
      expect(accepted?.textContent).toContain('M4B');
      expect(accepted?.textContent).toContain('French');
      expect(rejected?.querySelector('[data-test="release-rejections"]')?.textContent).toContain(
        'Excluded word: sample',
      );
    } finally {
      setViewportWidth(1024);
    }
  });
});

describe('filtres des versions', () => {
  const versions: AudiobookRelease[] = [
    release('a', { indexer: 'Audio', format: 'm4b', language: 'fr' }),
    release('b', { indexer: 'Books', format: 'mp3', language: 'en', rejections: ['language'] }),
    release('c', { indexer: 'Audio', format: null, language: null }),
  ] as AudiobookRelease[];
  const guids = (list: AudiobookRelease[]) => list.map((item) => item.guid);

  it('acceptées, indexeur, format, langue ; tous par défaut', () => {
    expect(guids(filterReleases(versions, EMPTY_RELEASE_FILTERS))).toEqual(['a', 'b', 'c']);
    const filters = { ...EMPTY_RELEASE_FILTERS };
    expect(guids(filterReleases(versions, { ...filters, scope: 'accepted' }))).toEqual(['a', 'c']);
    expect(guids(filterReleases(versions, { ...filters, indexer: 'Audio' }))).toEqual(['a', 'c']);
    expect(guids(filterReleases(versions, { ...filters, format: 'mp3' }))).toEqual(['b']);
    expect(guids(filterReleases(versions, { ...filters, language: 'fr' }))).toEqual(['a']);
  });

  it('choix proposés : valeurs connues, sans doublon, triées', () => {
    expect(releaseFilterOptions(versions)).toEqual({
      indexers: ['Audio', 'Books'],
      formats: ['m4b', 'mp3'],
      languages: ['en', 'fr'],
    });
  });
});

describe('recherche automatique', () => {
  const autoSearch = (response: AudiobookAutoSearchResponse) => ({
    'POST /api/audible/1/livres/B0PHARE101/chercher': () => ({ body: response }),
  });

  it('version envoyée : toast avec le client et la version ; suivis relus', async () => {
    let follows = 0;
    const { calls } = await openFollow(CAN_DOWNLOAD, () => ({ body: VERSIONS }), {
      ...autoSearch({ result: 'sent', download: DOWNLOAD }),
      'GET /api/audible': () => {
        follows += 1;
        return { body: CAN_DOWNLOAD };
      },
    });
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    expect(calls.some((call) => call.method === 'POST' && call.url.endsWith('/chercher'))).toBe(
      true,
    );
    expect(toasts()).toContain('Version sent to qBittorrent.');
    expect(toasts()).toContain('Maelle Kerbrat - La Lanterne T01 m4b');
    expect(follows).toBeGreaterThan(1);
  });

  it('aucune version acceptable : motif et renvoi vers la recherche interactive', async () => {
    await openFollow(
      CAN_DOWNLOAD,
      () => ({ body: VERSIONS }),
      autoSearch({ result: 'no_acceptable', download: null }),
    );
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    expect(toasts()).toContain('No version good enough to download automatically.');
    expect(toasts()).toContain('Pick a version with the interactive search.');
  });

  it('aucune version trouvée ; erreur traduite', async () => {
    let error = false;
    await openFollow(CAN_DOWNLOAD, () => ({ body: VERSIONS }), {
      'POST /api/audible/1/livres/B0PHARE101/chercher': () =>
        error
          ? {
              status: 409,
              body: {
                code: 'SERVICE_NOT_CONFIGURED',
                service: 'prowlarr',
                message: 'audiobooks.error.no_indexer',
              },
            }
          : { body: { result: 'no_result', download: null } },
    });
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    expect(toasts()).toContain('No version found on the indexers.');
    error = true;
    clickOn('[data-test="audible-audiobook-search"]');
    await settle();
    expect(toasts()).toContain('No enabled Prowlarr indexer carries the Audiobooks tag.');
  });
});

describe('fiche d’un tome', () => {
  async function openBook(body: typeof FOLLOWS) {
    fakeFetch({
      'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
      'GET /api/audible': () => ({ body }),
      'GET /api/audible/1/livres/B0PHARE101': () => ({ status: 502, body: { code: 'UPSTREAM' } }),
      'GET /api/audible/1/livres/B0PHARE101/versions': () => ({ body: VERSIONS }),
    });
    const { wrapper } = await mountApp(
      '/audible/1/livres/B0PHARE101',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(wrapper);
    await settle();
    return wrapper;
  }

  it('« Rechercher » en tête et « Recherche interactive » qui ouvre les versions', async () => {
    const wrapper = await openBook(CAN_DOWNLOAD);
    const search = wrapper.get('[data-test="audible-book-search"]');
    expect(search.text()).toBe('Search');
    expect(search.classes()).toContain('v-btn--variant-flat');
    const interactive = wrapper.get('[data-test="audible-book-interactive"]');
    expect(interactive.classes()).toContain('v-btn--variant-outlined');
    await interactive.trigger('click');
    await settle();
    expect(versionsOpen()).toBe(true);
    expect(rows()).toHaveLength(2);
  });

  it('sans envoi au client : la recherche interactive devient l’action principale', async () => {
    const wrapper = await openBook(FOLLOWS);
    expect(wrapper.find('[data-test="audible-book-search"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="audible-book-interactive"]').classes()).toContain(
      'v-btn--variant-flat',
    );
  });
});
