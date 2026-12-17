// SPDX-License-Identifier: AGPL-3.0-or-later
// Import dans BookOrbit de la chaîne « Livres audio » (#511) : section de la
// carte des réglages (bibliothèque et dossier, clé sans « Upload »,
// bibliothèque à un fichier par livre, correspondances de chemins et
// « Tester l'accès », enregistrement) ; « Importer dans BookOrbit » sur la
// fiche d'un tome (proposé selon l'état, toast, motif d'échec traduit, état
// d'import et fichiers importés sur la puce).

import type {
  AudibleFollowsResponse,
  AudiobookDownload,
  AudiobookSettingsOptions,
} from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/app/plugins/i18n';
import { importRunning } from '../src/features/audible/audible-api';
import { AUDIBLE_SERVICES, RESPONSE, SERIES } from './audible-fixtures';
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

// ── Réglages ─────────────────────────────────────────────────────────────────

const OPTIONS: AudiobookSettingsOptions = {
  prowlarr: true,
  tags: [{ id: 7, label: 'audiobooks', indexers: 2 }],
  clients: [{ id: 'qbittorrent', categories: [] }],
  bookorbit: {
    canUpload: true,
    libraries: [
      { id: 1, name: 'Books', multiFile: false, folders: [{ id: 10, name: '/books' }] },
      {
        id: 2,
        name: 'Audiobooks',
        multiFile: true,
        folders: [
          { id: 20, name: '/audiobooks' },
          { id: 21, name: '/audiobooks-kids' },
        ],
      },
    ],
  },
};

async function openCard(options: AudiobookSettingsOptions, extra = {}) {
  const settings = settingsOf();
  settings.audiobooks = {
    ...settings.audiobooks,
    tagId: 7,
    client: 'qbittorrent',
    pathMappings: [{ from: '/downloads', to: '/media/downloads' }],
  };
  const app = await openSettings(settings, {
    'GET /api/admin/settings/audiobooks/options': () => ({ body: options }),
    'POST /api/admin/settings': () => ({ body: settings }),
    ...extra,
  });
  mounted.push(app.wrapper);
  const card = app.wrapper.get('[data-service-card="audiobooks"]');
  await card.get('.v-expansion-panel-title').trigger('click');
  await settle();
  return { ...app, card };
}

/** Choisit une entrée d'un `v-select` (liste rendue dans le document). */
async function pick(wrapper: VueWrapper, selector: string, title: string): Promise<void> {
  await wrapper.get(`${selector} .v-field`).trigger('mousedown');
  await settle();
  const item = [...document.querySelectorAll<HTMLElement>('.v-list-item')].find(
    (element) => element.textContent.trim() === title,
  );
  must(item).click();
  await settle();
}

describe('carte « Livres audio » : import dans BookOrbit', () => {
  it('bibliothèque, dossier et correspondances enregistrés ; un fichier par livre signalé', async () => {
    const { card, fake, wrapper } = await openCard(OPTIONS);
    expect(card.find('[data-test="audiobooks-key-upload"]').exists()).toBe(false);
    await pick(wrapper, '[data-test="audiobooks-library"]', 'Books');
    // Dossier unique : choisi d'office ; bibliothèque à un fichier par livre.
    expect(card.get('[data-test="audiobooks-folder"]').text()).toContain('/books');
    expect(card.find('[data-test="audiobooks-library-single-file"]').exists()).toBe(true);
    await pick(wrapper, '[data-test="audiobooks-library"]', 'Audiobooks');
    expect(card.find('[data-test="audiobooks-library-single-file"]').exists()).toBe(false);
    await pick(wrapper, '[data-test="audiobooks-folder"]', '/audiobooks-kids');

    // Ligne ajoutée puis laissée vide : ignorée.
    await card.get('[data-test="audiobooks-mapping-add"]').trigger('click');
    await settle();
    expect(card.findAll('[data-test="audiobooks-mapping"]')).toHaveLength(2);
    await card.get('form').trigger('submit');
    await settle();
    expect(
      fake.calls.find((call) => call.method === 'POST' && call.url === '/api/admin/settings')?.body,
    ).toMatchObject({
      audiobooks: {
        bookorbitLibraryId: 2,
        bookorbitFolderId: 21,
        pathMappings: [{ from: '/downloads', to: '/media/downloads' }],
      },
    });
  });

  it('« Tester l’accès » : état du dossier monté ; correspondance retirée', async () => {
    const { card, fake } = await openCard(OPTIONS, {
      'POST /api/admin/settings/audiobooks/check-path': () => ({
        body: { status: 'ok', entries: 3 },
      }),
    });
    await card.get('[data-test="audiobooks-mapping-check"]').trigger('click');
    await settle();
    expect(
      fake.calls.find((call) => call.url === '/api/admin/settings/audiobooks/check-path')?.body,
    ).toEqual({ path: '/media/downloads' });
    const status = card.get('[data-test="audiobooks-mapping-status"]');
    expect(status.attributes('data-status')).toBe('ok');
    expect(status.text()).toBe('Readable folder (3 entries).');
    await card.get('[data-test="audiobooks-mapping-remove"]').trigger('click');
    await settle();
    expect(card.findAll('[data-test="audiobooks-mapping"]')).toHaveLength(0);
  });

  it('clé sans « Upload », BookOrbit muet ou absent : signalés', async () => {
    let app = await openCard({
      ...OPTIONS,
      bookorbit: { ...must(OPTIONS.bookorbit), canUpload: false },
    });
    expect(app.card.find('[data-test="audiobooks-key-upload"]').exists()).toBe(true);
    app.wrapper.unmount();
    mounted.length = 0;
    app = await openCard({ ...OPTIONS, bookorbit: { canUpload: false, libraries: null } });
    expect(app.card.find('[data-test="audiobooks-bookorbit-error"]').exists()).toBe(true);
    expect(app.card.find('[data-test="audiobooks-key-upload"]').exists()).toBe(false);
    app.wrapper.unmount();
    mounted.length = 0;
    app = await openCard({ ...OPTIONS, bookorbit: null });
    expect(app.card.find('[data-test="audiobooks-no-bookorbit"]').exists()).toBe(true);
    expect(app.card.find('[data-test="audiobooks-library"]').exists()).toBe(false);
  });
});

// ── Fiche d'un tome ──────────────────────────────────────────────────────────

const DOWNLOAD: AudiobookDownload = {
  id: 3,
  state: 'completed',
  client: 'qbittorrent',
  release: 'Maelle Kerbrat - La Lanterne T01 m4b',
  indexer: 'Audio',
  size: 400_000_000,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
  error: null,
  importError: null,
  importedFiles: null,
};

/** Suivis dont le tome 1 porte ce téléchargement, import réglé ou non. */
function withDownload(
  download: AudiobookDownload,
  audiobooksImport = true,
): AudibleFollowsResponse {
  const [first, ...rest] = SERIES.books;
  return {
    ...RESPONSE,
    audiobooks: true,
    audiobooksImport,
    follows: [{ ...SERIES, books: [{ ...must(first), download }, ...rest] }],
  };
}

async function openBook(follows: () => AudibleFollowsResponse, extra = {}) {
  const fake = fakeFetch({
    'GET /api/health/services': () => ({ body: { services: { audible: true } } }),
    'GET /api/audible': () => ({ body: follows() }),
    'GET /api/audible/1/livres/B0PHARE101': () => ({
      status: 502,
      body: { code: 'UPSTREAM_ERROR' },
    }),
    ...extra,
  });
  const app = await mountApp(
    '/audible/1/livres/B0PHARE101',
    bootstrapOf({ user: ADMIN, services: AUDIBLE_SERVICES }),
  );
  mounted.push(app.wrapper);
  await settle();
  return { ...app, fake };
}

function chip(): HTMLElement {
  return must(document.querySelector<HTMLElement>('[data-test="audiobook-download-state"]'));
}

describe('« Importer dans BookOrbit » sur la fiche d’un tome', () => {
  it('lance l’import : toast, suivis relus, état d’import puis fichiers importés', async () => {
    let state: AudiobookDownload = DOWNLOAD;
    const { wrapper, fake } = await openBook(() => withDownload(state), {
      'POST /api/audible/1/livres/B0PHARE101/importer': () => {
        state = { ...DOWNLOAD, state: 'importing' };
        return { status: 202, body: state };
      },
    });
    await wrapper.get('[data-test="audible-book-import"]').trigger('click');
    await settle();
    expect(fake.calls.some((call) => call.url.endsWith('/importer'))).toBe(true);
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      'Import into BookOrbit started.',
    );
    expect(chip().getAttribute('data-state')).toBe('importing');
    // Import en cours : plus de bouton, suivis relus de près.
    expect(wrapper.find('[data-test="audible-book-import"]').exists()).toBe(false);
    expect(importRunning(withDownload(state))).toBe(true);

    wrapper.unmount();
    mounted.length = 0;
    state = { ...DOWNLOAD, state: 'imported', importedFiles: 2 };
    await openBook(() => withDownload(state));
    expect(chip().getAttribute('title')).toContain('2 files sent to BookOrbit');
    expect(document.querySelector('[data-test="audible-book-import"]')).toBeNull();
  });

  it('échec : motif traduit en toast et au survol de la puce, nouvel essai possible', async () => {
    const failed = { ...DOWNLOAD, importError: 'path_unmapped' as const };
    const { wrapper } = await openBook(() => withDownload(failed), {
      'POST /api/audible/1/livres/B0PHARE101/importer': () => ({
        status: 422,
        body: {
          code: 'UPSTREAM_ERROR',
          service: 'bookorbit',
          message: 'audiobooks.import_error.path_unmapped',
        },
      }),
    });
    const outOfMappings = 'outside the path mappings';
    expect(chip().getAttribute('title')).toContain(outOfMappings);
    await wrapper.get('[data-test="audible-book-import"]').trigger('click');
    await settle();
    expect(document.querySelector('[data-test="toast-region"]')?.textContent).toContain(
      outOfMappings,
    );
  });

  it('import non réglé ou téléchargement échoué : aucun bouton', async () => {
    let app = await openBook(() => withDownload(DOWNLOAD, false));
    expect(app.wrapper.find('[data-test="audible-book-import"]').exists()).toBe(false);
    app.wrapper.unmount();
    mounted.length = 0;
    app = await openBook(() =>
      withDownload({ ...DOWNLOAD, state: 'failed', error: 'client_failed' }),
    );
    expect(app.wrapper.find('[data-test="audible-book-import"]').exists()).toBe(false);
  });
});
