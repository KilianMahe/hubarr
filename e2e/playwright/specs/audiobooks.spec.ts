// SPDX-License-Identifier: AGPL-3.0-or-later
// Chaîne « Livres audio » (#510), desktop et mobile, sur le faux Prowlarr
// (`e2e/mocks/src/prowlarr/routes.ts`, tag `livres-audio` sur « Archives
// Ouvertes ») et le faux catalogue Audible : réglage de la carte dans
// Réglages → Services (tag, client, activation), puis « Recherche
// interactive » sur un tome disponible d'une série suivie (#628), à côté du
// bouton de Chaptarr : versions classées dans le tableau de Radarr, rejetées
// avec leurs motifs, filtre « Acceptées » ; « Télécharger » la meilleure
// (#531) : le `.torrent` du faux Prowlarr part au faux qBittorrent, l'état
// « En téléchargement » s'affiche sur le tome. Import
// dans BookOrbit (#511) : clé « Upload », bibliothèque et correspondance de
// chemins réglées dans la carte (« Tester l'accès » sur le dossier monté en
// lecture seule, `e2e/fixtures/downloads`), téléchargement fini, puis
// « Importer dans BookOrbit » sur la fiche du tome : le fichier arrive au
// faux BookOrbit, le tome passe à « Importé ». Import automatique (#541) : la
// tâche « Import des livres audio » (Réglages → Automatisation → Tâches) lancée
// après la fin du téléchargement importe le livre seule ; elle est coupée
// pendant le test de l'import manuel, pour que son sondeur ne le devance pas.
// Recherche automatique (#512) : tâche « Recherche des livres audio » active,
// tomes sortis et absents « En recherche », puis « Chercher les manquants » :
// « La Lanterne » est envoyée seule à qBittorrent (ou déjà importée par les
// tests précédents), « La Tempête » n'a aucune version assez bonne (la seule
// du bon tome n'a pas l'autrice) et passe à « Aucune version acceptable ».
// « Rechercher » sur un tome (#628) : « La Tempête », aucune version assez
// bonne (renvoi vers la recherche interactive).
// File d'attente (#539) : la version envoyée apparaît dans l'onglet « File
// d'attente » d'Audible (progression lue chez qBittorrent) et dans le widget
// « Files d'attente » de l'accueil (grand écran), puis « Retirer » avec ses
// fichiers la sort du client et de la file.
// Le suivi, la chaîne, la clé, la tâche et les faux services sont remis en
// état à la fin (les tests se rejouent d'un projet à l'autre).

import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { BOOKORBIT_READ_KEY, BOOKORBIT_UPLOAD_KEY, MOCKS_URL } from './env';

async function audiobooksCard(page: Page) {
  await page.goto('/admin/settings/services');
  const card = page.locator('[data-service-card="audiobooks"]');
  await card.waitFor();
  if (!(await card.getByTestId('audiobooks-save').isVisible())) {
    await card.locator('.v-expansion-panel-title').click();
  }
  return card;
}

/** Tag et client de la chaîne enregistrés, puis chaîne activée. */
async function enableChain(page: Page, card: Locator): Promise<void> {
  await card.getByTestId('audiobooks-tag').click();
  await page.getByRole('option', { name: /livres-audio/ }).click();
  await card.getByTestId('audiobooks-client').click();
  await page.getByRole('option', { name: 'qBittorrent', exact: true }).click();
  await card.getByTestId('audiobooks-save').click();
  await expect(page.getByTestId('toast-region')).toContainText('enregistr');
  await card.getByTestId('audiobooks-enabled').locator('input').check();
  await expect(card.getByTestId('audiobooks-state')).toContainText('Prêt');
}

/** Suit « Les Chroniques du Phare » et ouvre sa fiche ; rend la ligne du suivi et ses tomes. */
async function followSeries(page: Page) {
  await page.goto('/audible');
  await page.getByTestId('audible-follow-open').click();
  const search = page.getByTestId('audible-search-dialog');
  await search.getByTestId('audible-search-input').locator('input').fill('Chroniques du Phare');
  await search.getByTestId('audible-search-submit').click();
  await search.getByTestId('audible-search-result').getByTestId('audible-search-follow').click();
  await search.getByTestId('audible-add-submit').click();
  await expect(search).toBeHidden();
  const row = page.getByTestId('audible-follow').filter({ hasText: 'Les Chroniques du Phare' });
  await row.getByRole('button').first().click();
  const books = page.getByTestId('audible-follow-detail').getByTestId('audible-book');
  await expect(books).toHaveCount(3);
  return { row, books };
}

/** Versions acceptées de la recherche interactive (sans icône de rejet). */
function acceptedVersions(page: Page, versions: Locator): Locator {
  return versions
    .getByTestId('release-row')
    .filter({ hasNot: page.getByTestId('release-rejected') });
}

/**
 * « Télécharger » une version acceptée du tome 1 (la meilleure par défaut)
 * depuis la recherche interactive : envoyée à qBittorrent, boîte refermée.
 */
async function downloadVersion(page: Page, books: Locator, rank = 0) {
  await books.nth(0).getByTestId('audible-audiobook-interactive').click();
  const versions = page.getByTestId('audiobook-versions');
  const accepted = acceptedVersions(page, versions);
  await expect(accepted).toHaveCount(2);
  await accepted.nth(rank).getByTestId('release-grab').click();
  await expect(page.getByTestId('toast-region')).toContainText('Version envoyée à qBittorrent');
  await versions.getByTestId('dialog-close').click();
  await expect(versions).toBeHidden();
  return { versions, accepted };
}

/** Fin du suivi (depuis sa fiche), chaîne désactivée, faux qBittorrent remis à zéro. */
async function cleanUp(page: Page, request: APIRequestContext, row: Locator): Promise<void> {
  await page.getByTestId('audible-unfollow').filter({ visible: true }).click();
  await page.getByTestId('confirm').click();
  await expect(row).toHaveCount(0);
  const card = await audiobooksCard(page);
  await card.getByTestId('audiobooks-enabled').locator('input').uncheck();
  await expect(card.getByTestId('audiobooks-state')).toContainText('Désactivé');
  await request.post(`${MOCKS_URL}/qbittorrent/__reset`);
}

/** Réglages enregistrés par l'API (comme `bookorbit-requests.spec.ts`). */
async function saveSettings(page: Page, data: object): Promise<void> {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post('/api/admin/settings', {
    data,
    headers: { 'x-csrf-token': token },
  });
  expect(response.ok()).toBe(true);
}
const useKey = (page: Page, apiKey: string) =>
  saveSettings(page, { services: { bookorbit: { url: `${MOCKS_URL}/bookorbit`, apiKey } } });

/** Active ou coupe une tâche des livres audio (#541, #512) par l'API. */
async function audiobookTask(
  page: Page,
  task: 'audiobook_import' | 'audiobook_search',
  enabled: boolean,
): Promise<void> {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(`/api/admin/settings/tasks/${task}/save`, {
    data: { enabled },
    headers: { 'x-csrf-token': token },
  });
  expect(response.ok()).toBe(true);
}
const importTask = (page: Page, enabled: boolean) =>
  audiobookTask(page, 'audiobook_import', enabled);

/** Réglages, clé et faux services rétablis après un test d'import, même en échec. */
async function restoreImport(page: Page, request: APIRequestContext): Promise<void> {
  await saveSettings(page, {
    audiobooks: {
      enabled: false,
      bookorbitLibraryId: null,
      bookorbitFolderId: null,
      pathMappings: [],
    },
  });
  await useKey(page, BOOKORBIT_READ_KEY);
  await importTask(page, true);
  await request.post(`${MOCKS_URL}/bookorbit/__reset`);
  await request.post(`${MOCKS_URL}/qbittorrent/__reset`);
}

/** Chaîne activée, clé « Upload », bibliothèque et correspondance de chemins testée. */
async function configureImport(page: Page): Promise<void> {
  await useKey(page, BOOKORBIT_UPLOAD_KEY);
  const card = await audiobooksCard(page);
  await enableChain(page, card);
  // Import : bibliothèque (dossier unique choisi d'office), correspondance testée.
  const importSection = card.getByTestId('audiobooks-import');
  await expect(importSection.getByTestId('audiobooks-key-upload')).toHaveCount(0);
  await importSection.getByTestId('audiobooks-library').click();
  await page.getByRole('option', { name: 'Audiobooks', exact: true }).click();
  await importSection.getByTestId('audiobooks-mapping-add').click();
  const mapping = importSection.getByTestId('audiobooks-mapping');
  await mapping.getByTestId('audiobooks-mapping-from').locator('input').fill('/downloads');
  await mapping.getByTestId('audiobooks-mapping-to').locator('input').fill('/media/downloads');
  await mapping.getByTestId('audiobooks-mapping-check').click();
  await expect(mapping.getByTestId('audiobooks-mapping-status')).toHaveAttribute(
    'data-status',
    'ok',
  );
  await card.getByTestId('audiobooks-save').click();
  await expect(page.getByTestId('toast-region')).toContainText('enregistr');
}

/** Fichier reçu par le faux BookOrbit. */
async function expectUploaded(request: APIRequestContext): Promise<void> {
  const uploaded = (await (await request.get(`${MOCKS_URL}/bookorbit/__uploads`)).json()) as {
    libraryId: number;
    source: { filename: string };
  }[];
  expect(uploaded).toEqual([
    expect.objectContaining({
      libraryId: 2,
      source: expect.objectContaining({ filename: 'audio-1.m4b' }),
    }),
  ]);
}

test('Livres audio : réglages, puis recherche interactive et « Télécharger » un tome disponible', async ({
  page,
  request,
}) => {
  const card = await audiobooksCard(page);
  await expect(card.getByTestId('audiobooks-state')).toContainText('Désactivé');
  await enableChain(page, card);

  // Suivre la série, puis chercher le tome 1 (sorti) ; le tome 3, annoncé, n'a pas les boutons.
  const { row, books } = await followSeries(page);
  await expect(books.nth(2).getByTestId('audible-audiobook-interactive')).toHaveCount(0);
  await expect(books.nth(2).getByTestId('audible-audiobook-search')).toHaveCount(0);
  await expect(books.nth(0).getByTestId('audible-audiobook-search')).toBeVisible();
  // Chaptarr reste à côté, inchangé.
  await expect(
    books.nth(0).locator('[data-test="audible-add-chaptarr"], [data-test="audible-in-chaptarr"]'),
  ).toHaveCount(1);
  await books.nth(0).getByTestId('audible-audiobook-interactive').click();

  const versions = page.getByTestId('audiobook-versions');
  await expect(versions).toContainText('Versions de La Lanterne');
  await expect(versions.getByTestId('audiobook-versions-summary')).toContainText(
    '« La Lanterne » sur 1 indexeur : 4 résultats.',
  );
  const rows = versions.getByTestId('release-row');
  await expect(rows).toHaveCount(4);
  const accepted = acceptedVersions(page, versions);
  await expect(accepted).toHaveCount(2);
  await expect(accepted.first()).toContainText('Maëlle Kerbrat - La Lanterne (Tome 1)');
  await expect(accepted.first().getByTestId('audiobook-version-format')).toHaveText('M4B');
  // Motifs de rejet au survol de l'icône (et en clair sur mobile).
  const rejected = (reason: string) =>
    versions.locator(`[data-test="release-rejected"][title*="${reason}"]`);
  await expect(rejected('Mot exclu : extrait')).toHaveCount(1);
  await expect(rejected('Trop petit')).toHaveCount(1);
  await expect(rejected('Autre tome de la série')).toHaveCount(1);
  // Filtre « Acceptées » : les rejetées disparaissent, « Toutes » les rend.
  await versions.getByTestId('audiobook-versions-scope-accepted').click();
  await expect(rows).toHaveCount(2);
  await versions.getByTestId('audiobook-versions-scope-all').click();
  await expect(rows).toHaveCount(4);

  // « Télécharger » la meilleure version : envoyée à qBittorrent, état sur le tome.
  await accepted.first().getByTestId('release-grab').click();
  await expect(page.getByTestId('toast-region')).toContainText('Version envoyée à qBittorrent');
  await versions.getByTestId('dialog-close').click();
  await expect(versions).toBeHidden();
  await expect(books.nth(0).getByTestId('audiobook-download-state')).toContainText(
    'En téléchargement',
  );

  await cleanUp(page, request, row);
});

test('Livres audio : « Importer dans BookOrbit » un téléchargement fini', async ({
  page,
  request,
}) => {
  // Réglages et faux services rétablis même après un échec (les tests suivants en dépendent).
  try {
    await importTask(page, false);
    await importDownload(page, request);
  } finally {
    await restoreImport(page, request);
  }
});

async function importDownload(page: Page, request: APIRequestContext): Promise<void> {
  await configureImport(page);
  const { row, books } = await followSeries(page);
  // Seconde version (`audio-1`) : la meilleure, laissée « En téléchargement »
  // par le test précédent, ne serait pas renvoyée au client.
  await downloadVersion(page, books, 1);
  await request.post(`${MOCKS_URL}/qbittorrent/__complete`);

  await books.nth(0).getByTestId('audible-book-link').click();
  await expect(page.getByTestId('audible-book-title')).toContainText('La Lanterne');
  await page.getByTestId('audible-book-import').filter({ visible: true }).click();
  await expect(page.getByTestId('toast-region')).toContainText('Import dans BookOrbit lancé');
  await expect(page.getByTestId('audiobook-download-state')).toContainText('Importé', {
    timeout: 20_000,
  });
  await expectUploaded(request);

  // Fin du suivi (le reste est rétabli par l'appelant).
  await page.getByTestId('audible-book-back').filter({ visible: true }).click();
  await cleanUp(page, request, row);
}

test('Livres audio : import automatique dans BookOrbit à la fin du téléchargement', async ({
  page,
  request,
}) => {
  try {
    await autoImport(page, request);
  } finally {
    await restoreImport(page, request);
  }
});

async function autoImport(page: Page, request: APIRequestContext): Promise<void> {
  await configureImport(page);
  const { row, books } = await followSeries(page);
  // `audio-1` : la seule version dont le faux disque a le fichier.
  await downloadVersion(page, books, 1);
  await request.post(`${MOCKS_URL}/qbittorrent/__complete`);

  // Tâche active par défaut ; « Lancer maintenant » fait le passage sans attendre le sondeur.
  await page.goto('/admin/settings/automation/tasks');
  const task = page.locator('[data-task="audiobook_import"]');
  await expect(task).toContainText('Import des livres audio');
  await expect(task.getByTestId('task-enabled').locator('input')).toBeChecked();
  const ran = page.waitForResponse((response) =>
    response.url().endsWith('/tasks/audiobook_import/run'),
  );
  await task.getByTestId('task-run').click();
  expect((await ran).ok()).toBe(true);
  await expect(task.getByTestId('task-status')).toContainText('Dernier passage');

  await page.goto('/audible');
  await row.getByRole('button').first().click();
  await expect(books.nth(0).getByTestId('audiobook-download-state')).toContainText('Importé', {
    timeout: 20_000,
  });
  await expectUploaded(request);
  await cleanUp(page, request, row);
}

test('Livres audio : recherche automatique et « Chercher les manquants »', async ({
  page,
  request,
}) => {
  try {
    await autoSearch(page);
  } finally {
    await restoreAutoSearch(page, request);
  }
});

async function autoSearch(page: Page): Promise<void> {
  const card = await audiobooksCard(page);
  await enableChain(page, card);

  // Tâche active par défaut, à côté de l'import.
  await page.goto('/admin/settings/automation/tasks');
  const task = page.locator('[data-task="audiobook_search"]');
  await expect(task).toContainText('Recherche des livres audio');
  await expect(task.getByTestId('task-enabled').locator('input')).toBeChecked();

  const { books } = await followSeries(page);
  // « Vérifier » relit la bibliothèque BookOrbit (index gardé 15 min, jumeaux du
  // test #533 retirés) ; le relevé lance aussi un passage de la recherche.
  await page.getByTestId('audible-check').filter({ visible: true }).click();
  await expect(page.getByTestId('toast-region')).toContainText('Vérification terminée');
  // Tome 2 sorti et absent : cherché par Hubarr ; tome 3 annoncé : à venir.
  await expect(books.nth(1)).toHaveAttribute('data-status', /searching|not_found/);
  await expect(books.nth(2).getByTestId('audible-book-status')).toHaveText('À venir');

  await page.getByTestId('audible-search-missing').filter({ visible: true }).click();
  await expect(page.getByTestId('toast-region')).toContainText(/tomes? mis en recherche/);
  // Relecture rapprochée pendant la recherche : issue affichée sans recharger.
  await expect(books.nth(1).getByTestId('audible-book-status')).toHaveText(
    'Aucune version acceptable',
    { timeout: 20_000 },
  );
  await expect(books.nth(0)).toHaveAttribute('data-status', /downloading|present/);

  // « Rechercher » un tome (#628) : sans version assez bonne, renvoi vers la
  // recherche interactive (rien n'est envoyé : la file du test suivant reste
  // intacte ; l'envoi est couvert par les tests Vitest).
  await books.nth(1).getByTestId('audible-audiobook-search').click();
  await expect(page.getByTestId('toast-region')).toContainText(
    'Choisissez une version avec la recherche interactive.',
  );

  // Fiche du tome : motif et prochain essai.
  await books.nth(1).getByTestId('audible-book-link').click();
  await expect(page.getByTestId('audible-book-auto-search')).toContainText(
    'Aucune version assez bonne pour un téléchargement automatique. Prochain essai le',
  );
}

/** Suivi retiré par l'API (même après un échec), chaîne coupée, faux qBittorrent remis à zéro. */
async function restoreAutoSearch(page: Page, request: APIRequestContext): Promise<void> {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const { follows } = (await (await page.request.get('/api/audible')).json()) as {
    follows: { id: number; title: string }[];
  };
  for (const follow of follows.filter((item) => item.title === 'Les Chroniques du Phare')) {
    await page.request.post(`/api/audible/${String(follow.id)}/delete`, {
      headers: { 'x-csrf-token': token },
    });
  }
  await saveSettings(page, { audiobooks: { enabled: false } });
  await request.post(`${MOCKS_URL}/qbittorrent/__reset`);
}

test('Livres audio : file d’attente, widget de l’accueil et retrait', async ({
  page,
  request,
  isMobile,
}) => {
  try {
    // Recherche automatique coupée : elle ne doit pas envoyer une autre version entre-temps.
    await audiobookTask(page, 'audiobook_search', false);
    await queueAndRemove(page, isMobile);
  } finally {
    await audiobookTask(page, 'audiobook_search', true);
    await restoreAutoSearch(page, request);
  }
});

async function queueAndRemove(page: Page, isMobile: boolean): Promise<void> {
  const card = await audiobooksCard(page);
  await enableChain(page, card);
  const { books } = await followSeries(page);
  await downloadVersion(page, books, 1);
  // Puce du tome : progression lue dans la file.
  await expect(books.nth(0).getByTestId('audiobook-download-state')).toContainText('35 %');

  await page.goto('/audible?onglet=queue');
  const rows = page.getByTestId('audiobook-queue-item');
  await expect(rows).toHaveCount(1);
  const row = rows.first();
  await expect(row.getByTestId('audiobook-queue-open')).toHaveText('La Lanterne');
  await expect(row.getByTestId('audiobook-queue-state')).toHaveText('En téléchargement');
  await expect(row.getByTestId('audiobook-queue-progress')).toHaveText('35 %');
  await expect(row).toContainText('qBittorrent');

  if (!isMobile) {
    await page.goto('/tableau-de-bord');
    const queueCard = page.getByTestId('card-queue');
    const line = queueCard.locator('[data-test="dashboard-queue-row"][data-kind="audiobook"]');
    await expect(line).toContainText('La Lanterne', { timeout: 15_000 });
    await queueCard.getByTestId('dashboard-queue-link-audiobooks').click();
    await expect(page).toHaveURL(/\/audible\?onglet=queue$/);
  }

  await row.getByTestId('audiobook-queue-remove').click();
  await row.getByTestId('audiobook-queue-delete-files').locator('input').check();
  await row.getByTestId('audiobook-queue-remove-confirm').click();
  await expect(page.getByTestId('toast-region')).toContainText(
    '« La Lanterne » retiré de la file.',
  );
  await expect(page.getByTestId('audiobook-queue-empty')).toBeVisible();
  // Retiré du client aussi.
  const list = (await (await page.request.get('/api/qbittorrent/torrents')).json()) as {
    torrents: { name: string }[];
  };
  expect(list.torrents.map((torrent) => torrent.name)).not.toContain('audio-1');
}
