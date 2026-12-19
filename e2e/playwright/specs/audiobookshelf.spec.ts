// SPDX-License-Identifier: AGPL-3.0-or-later
// Audiobookshelf (#616), sur le faux Audiobookshelf configuré avec la clé
// d'un simple utilisateur : « Tester » sans avertissement pour cette clé,
// avertissement pour une clé d'administrateur saisie (rien n'est enregistré),
// et carte de la page Monitoring avec la version lue sur `/status`. Widgets
// de l'accueil (#617) : « Livres audio récents » et « Écoute en cours »
// ajoutés depuis le groupe « Livres » du catalogue, tuile « Livres audio »
// des Indicateurs, vignettes vers la fiche du livre. Pages de la famille
// Livres (#618) : ligne du menu et sélecteur de l'en-tête, onglets Livres
// (état d'écoute, recherche), Écoute, Auteurs et Séries, fiches livre, série
// et auteur. « Mon Audiobookshelf » (#619) : clé personnelle du Profil,
// onglet d'Activité (tuiles, période, écoutes en cours, livres terminés) et
// widget « Statistiques d'écoute ». La disposition du compte est
// réinitialisée après chaque test.

import { expect, test } from '@playwright/test';
import { AUDIOBOOKSHELF_ADMIN_KEY, AUDIOBOOKSHELF_READ_KEY } from './env';
import { librarySearch, openServicePage } from './nav';

test.afterEach(async ({ page }) => {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  await page.request.post('/api/tableau-de-bord/disposition/reinitialiser', {
    headers: { 'x-csrf-token': token },
  });
});

test('Audiobookshelf : widgets Livres audio récents et Écoute en cours, tuile Livres audio', async ({
  page,
}) => {
  await page.goto('/tableau-de-bord');
  const grid = page.getByTestId('home-grid');
  await expect(grid.locator('[data-widget="attention"]')).toBeVisible();

  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  const catalog = page.getByTestId('layout-catalog');
  await catalog.getByTestId('layout-catalog-stats').click();
  const group = catalog.getByTestId('layout-catalog-group-books');
  await expect(group).toContainText('Audiobookshelf');
  await group.getByTestId('layout-catalog-audiobookshelf_recent').click();
  await group.getByTestId('layout-catalog-audiobookshelf_listening').click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  // Tuile : huit entrées dans les deux bibliothèques de livres (podcasts exclus).
  const tile = grid.getByTestId('home-stat-audiobooks');
  await expect(tile).toContainText('Livres audio');
  await expect(tile).toContainText('8');
  await expect(tile).toContainText('2 bibliothèques');

  // Le plus récent d'abord ; l'ebook seul et le livre aux fichiers manquants sont écartés.
  const recent = page.getByTestId('card-audiobookshelf-recent');
  await expect(recent).toContainText('Livres audio récents');
  const recentItems = recent.getByTestId('audiobookshelf-recent-item');
  await expect(recentItems).toHaveCount(6);
  await expect(recentItems.first()).toContainText('Project Hail Mary');
  await expect(recent).not.toContainText('Ebook Only');
  await expect(recent).not.toContainText('Missing Files');

  // Écoute la plus récente d'abord, avec la barre d'avancement.
  const listening = page.getByTestId('card-audiobookshelf-listening');
  await expect(listening).toContainText('Écoute en cours');
  const items = listening.getByTestId('audiobookshelf-listening-item');
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText('The Martian');
  await expect(items.first().getByTestId('poster-progress')).toBeVisible();
  // Couvertures servies par Hubarr, jamais par Audiobookshelf ; aucun lien
  // vers Audiobookshelf : la vignette ouvre la fiche du livre dans Hubarr.
  await listening.scrollIntoViewIfNeeded();
  await expect(listening.locator('img').first()).toHaveAttribute(
    'src',
    /^api\/audiobookshelf\/items\/[\w-]+\/cover/,
  );
  await expect(listening.locator('a')).toHaveCount(0);
  await items.first().click();
  await expect(page).toHaveURL(/\/livres\/audiobookshelf\/198bc113-49b2-40bd-9c40-e80ff514eb6a$/);
  await expect(page.getByTestId('audiobookshelf-book-title')).toHaveText('The Martian');
});

test('Audiobookshelf : menu Livres, onglets Livres et Écoute, fiches livre, série et auteur', async ({
  page,
  isMobile,
}) => {
  await page.goto('/livres/bookorbit');
  await expect(page.getByTestId('bookorbit-grid')).toBeVisible();
  if (isMobile) {
    await page.getByTestId('books-source-audiobookshelf').click();
  } else {
    // Menu : une ligne Audiobookshelf dans le groupe « Livres ».
    const drawer = page.getByTestId('nav-drawer');
    const row = drawer.locator('[data-drawer-item="audiobookshelf"]');
    if (!(await row.isVisible())) await drawer.locator('[data-drawer-item="books"]').click();
    await expect(row).toContainText('Audiobookshelf');
    await row.click();
  }
  await expect(page).toHaveURL(/\/livres\/audiobookshelf$/);
  await expect(page.getByTestId('page-title')).toHaveText(isMobile ? 'Livres' : 'Audiobookshelf');
  if (!isMobile) {
    await page.getByTestId('books-switcher').click();
    await expect(page.getByTestId('books-source-audiobookshelf')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('audiobookshelf-summary')).toContainText('6 livres audio');
  }

  // Onglet Livres : les livres audio présents (ebook seul et fichiers manquants
  // écartés), couvertures servies par Hubarr ; « Terminés » : un seul.
  const grid = page.getByTestId('audiobookshelf-grid');
  await expect(grid.getByTestId('audiobookshelf-book-card')).toHaveCount(6);
  await expect(grid).not.toContainText('Ebook Only');
  await expect(grid.locator('img').first()).toHaveAttribute(
    'src',
    /^api\/audiobookshelf\/items\/[\w-]+\/cover/,
  );
  await page.getByTestId('audiobookshelf-status-finished').click();
  await expect(page).toHaveURL(/status=finished/);
  await expect(grid.getByTestId('audiobookshelf-book-card')).toHaveCount(1);
  await expect(grid).toContainText('The Final Empire');

  // Onglet Écoute : en cours (la plus récente d'abord), puis le tome suivant.
  const nav = 'audiobookshelf-nav';
  await openServicePage(page, isMobile, { nav, tab: 'Écoute', bottomLabel: 'Écoute' });
  await expect(page).toHaveURL(/\/livres\/audiobookshelf\/ecoute$/);
  const listening = page.getByTestId('listening-shelf-listening');
  await expect(listening.getByTestId('listening-shelf-item').first()).toContainText('The Martian');
  await expect(page.getByTestId('listening-shelf-continue-series')).toContainText(
    'The Well of Ascension',
  );

  // Recherche (barre du haut sur mobile), puis la fiche du livre.
  await openServicePage(page, isMobile, { nav, tab: 'Livres', bottomLabel: 'Livres' });
  await expect(page).toHaveURL(/\/livres\/audiobookshelf$/);
  await (await librarySearch(page, isMobile, 'audiobookshelf-search')).fill('empire');
  await expect(page).toHaveURL(/q=empire/);
  await expect(grid.getByTestId('audiobookshelf-book-card')).toHaveCount(1);
  await grid.getByTestId('audiobookshelf-book-card').click();

  // Fiche : état, narrateur, chapitres ; aucun chemin de fichier.
  await expect(page).toHaveURL(/\/livres\/audiobookshelf\/d6a4f5e7-9e0b-4fb0-8b3c-4d5e6f708192$/);
  const detail = page.getByTestId('audiobookshelf-book-detail');
  await expect(page.getByTestId('audiobookshelf-book-title')).toHaveText('The Final Empire');
  await expect(detail.getByTestId('audiobookshelf-book-state')).toContainText('Terminé');
  await expect(detail).toContainText('Lu par Ray Porter');
  await expect(detail.getByTestId('audiobookshelf-chapter')).toHaveCount(3);
  await expect(detail).not.toContainText('/audiobooks/');

  // Série « Mistborn » dans l'ordre des tomes, puis l'auteur.
  await detail.getByTestId('audiobookshelf-book-series').click();
  await expect(page).toHaveURL(/\/livres\/audiobookshelf\/series\/[\w-]+$/);
  await expect(page.getByTestId('audiobookshelf-series-title')).toHaveText('Mistborn');
  const rows = page
    .getByTestId('audiobookshelf-series-books')
    .getByTestId('audiobookshelf-book-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('The Final Empire');
  await expect(rows.nth(1)).toContainText('The Well of Ascension');
  await rows.nth(1).click();
  await expect(page.getByTestId('audiobookshelf-book-title')).toHaveText('The Well of Ascension');
  await page.getByTestId('audiobookshelf-book-author').click();
  await expect(page).toHaveURL(/\/livres\/audiobookshelf\/auteurs\/[\w-]+$/);
  await expect(page.getByTestId('audiobookshelf-author-title')).toHaveText('Brandon Sanderson');
  await expect(
    page.getByTestId('audiobookshelf-author-books').getByTestId('audiobookshelf-book-row'),
  ).toHaveCount(2);
});

test('Audiobookshelf : onglets Auteurs et Séries', async ({ page, isMobile }) => {
  await page.goto('/livres/audiobookshelf');
  await expect(page.getByTestId('audiobookshelf-grid')).toBeVisible();
  const nav = 'audiobookshelf-nav';

  // Auteurs de livres audio seulement ; portrait servi par Hubarr quand il existe.
  await openServicePage(page, isMobile, { nav, tab: 'Auteurs', bottomLabel: 'Auteurs' });
  await expect(page).toHaveURL(/\/livres\/audiobookshelf\/auteurs$/);
  const authors = page.getByTestId('audiobookshelf-author-card');
  await expect(authors).toHaveCount(4);
  await expect(authors.first()).toContainText('Andy Weir');
  await expect(authors.first().locator('img')).toHaveAttribute(
    'src',
    /^api\/audiobookshelf\/authors\/[\w-]+\/image/,
  );
  await expect(page.getByTestId('audiobookshelf-groups-content')).not.toContainText('Nobody');
  await (await librarySearch(page, isMobile, 'audiobookshelf-groups-search')).fill('austen');
  await expect(page).toHaveURL(/q=austen/);
  await expect(authors).toHaveCount(1);
  await authors.first().click();
  await expect(page.getByTestId('audiobookshelf-author-title')).toHaveText('Jane Austen');

  await page.goBack();
  await openServicePage(page, isMobile, { nav, tab: 'Séries', bottomLabel: 'Séries' });
  await expect(page).toHaveURL(/\/livres\/audiobookshelf\/series$/);
  const series = page.getByTestId('audiobookshelf-series-card');
  await expect(series).toHaveCount(1);
  await expect(series.first()).toContainText('1 sur 2 terminés');
  await series.first().click();
  await expect(page.getByTestId('audiobookshelf-series-title')).toHaveText('Mistborn');
});

test('Audiobookshelf : « Tester » avertit d’une clé d’administrateur', async ({ page }) => {
  await page.goto('/admin/settings/services');
  const card = page.locator('[data-service-card="audiobookshelf"]');
  await card.waitFor();
  const key = card.locator('input[name="audiobookshelf-apiKey"]');
  if (!(await key.isVisible())) await card.locator('.v-expansion-panel-title').click();

  // Clé enregistrée (simple utilisateur) : connecté, sans avertissement.
  await card.getByTestId('service-test').click();
  await expect(card.getByTestId('test-result')).toContainText('Connecté');
  await expect(card.getByTestId('test-warning-audiobookshelf_admin')).toHaveCount(0);
  await expect(card.getByTestId('test-warning-audiobookshelf_write')).toHaveCount(0);

  // Clé d'administrateur saisie, non enregistrée : avertissement.
  await key.fill(AUDIOBOOKSHELF_ADMIN_KEY);
  await card.getByTestId('service-test').click();
  await expect(card.getByTestId('test-warning-audiobookshelf_admin')).toContainText(
    "administrateur d'Audiobookshelf",
  );
});

test('Audiobookshelf : carte de la page Monitoring avec sa version', async ({ page }) => {
  await page.goto('/monitoring');
  await page.getByTestId('monitoring-refresh').click();
  const card = page.locator('[data-monitor="audiobookshelf"]');
  await expect(card.getByTestId('monitor-status')).toHaveText('En ligne');
  await expect(card.getByTestId('monitor-version')).toHaveText('2.39.0');
});

test('Audiobookshelf : clé personnelle du Profil, onglet « Mon Audiobookshelf » d’Activité et widget', async ({
  page,
  isMobile,
}) => {
  // Sans clé personnelle : pas d'onglet.
  await page.goto('/activite/mon-audiobookshelf');
  await expect(page.getByTestId('activity-page')).not.toHaveAttribute(
    'data-section',
    'mine-audiobookshelf',
  );

  // Profil : une clé refusée n'est pas enregistrée ; celle du simple utilisateur l'est.
  await page.goto('/profil');
  const card = page.getByTestId('profile-audiobookshelf');
  await expect(card.getByTestId('profile-audiobookshelf-account')).toContainText(
    'Aucune clé enregistrée',
  );
  const field = card.getByTestId('profile-audiobookshelf-key').locator('input');
  await field.fill('abs_wrong');
  await card.getByTestId('profile-audiobookshelf-save').click();
  await expect(card).toContainText('Audiobookshelf refuse cette clé.');
  await field.fill(AUDIOBOOKSHELF_READ_KEY);
  await card.getByTestId('profile-audiobookshelf-save').click();
  await expect(card.getByTestId('profile-audiobookshelf-account')).toHaveText(
    'Utilisateur Audiobookshelf : hubarr',
  );
  await expect(field).toHaveValue('');

  try {
    await page.goto('/activite/mon-audiobookshelf');
    await expect(page.getByTestId('activity-page')).toHaveAttribute(
      'data-section',
      'mine-audiobookshelf',
    );
    const tab = isMobile
      ? page.getByTestId('route-tabs').getByRole('link', { name: 'Mon Audiobookshelf' })
      : page.getByTestId('activity-nav').getByRole('tab', { name: 'Mon Audiobookshelf' });
    await expect(tab).toBeVisible();
    // Faux Audiobookshelf : 20 min aujourd'hui, cinq jours d'écoute d'affilée,
    // un livre terminé et deux en cours ; l'épisode de podcast est écarté.
    const tiles = page.getByTestId('activity-reading-tiles');
    await expect(tiles.locator('[data-tile]')).toHaveCount(6);
    await expect(tiles.locator('[data-tile="today"]')).toContainText('20m');
    await expect(tiles.locator('[data-tile="streak"]')).toContainText('5 jours');
    await expect(tiles.locator('[data-tile="active_days"]')).toContainText('Jours d’écoute');
    await expect(tiles.locator('[data-tile="completed"]')).toContainText('2 en cours');
    await expect(page.getByTestId('activity-reading-daily')).toContainText('Écoute par jour');

    // Période : 12 derniers mois, bilan sans objectif, ni carte des abandons.
    const summary = page.getByTestId('activity-reading-summary');
    await expect(summary.locator('[data-tile]')).toHaveCount(4);
    await expect(summary.locator('[data-tile="total"]')).toContainText('Temps d’écoute');
    await expect(summary.locator('[data-tile="finished"]')).not.toContainText('Objectif');
    await expect(page.getByTestId('reading-heatmap').locator('[data-day]')).toHaveCount(365);
    await expect(page.getByTestId('activity-reading-rhythm')).toContainText('Rythme d’écoute');
    await expect(page.getByTestId('reading-genres')).toContainText('Science Fiction');
    await expect(page.getByTestId('reading-genres')).toContainText('Sans genre');
    await expect(page.getByTestId('reading-sessions-typical')).toContainText('Session typique');
    await expect(page.getByTestId('activity-reading-stops')).toHaveCount(0);

    // Écoutes en cours et livres terminés ; un livre ouvre sa fiche.
    const current = page
      .getByTestId('activity-listening-in-progress')
      .getByTestId('listening-in-progress-book');
    await expect(current).toHaveCount(2);
    await expect(current.first()).toContainText('The Martian');
    const finished = page
      .getByTestId('activity-listening-history')
      .getByTestId('listening-history-book');
    await expect(finished).toHaveCount(1);
    await expect(finished).toContainText('The Final Empire');
    await expect(finished).toContainText('Écouté');
    await current.first().locator('button').click();
    await expect(page).toHaveURL(/\/livres\/audiobookshelf\/198bc113-49b2-40bd-9c40-e80ff514eb6a$/);

    // Widget « Statistiques d'écoute », ajouté depuis le groupe « Livres ».
    await page.goto('/tableau-de-bord');
    await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
    await page.getByTestId('layout-edit').click();
    await page.getByTestId('layout-add').click();
    await page
      .getByTestId('layout-catalog')
      .getByTestId('layout-catalog-group-books')
      .getByTestId('layout-catalog-audiobookshelf_stats')
      .click();
    await page.getByTestId('layout-catalog-confirm').click();
    await page.getByTestId('layout-save').click();
    await expect(page.getByTestId('layout-toolbar')).toBeHidden();
    const widget = page.getByTestId('card-audiobookshelf-stats');
    await expect(widget).toContainText('Statistiques d’écoute');
    await expect(widget.getByTestId('audiobookshelf-stats-streak')).toContainText('5 jours');
    await widget.getByRole('link', { name: 'Mon Audiobookshelf' }).click();
    await expect(page).toHaveURL(/\/activite\/mon-audiobookshelf$/);
  } finally {
    // La clé retirée, l'onglet disparaît (base partagée avec les autres tests).
    await page.goto('/profil');
    await page.getByTestId('profile-audiobookshelf-remove').click();
    await expect(page.getByTestId('profile-audiobookshelf-account')).toContainText(
      'Aucune clé enregistrée',
    );
  }
});
