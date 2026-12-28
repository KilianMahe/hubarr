// SPDX-License-Identifier: AGPL-3.0-or-later
// BookOrbit (#507, #508), sur le faux BookOrbit configuré avec une clé en
// lecture seule : widgets « Livres récents » et « Lecture en cours » ajoutés
// depuis le groupe « Livres » du catalogue (couvertures, livre audio sans
// couverture, progression, vignette vers la fiche du livre), tuile « Livres »
// des Indicateurs, pages BookOrbit de la famille Livres (groupe du menu et
// sélecteur Chaptarr / BookOrbit, onglets Livres, Lecture, Auteurs et Séries,
// état de lecture, recherche, type de livre des séries (#626), fiches livre,
// série et auteur, ligne de méta d'une série sans rognage (#630)), statistiques de
// lecture (#527 : onglet « Lecture » de la page Activité et widget de
// l'accueil), puce « Dans BookOrbit » de la fiche d'un livre Chaptarr (#528),
// onglet Découvrir et livres proches d'une fiche (Vikunja #298, clé
// personnelle), ses actions (Vikunja #302) et « Tester » qui avertit d'une clé en écriture. La disposition
// du compte est réinitialisée après chaque test ; rien n'est enregistré dans les paramètres.

import { expect, test } from '@playwright/test';
import {
  BOOKORBIT_PERSONAL_KEY,
  BOOKORBIT_PERSONAL_WRITE_KEY,
  BOOKORBIT_WRITE_KEY,
  MOCKS_URL,
} from './env';
import { librarySearch, openServicePage } from './nav';

test.afterEach(async ({ page }) => {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  await page.request.post('/api/tableau-de-bord/disposition/reinitialiser', {
    headers: { 'x-csrf-token': token },
  });
});

test('BookOrbit : widgets Livres récents et Lecture en cours, tuile Livres', async ({ page }) => {
  await page.goto('/tableau-de-bord');
  const grid = page.getByTestId('home-grid');
  await expect(grid.locator('[data-widget="attention"]')).toBeVisible();

  // Indicateurs (absents de la disposition par défaut) et les deux widgets Livres.
  await page.getByTestId('layout-edit').click();
  await page.getByTestId('layout-add').click();
  const catalog = page.getByTestId('layout-catalog');
  await catalog.getByTestId('layout-catalog-stats').click();
  const group = catalog.getByTestId('layout-catalog-group-books');
  await expect(group).toContainText('Livres');
  await group.getByTestId('layout-catalog-bookorbit_recent').click();
  await group.getByTestId('layout-catalog-bookorbit_reading').click();
  await page.getByTestId('layout-catalog-confirm').click();
  await page.getByTestId('layout-save').click();
  await expect(page.getByTestId('layout-toolbar')).toBeHidden();

  // Tuile Livres : sept livres présents, dont deux livres audio (le livre disparu ne compte pas).
  const tile = grid.getByTestId('home-stat-books');
  await expect(tile).toContainText('Livres');
  await expect(tile).toContainText('5 ebooks · 2 livres audio');

  const recent = page.getByTestId('card-bookorbit-recent');
  await expect(recent).toContainText('Livres récents');
  // Le plus récent d'abord ; le livre disparu du disque n'apparaît pas.
  await expect(recent.getByTestId('bookorbit-recent-item').first()).toContainText(
    'The Time Machine',
  );
  await expect(recent.getByTestId('bookorbit-recent-item')).toHaveCount(7);
  await expect(recent).not.toContainText('pg1342.epub');

  const reading = page.getByTestId('card-bookorbit-reading');
  await expect(reading).toContainText('Lecture en cours');
  const items = reading.getByTestId('bookorbit-reading-item');
  // Lecture la plus récente d'abord : le livre audio, puis les deux ebooks.
  await expect(items).toHaveCount(3);
  await expect(items.first()).toContainText('Happy Prince and Other Tales');
  await expect(items.first().getByTestId('poster-progress')).toBeVisible();
  // Couvertures servies par Hubarr, jamais par BookOrbit (v-img ne crée l'image
  // qu'une fois visible : la carte est amenée à l'écran).
  await reading.scrollIntoViewIfNeeded();
  const cover = reading.locator('img[src*="thumbnail"]').first();
  await expect(cover).toHaveAttribute('src', /^api\/bookorbit\/books\/\d+\/thumbnail/);
  // La vignette ouvre la fiche du livre BookOrbit.
  await items.nth(1).click();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/5$/);
  await expect(page.getByTestId('bookorbit-book-title')).toHaveText('Pride and Prejudice');
});

test('BookOrbit : menu Livres, onglets Livres et Lecture, fiches livre, série et auteur', async ({
  page,
  isMobile,
}) => {
  await page.goto('/livres');
  await expect(page.getByTestId('books-grid')).toBeVisible();
  if (isMobile) {
    // Titre « Livres », sélecteur segmenté Chaptarr / BookOrbit sous le titre.
    await expect(page.getByTestId('page-title')).toHaveText('Livres');
    await page.getByTestId('books-source-bookorbit').click();
  } else {
    // Menu : groupe « Livres », une ligne par service, comme les instances de Radarr.
    const drawer = page.getByTestId('nav-drawer');
    const group = drawer.locator('[data-drawer-item="books"]');
    await expect(group).toContainText('Livres');
    const row = drawer.locator('[data-drawer-item="bookorbit"]');
    if (!(await row.isVisible())) await group.click();
    await expect(drawer.locator('[data-drawer-item="chaptarr"]')).toContainText('Chaptarr');
    // Audible est aussi une ligne du groupe Livres (#532).
    await expect(drawer.locator('[data-drawer-item="audible"]')).toContainText('Audible');
    await expect(page.getByTestId('page-title')).toHaveText('Chaptarr');
    await row.click();
  }
  await expect(page).toHaveURL(/\/livres\/bookorbit$/);
  await expect(page.getByTestId('page-title')).toHaveText(isMobile ? 'Livres' : 'BookOrbit');
  // Retour vers Chaptarr par le sélecteur de l'en-tête.
  if (!isMobile) {
    await page.getByTestId('books-switcher').click();
    await expect(page.getByTestId('books-source-chaptarr')).toBeVisible();
    await page.keyboard.press('Escape');
  }

  // Onglet Livres : les livres présents ; état « Terminés » : un seul résultat.
  const grid = page.getByTestId('bookorbit-grid');
  await expect(grid.getByTestId('bookorbit-book-card')).toHaveCount(7);
  await page.getByTestId('bookorbit-status-finished').click();
  await expect(page).toHaveURL(/status=finished/);
  await expect(grid.getByTestId('bookorbit-book-card')).toHaveCount(1);
  await expect(grid).toContainText("Alice's Adventures in Wonderland");

  // Onglet Lecture : en cours (la lecture la plus récente d'abord), à lire, suite de série.
  const nav = 'bookorbit-nav';
  await openServicePage(page, isMobile, { nav, tab: 'Lecture', bottomLabel: 'Lecture' });
  await expect(page).toHaveURL(/\/livres\/bookorbit\/lecture$/);
  const reading = page.getByTestId('reading-shelf-reading');
  await expect(reading).toContainText('En cours');
  await expect(reading.getByTestId('reading-shelf-item').first()).toContainText(
    'Happy Prince and Other Tales',
  );
  await expect(page.getByTestId('reading-shelf-want-to-read')).toContainText('Moby Dick');
  await expect(page.getByTestId('reading-shelf-up-next')).toContainText('Dracula');

  // Recherche par titre (barre du haut sur mobile).
  await openServicePage(page, isMobile, { nav, tab: 'Livres', bottomLabel: 'Livres' });
  await expect(page).toHaveURL(/\/livres\/bookorbit$/);
  await (await librarySearch(page, isMobile, 'bookorbit-search')).fill('franken');
  await expect(page).toHaveURL(/q=franken/);
  await expect(grid.getByTestId('bookorbit-book-card')).toHaveCount(1);
  await grid.getByTestId('bookorbit-book-card').click();

  // Fiche livre : auteur, série, progression ; aucun chemin de fichier.
  await expect(page).toHaveURL(/\/livres\/bookorbit\/7$/);
  const detail = page.getByTestId('bookorbit-book-detail');
  await expect(page.getByTestId('bookorbit-book-title')).toContainText('Frankenstein');
  await expect(detail.getByTestId('bookorbit-book-state')).toContainText('En cours');
  await expect(detail.getByTestId('bookorbit-book-reading')).toContainText('8');
  await expect(detail).not.toContainText('/books/');

  // Série mixte « Gothic Tales » : livres dans l'ordre des tomes, puis livres
  // audio, chacun avec ses lus (#625) ; ensuite l'auteur de Dracula.
  await detail.getByTestId('bookorbit-book-series').click();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/series\/1$/);
  await expect(page.getByTestId('bookorbit-series-title')).toHaveText('Gothic Tales');
  await expect(page.getByTestId('bookorbit-series-books')).toHaveCount(0);
  const audiobooks = page.getByTestId('bookorbit-series-audiobooks');
  await expect(audiobooks).toContainText('Livres audio');
  await expect(audiobooks.getByTestId('bookorbit-book-row')).toHaveCount(1);
  await expect(audiobooks.getByTestId('bookorbit-book-row')).toContainText(
    'Happy Prince and Other Tales',
  );
  await expect(audiobooks.getByTestId('bookorbit-series-section-read')).toHaveText('0 lus sur 1');
  const ebooks = page.getByTestId('bookorbit-series-ebooks');
  await expect(ebooks.getByTestId('bookorbit-series-section-read')).toHaveText('0 lus sur 2');
  const rows = ebooks.getByTestId('bookorbit-book-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('Frankenstein');
  await expect(rows.nth(1)).toContainText('Dracula');
  await rows.nth(1).click();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/11$/);
  await page.getByTestId('bookorbit-book-author').click();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/auteurs\/\d+$/);
  await expect(page.getByTestId('bookorbit-author-title')).toHaveText('Bram Stoker');
  await expect(
    page.getByTestId('bookorbit-author-books').getByTestId('bookorbit-book-row'),
  ).toHaveCount(1);
});

test('BookOrbit : ligne de méta d’une série, élément long replié sans rognage', async ({
  page,
}) => {
  // #630 : en 390 px, la liste des auteurs de « Gothic Tales » se replie ; aucune
  // de ses lignes ne doit commencer sous la marge masquée de `MetaLine`.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/livres/bookorbit/series/1');
  const meta = page.getByTestId('bookorbit-series-meta');
  await expect(meta).toContainText('Mary Wollstonecraft Shelley');
  // Types structurels minimaux : la config TypeScript des E2E n'inclut pas le DOM.
  interface Box {
    left: number;
    top: number;
  }
  interface Item {
    textContent: string | null;
  }
  interface Line {
    getBoundingClientRect(): Box;
    querySelectorAll(selector: string): Iterable<Item>;
    ownerDocument: {
      createRange(): { selectNodeContents(node: Item): void; getClientRects(): Iterable<Box> };
    };
  }
  const overflow = await meta.evaluate((element) => {
    const line = element as unknown as Line;
    const left = line.getBoundingClientRect().left;
    let worst = 0;
    for (const item of line.querySelectorAll(':scope > .meta-line__items > *')) {
      const range = line.ownerDocument.createRange();
      range.selectNodeContents(item);
      const rects = [...range.getClientRects()];
      for (const rect of rects) worst = Math.max(worst, left - rect.left);
      const lines = new Set(rects.map((rect) => Math.round(rect.top)));
      if (item.textContent?.includes('Oscar Wilde') && lines.size < 2) return -1;
    }
    return worst;
  });
  // -1 : la liste ne se replie plus, le test ne vérifierait plus rien.
  expect(overflow).toBeGreaterThanOrEqual(0);
  expect(overflow).toBeLessThan(0.5);
});

test('BookOrbit : onglets Auteurs et Séries, type de livre des séries', async ({
  page,
  isMobile,
}) => {
  await page.goto('/livres/bookorbit');
  await expect(page.getByTestId('bookorbit-grid')).toBeVisible();
  const nav = 'bookorbit-nav';

  // Auteurs par nom ; portrait servi par Hubarr quand BookOrbit en a un.
  await openServicePage(page, isMobile, { nav, tab: 'Auteurs', bottomLabel: 'Auteurs' });
  await expect(page).toHaveURL(/\/livres\/bookorbit\/auteurs$/);
  const authors = page.getByTestId('bookorbit-author-card');
  await expect(authors).toHaveCount(7);
  await expect(authors.first()).toContainText('Bram Stoker');
  await expect(authors.first().locator('img')).toHaveAttribute(
    'src',
    /^api\/bookorbit\/authors\/2\/thumbnail/,
  );
  await (await librarySearch(page, isMobile, 'bookorbit-groups-search')).fill('wells');
  await expect(page).toHaveURL(/q=wells/);
  await expect(authors).toHaveCount(1);
  await authors.first().click();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/auteurs\/\d+$/);
  await expect(page.getByTestId('bookorbit-author-title')).toHaveText('H. G. Wells');

  // Séries (les fiches n'ont pas d'onglets : retour à la liste) : « Gothic Tales » mène à sa fiche.
  await page.goBack();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/auteurs\?q=wells$/);
  await openServicePage(page, isMobile, { nav, tab: 'Séries', bottomLabel: 'Séries' });
  await expect(page).toHaveURL(/\/livres\/bookorbit\/series$/);
  const series = page.getByTestId('bookorbit-series-card');
  await expect(series).toHaveCount(1);
  await expect(series.first()).toContainText('Gothic Tales');
  await expect(series.first()).toContainText('0 lus sur 3');
  // Type de livre (#626) : la série mixte reste, ses chiffres ne comptent que ce type.
  await page.getByTestId('bookorbit-series-kind-audiobook').click();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/series\?kind=audiobook$/);
  await expect(series).toHaveCount(1);
  await expect(series.first()).toContainText('0 lus sur 1');
  await page.getByTestId('bookorbit-series-kind-ebook').click();
  await expect(page).toHaveURL(/kind=ebook$/);
  await expect(series.first()).toContainText('0 lus sur 2');
  await series.first().click();
  await expect(page).toHaveURL(/\/livres\/bookorbit\/series\/1$/);
  await expect(page.getByTestId('bookorbit-series-title')).toHaveText('Gothic Tales');
});

test('BookOrbit : clé personnelle du Profil, onglet « Mon BookOrbit » d’Activité, sa période, ses livres et widget', async ({
  page,
  isMobile,
}) => {
  // Sans clé personnelle : ni onglet, ni widget.
  await page.goto('/activite/mon-bookorbit');
  await expect(page.getByTestId('activity-page')).not.toHaveAttribute(
    'data-section',
    'mine-bookorbit',
  );

  // Profil : une clé refusée n'est pas enregistrée ; celle du lecteur l'est.
  await page.goto('/profil');
  const card = page.getByTestId('profile-bookorbit');
  await expect(card.getByTestId('profile-bookorbit-account')).toContainText(
    'Aucune clé enregistrée',
  );
  const field = card.getByTestId('profile-bookorbit-key').locator('input');
  await field.fill('bok_wrong');
  await card.getByTestId('profile-bookorbit-save').click();
  await expect(card).toContainText('BookOrbit refuse cette clé.');
  await field.fill(BOOKORBIT_PERSONAL_KEY);
  await card.getByTestId('profile-bookorbit-save').click();
  await expect(card.getByTestId('profile-bookorbit-account')).toHaveText(
    'Compte BookOrbit : Alice',
  );
  await expect(field).toHaveValue('');

  try {
    await page.goto('/activite/mon-bookorbit');
    await expect(page.getByTestId('activity-page')).toHaveAttribute(
      'data-section',
      'mine-bookorbit',
    );
    const tab = isMobile
      ? page.getByTestId('route-tabs').getByRole('link', { name: 'Mon BookOrbit' })
      : page.getByTestId('activity-nav').getByRole('tab', { name: 'Mon BookOrbit' });
    await expect(tab).toBeVisible();
    // Faux BookOrbit : 25 min aujourd'hui, six jours lus d'affilée, 2 livres terminés.
    const tiles = page.getByTestId('activity-reading-tiles');
    await expect(tiles.locator('[data-tile]')).toHaveCount(6);
    await expect(tiles.locator('[data-tile="today"]')).toContainText('25m');
    await expect(tiles.locator('[data-tile="streak"]')).toContainText('6 jours');
    await expect(tiles.locator('[data-tile="completed"]')).toContainText('2');
    await expect(tiles.locator('[data-tile="completed"]')).toContainText('2 en cours');
    await expect(page.getByTestId('activity-reading-daily')).toContainText('Lecture par jour');
    const heatmap = page.getByTestId('reading-heatmap');
    await expect(heatmap).toHaveAttribute('role', 'img');
    await expect(heatmap.locator('[data-day]')).toHaveCount(365);
    await expect(heatmap.locator('[data-day][data-level="0"]').first()).toBeAttached();

    // Période (#578) : 12 derniers mois par défaut, bilan et blocs de BookOrbit 3.13.
    const summary = page.getByTestId('activity-reading-summary');
    await expect(summary.locator('[data-tile]')).toHaveCount(4);
    await expect(summary.locator('[data-tile="finished"]')).toContainText('Objectif : 24 livres');
    await expect(page.getByTestId('reading-rhythm').locator('.reading-rhythm__cell')).toHaveCount(
      168,
    );
    await expect(page.getByTestId('reading-genres')).toContainText('Robin Hobb');
    await expect(page.getByTestId('reading-genres')).toContainText('Sans genre');
    const stops = page.getByTestId('reading-stops');
    await expect(stops.locator('[data-stage="finished"]')).toContainText('7 livres');
    await stops.getByRole('button', { name: 'Écoute' }).click();
    await expect(stops.locator('[data-stage="finished"]')).toContainText('3 livres');
    await expect(page.getByTestId('reading-sessions-typical')).toContainText('Session typique');
    // Année précédente : calendrier du 1er janvier au 31 décembre.
    const lastYear = new Date().getUTCFullYear() - 1;
    await page.getByTestId('activity-reading-period').click();
    await page.getByRole('option', { name: String(lastYear) }).click();
    await expect(page.getByTestId('activity-reading-year')).toContainText(
      `Calendrier · ${String(lastYear)}`,
    );
    const leap = new Date(Date.UTC(lastYear, 1, 29)).getUTCMonth() === 1;
    await expect(page.getByTestId('reading-heatmap').locator('[data-day]')).toHaveCount(
      leap ? 366 : 365,
    );

    // Livres du compte (#579) : en cours, suite des séries, historique.
    const nightstand = page.getByTestId('activity-reading-nightstand');
    const current = nightstand.getByTestId('reading-nightstand-book');
    await expect(current).toHaveCount(3);
    await expect(current.first()).toContainText('Happy Prince and Other Tales');
    await expect(current.first()).toContainText('restantes');
    // Avancement d'écoute du livre audio, que la liste de BookOrbit donne à 0 %.
    await expect(current.first()).toContainText('31%');
    await expect(nightstand.locator('[data-book="7"]')).toContainText('Délaissé');
    await expect(
      page.getByTestId('activity-reading-up-next').getByTestId('reading-up-next-book'),
    ).toContainText('Gothic Tales · tome 2');
    const history = page.getByTestId('activity-reading-history');
    await expect(history.getByTestId('reading-history-summary').locator('[data-tile]')).toHaveCount(
      4,
    );
    await expect(history.getByTestId('reading-history-item')).toHaveCount(6);
    await expect(history.locator('[data-outcome="abandoned"]')).toContainText('23 %');
    await expect(history.getByTestId('reading-history-reread')).toHaveText('Lecture n° 2');
    await history
      .getByTestId('reading-history-outcome')
      .getByRole('button', { name: /^Abandonnées/ })
      .click();
    await expect(history.getByTestId('reading-history-item')).toHaveCount(1);
    await history.getByTestId('reading-history-year').click();
    await page.getByRole('option', { name: '2025' }).click();
    await expect(history.getByTestId('reading-history-empty')).toBeVisible();
    // Un livre en cours ouvre sa fiche BookOrbit.
    await nightstand.locator('[data-book="5"] button').click();
    await expect(page).toHaveURL(/\/livres\/bookorbit\/5$/);

    // Widget « Statistiques de lecture », ajouté depuis le groupe « Livres ».
    await page.goto('/tableau-de-bord');
    await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
    await page.getByTestId('layout-edit').click();
    await page.getByTestId('layout-add').click();
    const catalog = page.getByTestId('layout-catalog');
    await catalog
      .getByTestId('layout-catalog-group-books')
      .getByTestId('layout-catalog-bookorbit_stats')
      .click();
    await page.getByTestId('layout-catalog-confirm').click();
    await page.getByTestId('layout-save').click();
    await expect(page.getByTestId('layout-toolbar')).toBeHidden();
    const widget = page.getByTestId('card-bookorbit-stats');
    await expect(widget).toContainText('Statistiques de lecture');
    await expect(widget.getByTestId('bookorbit-stats-streak')).toContainText('6 jours');
    await expect(widget.getByTestId('bookorbit-stats-daily')).toBeVisible();
    await widget.getByRole('link', { name: 'Mon BookOrbit' }).click();
    await expect(page).toHaveURL(/\/activite\/mon-bookorbit$/);
  } finally {
    // La clé retirée, l'onglet disparaît (base partagée avec les autres tests).
    await page.goto('/profil');
    await page.getByTestId('profile-bookorbit-remove').click();
    await expect(page.getByTestId('profile-bookorbit-account')).toContainText(
      'Aucune clé enregistrée',
    );
  }
});

test('BookOrbit : puce « Dans BookOrbit » sur la fiche d’un livre Chaptarr (#528)', async ({
  page,
  request,
}) => {
  // Jumeaux de deux livres du faux Chaptarr, ajoutés pour ce test seulement.
  await request.post(`${MOCKS_URL}/bookorbit/__chaptarr-twins`, { data: { on: true } });
  try {
    const chip = page.getByTestId('book-bookorbit');

    // Absent de BookOrbit : pas de puce, une fois la réponse reçue.
    const absent = page.waitForResponse(/\/api\/livres\/11\/bookorbit$/);
    await page.goto('/livres/11');
    await absent;
    await expect(page.getByTestId('book-title')).toHaveText('Les Marées de septembre');
    await expect(chip).toHaveCount(0);

    // Ebook lu, reconnu malgré le sous-titre de BookOrbit.
    await page.goto('/livres/22');
    await expect(chip).toHaveText('Dans BookOrbit · lu');
    await expect(chip).toHaveAttribute('data-method', 'title');

    // Livre audio commencé : avancement, puis fiche BookOrbit au clic.
    await page.goto('/livres/31');
    await expect(chip).toHaveText('Dans BookOrbit · 64 %');
    await expect(chip).toHaveAttribute('title', /reconnu par titre et auteur/);
    await chip.click();
    await expect(page).toHaveURL(/\/livres\/bookorbit\/101$/);
    await expect(page.getByTestId('bookorbit-book-title')).toHaveText(
      'Éloge de la lenteur numérique',
    );
  } finally {
    await request.post(`${MOCKS_URL}/bookorbit/__reset`);
  }
});

test('BookOrbit : « Tester » avertit d’une clé en écriture', async ({ page }) => {
  await page.goto('/admin/settings/services');
  const card = page.locator('[data-service-card="bookorbit"]');
  await card.waitFor();
  const key = card.locator('input[name="bookorbit-apiKey"]');
  if (!(await key.isVisible())) await card.locator('.v-expansion-panel-title').click();

  // Clé enregistrée (lecture seule) : connecté, sans avertissement.
  await card.getByTestId('service-test').click();
  await expect(card.getByTestId('test-result')).toContainText('Connecté');
  await expect(card.getByTestId('test-warning-key_write')).toHaveCount(0);

  // Clé en écriture saisie, non enregistrée : avertissement.
  await key.fill(BOOKORBIT_WRITE_KEY);
  await card.getByTestId('service-test').click();
  await expect(card.getByTestId('test-warning-key_write')).toContainText(
    'une clé en lecture seule suffit',
  );
});

// Vikunja #298 : suggestions de BookOrbit 3.14, lues avec la clé personnelle du compte.
test('BookOrbit : Découvrir, suggestions, sorties et livres proches', async ({
  page,
  isMobile,
}) => {
  const csrf = async () =>
    ((await (await page.request.get('/api/auth/csrf')).json()) as { token: string }).token;
  await page.goto('/livres/bookorbit');
  await expect(page.getByTestId('bookorbit-grid')).toBeVisible();
  await openServicePage(page, isMobile, {
    nav: 'bookorbit-nav',
    tab: 'Découvrir',
    bottomLabel: 'Découvrir',
  });
  await expect(page).toHaveURL(/\/livres\/bookorbit\/decouvrir$/);
  // Sans clé personnelle : explication et lien vers le profil.
  await expect(page.getByTestId('bookorbit-discover-no_key')).toContainText('permission Discover');
  await expect(page.getByTestId('bookorbit-discover-profile')).toHaveAttribute('href', /profil$/);

  const saved = await page.request.post('/api/profil/bookorbit', {
    data: { apiKey: BOOKORBIT_PERSONAL_KEY },
    headers: { 'x-csrf-token': await csrf() },
  });
  expect(saved.ok()).toBe(true);
  try {
    // Rien de gardé par BookOrbit : la recherche se lance au clic, puis se poursuit.
    await page.reload();
    const rows = page.getByTestId('bookorbit-suggestion');
    await page.getByTestId('bookorbit-discover-search').click();
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Carmilla');
    await expect(rows.first().locator('img')).toHaveAttribute(
      'src',
      'api/livres/bookorbit/decouvrir/couvertures/audible/51carmilla',
    );
    await page.getByTestId('bookorbit-discover-more').click();
    await expect(rows).toHaveCount(3);
    await expect(page.getByTestId('bookorbit-discover-more')).toHaveCount(0);

    // Affichage étendu : raison de chaque suggestion ; type et note minimale dans l'adresse.
    await expect(page.getByTestId('bookorbit-suggestion-grid')).toBeVisible();
    if (isMobile) await page.getByTestId('bookorbit-discover-view-menu').click();
    await page.getByTestId('view-extended').click();
    await expect(rows.first()).toContainText('Parce que vous avez aimé « Dracula »');
    await page.getByTestId('bookorbit-discover-kind-ebook').click();
    await expect(page).toHaveURL(/decouvrir\?kind=ebook$/);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('The Haunting of Hill House');
    await page.goto('/livres/bookorbit/decouvrir?rating=4');
    await page.getByTestId('bookorbit-discover-search').click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Carmilla');

    // Sorties de ses auteurs, gardées dans l'adresse.
    await page.getByTestId('bookorbit-discover-releases').click();
    await expect(page).toHaveURL(/decouvrir\?list=releases&rating=4$/);
    await expect(page.getByTestId('discover-upcoming')).toHaveCount(0);
    await page.goto('/livres/bookorbit/decouvrir?list=releases');
    await expect(page.getByTestId('discover-upcoming')).toContainText('The Lost Letters');
    await expect(page.getByTestId('discover-recent')).toContainText('The Last Man');

    // Détail : page publique du livre, et fiche du livre à l'origine de la suggestion.
    await page
      .getByTestId('discover-upcoming')
      .getByTestId('bookorbit-suggestion')
      .getByRole('button')
      .click();
    await expect(page.getByTestId('bookorbit-suggestion-audible')).toHaveAttribute(
      'href',
      'https://www.audible.com/pd/B0MOCK0011',
    );
    await page.getByTestId('bookorbit-suggestion-source').click();
    await expect(page).toHaveURL(/\/livres\/bookorbit\/11$/);

    // Livres proches, cherchés au clic.
    const similar = page.getByTestId('bookorbit-book-suggestions');
    await expect(rows).toHaveCount(0);
    await similar.getByTestId('bookorbit-book-suggestions-search').click();
    await expect(rows).toHaveCount(2);
  } finally {
    await page.request.post('/api/profil/bookorbit/delete', {
      headers: { 'x-csrf-token': await csrf() },
    });
  }
});

// Vikunja #302 : actions faites avec une clé personnelle en écriture.
test('BookOrbit : Découvrir, demander, enregistrer et masquer un livre', async ({ page }) => {
  const csrf = async () =>
    ((await (await page.request.get('/api/auth/csrf')).json()) as { token: string }).token;
  await page.request.post(`${MOCKS_URL}/bookorbit/__reset`);
  const stored = await page.request.post('/api/profil/bookorbit', {
    data: { apiKey: BOOKORBIT_PERSONAL_WRITE_KEY },
    headers: { 'x-csrf-token': await csrf() },
  });
  expect(stored.ok()).toBe(true);
  try {
    await page.goto('/livres/bookorbit/decouvrir?list=releases');
    const rows = page.getByTestId('bookorbit-suggestion');
    const detail = page.getByTestId('bookorbit-suggestion-detail');
    await expect(rows).toHaveCount(2);

    // Demande : livre audio proposé d'office, puis badge sur la suggestion.
    const letters = page.getByTestId('discover-upcoming').getByTestId('bookorbit-suggestion');
    await letters.getByRole('button').click();
    await detail.getByTestId('bookorbit-suggestion-ask').click();
    const dialog = page.getByTestId('bookorbit-request-dialog');
    await expect(dialog.getByTestId('bookorbit-request-kind-audiobook')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await dialog.getByTestId('bookorbit-request-submit').click();
    await expect(dialog).toBeHidden();
    await expect(detail.getByTestId('bookorbit-suggestion-request-audiobook')).toContainText(
      'En attente',
    );

    // Enregistré : dans la liste du même nom.
    await detail.getByTestId('bookorbit-suggestion-save').click();
    await expect(detail.getByTestId('bookorbit-suggestion-save')).toContainText('Ne plus garder');
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await page.getByTestId('bookorbit-discover-saved').click();
    await expect(page).toHaveURL(/decouvrir\?list=saved$/);
    await expect(rows).toHaveCount(1);
    await expect(page.getByTestId('discover-saved')).toContainText('The Lost Letters');

    // Masqué (il quitte aussi les livres enregistrés), puis rétabli depuis la fenêtre.
    await rows.first().getByRole('button').click();
    await detail.getByTestId('bookorbit-suggestion-hide').click();
    await page.getByTestId('bookorbit-hide-read').click();
    await expect(detail).toBeHidden();
    await expect(rows).toHaveCount(0);
    await page.getByTestId('bookorbit-discover-hidden').click();
    const hidden = page.getByTestId('bookorbit-hidden-book');
    await expect(hidden).toContainText('Déjà lu');
    await hidden.getByTestId('bookorbit-hidden-restore').click();
    await expect(hidden).toHaveCount(0);
    await page.goto('/livres/bookorbit/decouvrir?list=releases');
    await expect(rows).toHaveCount(2);
  } finally {
    await page.request.post(`${MOCKS_URL}/bookorbit/__reset`);
    await page.request.post('/api/profil/bookorbit/delete', {
      headers: { 'x-csrf-token': await csrf() },
    });
  }
});
