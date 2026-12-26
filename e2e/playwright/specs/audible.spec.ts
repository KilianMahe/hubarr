// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (ticket #459), desktop et mobile, sur le faux catalogue
// (`e2e/mocks/src/audible/routes.ts`) : recherche dans le marché par défaut,
// rangement dans la famille Livres (#532), suivi d'une série (état
// initial, sans notification), bibliothèque (filtre
// en puces gardé dans l'URL, vues tableau et mur, #532, #558), fiche du suivi en page
// (`/audible/:id`, #532 : tomes, fiche fantôme écartée, prochain tome annoncé,
// « Ajouter à Chaptarr » pré-rempli, puis ajout d'un tome suivi seul alors que
// Chaptarr importe la série, #502), onglets « À venir » et « Sorties », tome
// annoncé dans le Calendrier (#460) qui ouvre sa fiche (`/audible/:id/livres/:asin`,
// #532 : état, chiffres clés, résumé, lien vers la série), ancien lien
// `?suivi=` redirigé, vérification, puis fin du suivi (le test se rejoue d'un
// projet à l'autre). Suivi par tome (#533) : signets des tomes (Maj+clic :
// plage), « Surveiller » du suivi, statut des tomes avec leur présence dans
// BookOrbit (jumeaux des tomes, `__audible-twins`), filtres « complets » et
// « tomes manquants ». Ajout en deux étapes et modification en masse de la
// surveillance depuis la bibliothèque (#544). État de la carte Audible dans
// Paramètres › Services : celui de l'interrupteur, sans sonde (#563). Lien
// « Ouvrir sur Audible » des onglets « À venir » et « Sorties » entier, dans la
// carte et dans une même colonne malgré un titre très long, à 390 px (#589).
// Recherche lente annulée par « Annuler » ou en fermant la boîte (#624).

import { expect, test, type Locator } from '@playwright/test';
import { MOCKS_URL } from './env';

/** Date locale dans `days` jours, au format « AAAA-MM-JJ » du catalogue Audible. */
function inDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

test('Audible : rechercher, suivre une série, bibliothèque, fiches du suivi et d’un tome, Chaptarr, vérifier, ne plus suivre', async ({
  page,
  isMobile,
}) => {
  await page.goto('/audible');
  await expect(page.getByTestId('audible-follows')).toBeVisible();
  // Famille Livres (#532) : « Livres » et sélecteur Chaptarr / BookOrbit / Audible.
  if (isMobile) {
    await expect(page.getByTestId('page-title')).toHaveText('Livres');
    await expect(page.getByTestId('books-source-audible')).toBeVisible();
  } else {
    await expect(page.getByTestId('page-title')).toHaveText('Audible');
    await page.getByTestId('books-switcher').click();
    await expect(page.getByTestId('books-source-chaptarr')).toBeVisible();
    await page.keyboard.press('Escape');
  }

  await page.getByTestId('audible-follow-open').click();
  const search = page.getByTestId('audible-search-dialog');
  await expect(search.getByTestId('audible-search-market')).toContainText('audible.fr');
  await search.getByTestId('audible-search-input').locator('input').fill('Chroniques du Phare');
  await search.getByTestId('audible-search-submit').click();
  const result = search.getByTestId('audible-search-result');
  await expect(result).toHaveCount(1);
  await expect(result).toContainText('Les Chroniques du Phare');
  await result.getByTestId('audible-search-follow').click();
  // Deuxième étape (#544) : formulaire, réglages par défaut (tous les tomes).
  await search.getByTestId('audible-add-submit').click();
  await expect(search).toBeHidden();

  const row = page.getByTestId('audible-follow').filter({ hasText: 'Les Chroniques du Phare' });
  await expect(row).toHaveCount(1);
  // Affiche comme la grille des Séries : deux tomes sortis sur trois, tome 3 annoncé.
  await expect(row).toContainText('2/3');
  await expect(row).toContainText('Tome 3 ·');

  // Calendrier (#460) : le tome 3, annoncé dans 60 jours, ouvre sa fiche (#532).
  const in60 = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/calendrier?date=${in60}`);
  const tome = page
    .getByTestId('calendar-day')
    .getByTestId('calendar-event')
    .filter({ hasText: 'Le Dernier Gardien' });
  await expect(tome).toContainText('Les Chroniques du Phare · Tome 3 · audible.fr');
  await expect(tome.getByTestId('calendar-event-status')).toHaveText('Annoncé');
  await tome.click();
  await expect(page).toHaveURL(/\/audible\/\d+\/livres\/B0PHARE103$/);
  // Fiche du tome, comme celle d'un film : état, série, chiffres clés, résumé.
  const bookPage = page.getByTestId('audible-book-detail');
  await expect(page.getByTestId('audible-book-title')).toHaveText('Le Dernier Gardien');
  await expect(bookPage.getByTestId('audible-book-page-state')).toContainText('Annoncé');
  await expect(bookPage.getByTestId('detail-facts')).toContainText('10 h 12');
  await expect(bookPage.getByTestId('detail-facts')).toContainText('Français');
  await expect(bookPage.getByTestId('detail-facts')).toContainText('Éditions du Large');
  await expect(bookPage.getByTestId('audible-book-summary')).toContainText(
    "Un récit « lu d'une traite » & plein d'embruns.",
  );
  await expect(bookPage.getByTestId('audible-book-search')).toHaveCount(0);
  await expect(bookPage.getByTestId('audible-book-interactive')).toHaveCount(0);
  await bookPage.getByTestId('audible-book-series').click();
  await expect(page).toHaveURL(/\/audible\/\d+$/);
  const detail = page.getByTestId('audible-follow-detail');
  await expect(detail.getByTestId('audible-follow-next')).toContainText('Le Dernier Gardien');
  const followUrl = page.url();
  // Ancien lien `?suivi=<id>` : redirigé vers la fiche.
  const followId = /\/audible\/(\d+)$/.exec(followUrl)?.[1] ?? '';
  await page.goto(`/audible?suivi=${followId}`);
  await expect(page).toHaveURL(followUrl);
  await page.getByTestId('audible-follow-back').click();
  await expect(page).toHaveURL(/\/audible$/);

  // Bibliothèque (#532) : filtre en puces gardé dans l'URL, compteurs.
  await page.getByTestId('audible-filter-book').click();
  await expect(page).toHaveURL(/filtre=book/);
  await expect(row).toHaveCount(0);
  await page.getByTestId('audible-filter-series').click();
  await expect(row).toHaveCount(1);
  // Plus de filtre « Tomes à venir » (#627).
  await expect(page.getByTestId('audible-filter-upcoming')).toHaveCount(0);
  await page.getByTestId('audible-filter-all').click();
  await expect(page).toHaveURL(/\/audible$/);
  if (!isMobile) {
    // Vue tableau : tomes sortis et prochain tome.
    await page.getByTestId('view-table').click();
    await expect(row).toContainText('2/3');
    // Mur (#558) : couvertures compactes.
    await page.getByTestId('view-wall').click();
    await expect(page.getByTestId('audible-grid')).toHaveClass(/hb-library-grid--wall/);
    await page.getByTestId('view-grid').click();
  }

  // Onglet « À venir » (#482) : le tome 3 annoncé.
  await page.getByTestId('detail-tab-upcoming').click();
  await expect(page).toHaveURL(/onglet=upcoming/);
  const upcoming = page.getByTestId('audible-upcoming');
  await expect(upcoming).toHaveCount(1);
  await expect(upcoming).toContainText('Tome 3 · Le Dernier Gardien');
  // Sortie dans deux mois : sa date, pas de décompte (#598).
  await expect(upcoming.getByTestId('audible-release-date')).toBeVisible();
  await expect(upcoming.getByTestId('audible-release-countdown')).toHaveCount(0);
  // Onglet « Sorties » : les deux tomes sortis, le plus récent d'abord.
  await page.getByTestId('detail-tab-releases').click();
  await expect(page).toHaveURL(/onglet=releases/);
  const releases = page.getByTestId('audible-release');
  await expect(releases).toHaveCount(2);
  await expect(releases.first()).toContainText('Tome 2 · La Tempête');
  // Fiche d'un tome ouverte depuis l'onglet : le retour y revient (#532).
  await releases.first().click();
  await expect(page.getByTestId('audible-book-title')).toHaveText('La Tempête');
  await page.getByTestId('audible-book-back').click();
  await expect(page).toHaveURL(/onglet=releases/);
  await page.getByTestId('detail-tab-follows').click();

  // Fiche en page : trois tomes (la fiche à date fictive est écartée), tome 3 annoncé.
  await row.getByRole('button').first().click();
  await expect(page).toHaveURL(followUrl);
  await expect(detail.getByTestId('audible-follow-next')).toContainText('Le Dernier Gardien');
  const books = detail.getByTestId('audible-book');
  await expect(books).toHaveCount(3);
  await expect(books.nth(1).getByTestId('audible-book-badge')).toHaveText('T2');
  await expect(books.nth(2).getByTestId('audible-book-status')).toHaveText('À venir');
  await books.nth(0).getByTestId('audible-add-chaptarr').click();
  const term = page.getByTestId('books-add-term').locator('input');
  await expect(term).toHaveValue('La Lanterne Maëlle Kerbrat');
  // Échap ne ferme que la fenêtre d'ajout (une fois qu'elle a le focus).
  await expect(term).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('books-add-search')).toBeHidden();
  await expect(detail).toBeVisible();

  // Ajout à Chaptarr (#502) : l'autrice est nouvelle, Chaptarr importe aussi le
  // tome 2 et ignore le suivi demandé ; Hubarr suit le seul tome choisi.
  await books.nth(0).getByTestId('audible-add-chaptarr').click();
  await page.getByTestId('books-add-result').filter({ hasText: 'La Lanterne' }).click();
  await page.getByTestId('books-add-confirm').click();
  await expect(page.getByTestId('toast-region')).toContainText('« La Lanterne » ajouté.');
  await page.reload();
  await expect(books.nth(1).getByTestId('audible-in-chaptarr')).toBeVisible();
  await books.nth(1).getByTestId('audible-in-chaptarr').click();
  await expect(page.getByTestId('book-title')).toHaveText('La Tempête');
  const monitor = page.getByTestId('book-monitor').filter({ visible: true });
  await expect(monitor).toHaveAttribute('aria-pressed', 'false');
  await page.goBack();
  await books.nth(0).getByTestId('audible-in-chaptarr').click();
  await expect(page.getByTestId('book-title')).toHaveText('La Lanterne');
  await expect(monitor).toHaveAttribute('aria-pressed', 'true');
  // Nettoyage : l'autrice et ses livres retirés de Chaptarr (rejoué d'un projet à l'autre).
  await page.getByTestId('book-detail').getByTestId('book-author').click();
  await expect(page.getByTestId('author-title')).toHaveText('Maëlle Kerbrat');
  if (isMobile) await page.getByTestId('action-bar-more').click();
  await page.getByTestId('author-delete').filter({ visible: true }).click();
  await page.getByTestId('bulk-delete-confirm').click();
  await expect(page).toHaveURL(/\/livres\/auteurs$/);
  await page.goto('/audible');
  await row.getByRole('button').first().click();
  await expect(books.nth(0).getByTestId('audible-add-chaptarr')).toBeVisible();

  // Actions de la fiche (sur mobile, la barre d'actions fixe).
  await page.getByTestId('audible-check').filter({ visible: true }).click();
  await expect(page.getByText('Vérification terminée.')).toBeVisible();

  await page.getByTestId('audible-unfollow').filter({ visible: true }).click();
  await page.getByTestId('confirm').click();
  await expect(page).toHaveURL(/\/audible$/);
  await expect(row).toHaveCount(0);
});

test('Audible : surveiller une série et ses tomes, présence dans BookOrbit (#533)', async ({
  page,
  request,
}) => {
  // Jumeaux des tomes 1 (titre et autrice) et 2 (ASIN) dans BookOrbit, pour ce test seulement.
  await request.post(`${MOCKS_URL}/bookorbit/__audible-twins`, { data: { on: true } });
  try {
    await page.goto('/audible');
    await page.getByTestId('audible-follow-open').filter({ visible: true }).click();
    const search = page.getByTestId('audible-search-dialog');
    await search.getByTestId('audible-search-input').locator('input').fill('Chroniques du Phare');
    await search.getByTestId('audible-search-submit').click();
    await search.getByTestId('audible-search-follow').click();
    await search.getByTestId('audible-add-submit').click();
    await expect(search).toBeHidden();
    const row = page.getByTestId('audible-follow').filter({ hasText: 'Les Chroniques du Phare' });
    await row.getByRole('button').first().click();

    // « Vérifier » relit aussi la bibliothèque BookOrbit.
    await page.getByTestId('audible-check').filter({ visible: true }).click();
    await expect(page.getByText('Vérification terminée.')).toBeVisible();
    const detail = page.getByTestId('audible-follow-detail');
    const books = detail.getByTestId('audible-book');
    const status = (index: number) => books.nth(index).getByTestId('audible-book-status');
    const bookmark = (index: number) => books.nth(index).getByTestId('audible-book-monitor');
    await expect(status(0)).toHaveText('Présent');
    await expect(status(1)).toHaveText('Présent');
    await expect(status(2)).toHaveText('À venir');
    await expect(detail.getByTestId('audible-follow-monitored')).toHaveText('Surveillé');
    // « Dans BookOrbit » mène à la fiche du livre (reconnu par l'ASIN du tome 2).
    await books.nth(1).getByTestId('audible-in-bookorbit').click();
    await expect(page).toHaveURL(/\/livres\/bookorbit\/112$/);
    await page.goBack();

    // Signet d'un tome, puis Maj+clic : plage depuis le dernier tome cliqué.
    await bookmark(2).click();
    await expect(status(2)).toHaveText('Non surveillé');
    await expect(bookmark(2)).toHaveAttribute('aria-pressed', 'false');
    await bookmark(0).click();
    await expect(bookmark(0)).toHaveAttribute('aria-pressed', 'false');
    // Un tome présent le reste, surveillé ou non.
    await expect(status(0)).toHaveText('Présent');
    await bookmark(2).click({ modifiers: ['Shift'] });
    for (const index of [0, 1, 2]) {
      await expect(bookmark(index)).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(status(2)).toHaveText('À venir');

    // Suivi non surveillé : tomes non surveillés, signets et option désactivés.
    await page.getByTestId('audible-follow-monitor').filter({ visible: true }).click();
    await expect(detail.getByTestId('audible-follow-monitored')).toHaveText('Non surveillé');
    await expect(status(2)).toHaveText('Non surveillé');
    await expect(bookmark(2)).toBeDisabled();
    await expect(detail.getByTestId('audible-follow-monitor-new').locator('input')).toBeDisabled();
    await page.getByTestId('audible-follow-monitor').filter({ visible: true }).click();
    await expect(status(2)).toHaveText('À venir');

    // Bibliothèque : complète (tomes sortis présents), aucun tome manquant.
    await page.getByTestId('audible-follow-back').click();
    await page.getByTestId('audible-filter-complete').click();
    await expect(page).toHaveURL(/filtre=complete/);
    await expect(row).toHaveCount(1);
    await page.getByTestId('audible-filter-missing').click();
    await expect(row).toHaveCount(0);
    await page.getByTestId('audible-filter-all').click();

    // Nettoyage : fin du suivi (rejoué d'un projet à l'autre).
    await row.getByRole('button').first().click();
    await page.getByTestId('audible-unfollow').filter({ visible: true }).click();
    await page.getByTestId('confirm').click();
    await expect(page).toHaveURL(/\/audible$/);
  } finally {
    await request.post(`${MOCKS_URL}/bookorbit/__audible-twins`, { data: { on: false } });
  }
});

test('Audible : annuler une recherche, par « Annuler » ou en fermant la boîte (#624)', async ({
  page,
}) => {
  await page.goto('/audible');
  const open = page.getByTestId('audible-follow-open').filter({ visible: true });
  const search = page.getByTestId('audible-search-dialog');
  const input = search.getByTestId('audible-search-input').locator('input');

  // Recherche lente du faux catalogue : « Annuler » à la place de « Rechercher ».
  await open.click();
  await input.fill('lenteur');
  await search.getByTestId('audible-search-submit').click();
  await expect(search.getByTestId('audible-search-loading')).toBeVisible();
  await expect(search.getByTestId('audible-search-submit')).toHaveCount(0);
  await search.getByTestId('audible-search-cancel').click();
  // Retour au formulaire, saisie gardée, sans erreur.
  await expect(search.getByTestId('audible-search-loading')).toHaveCount(0);
  await expect(search.getByTestId('audible-search-cancel')).toHaveCount(0);
  await expect(search.getByTestId('audible-search-submit')).toBeVisible();
  await expect(input).toHaveValue('lenteur');
  await expect(search.locator('.v-alert')).toHaveCount(0);

  // Une autre recherche aboutit ensuite normalement.
  await input.fill('Chroniques du Phare');
  await search.getByTestId('audible-search-submit').click();
  await expect(search.getByTestId('audible-search-result')).toHaveCount(1);

  // Fermer la boîte pendant une recherche l'annule : rouverte, elle est vierge.
  await input.fill('lenteur');
  await search.getByTestId('audible-search-submit').click();
  await expect(search.getByTestId('audible-search-cancel')).toBeVisible();
  await search.getByTestId('dialog-close').click();
  await expect(search).toBeHidden();
  await open.click();
  await expect(search.getByTestId('audible-search-submit')).toBeVisible();
  await expect(search.getByTestId('audible-search-loading')).toHaveCount(0);
  await expect(page.getByTestId('toast-region')).not.toContainText('Audible');
});

test('Audible : ajout en deux étapes, puis modification en masse de la surveillance (#544)', async ({
  page,
}) => {
  await page.goto('/audible');
  await page.getByTestId('audible-follow-open').filter({ visible: true }).click();
  const search = page.getByTestId('audible-search-dialog');
  await search.getByTestId('audible-search-input').locator('input').fill('Chroniques du Phare');
  await search.getByTestId('audible-search-submit').click();
  await search.getByTestId('audible-search-follow').click();

  // Étape 2 : tomes à venir seulement, sans les nouveaux tomes ; « Retour » garde les résultats.
  await expect(search.getByTestId('audible-add-title')).toHaveText('Les Chroniques du Phare');
  await search.getByTestId('audible-add-back').click();
  await expect(search.getByTestId('audible-search-result')).toHaveCount(1);
  await search.getByTestId('audible-search-follow').click();
  await search.getByTestId('audible-add-monitor').click();
  await page.getByRole('option', { name: 'Tomes à venir seulement' }).click();
  await search.getByTestId('audible-add-monitor-new').locator('input').uncheck();
  await search.getByTestId('audible-add-submit').click();
  await expect(search).toBeHidden();
  await expect(page.getByTestId('toast-region')).toContainText(
    '« Les Chroniques du Phare » suivi.',
  );

  // Fiche : tomes sortis non surveillés, tome annoncé à venir, nouveaux tomes non surveillés.
  const row = page.getByTestId('audible-follow').filter({ hasText: 'Les Chroniques du Phare' });
  await row.getByRole('button').first().click();
  const detail = page.getByTestId('audible-follow-detail');
  // Signets plutôt que statuts : un tome présent dans BookOrbit le reste, surveillé ou non.
  const bookmark = (index: number) =>
    detail.getByTestId('audible-book').nth(index).getByTestId('audible-book-monitor');
  await expect(bookmark(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(bookmark(1)).toHaveAttribute('aria-pressed', 'false');
  await expect(bookmark(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(detail.getByTestId('audible-follow-monitor-new').locator('input')).not.toBeChecked();
  await page.getByTestId('audible-follow-back').click();

  // Bibliothèque : sélection, puis suivi non surveillé et nouveaux tomes surveillés.
  await page.getByTestId('audible-select-mode').click();
  await row.getByRole('button').first().click();
  await page.getByTestId('audible-bulk-edit').click();
  const bulk = page.getByTestId('audible-bulk-edit-dialog');
  await expect(bulk).toContainText('1 suivi sélectionné');
  await bulk.getByTestId('audible-bulk-monitored').click();
  await page.getByRole('option', { name: 'Non surveillé' }).click();
  await bulk.getByTestId('audible-bulk-monitor-new').click();
  await page.getByRole('option', { name: 'Oui' }).click();
  await bulk.getByTestId('audible-bulk-save').click();
  await expect(page.getByTestId('toast-region')).toContainText('Surveillance de 1 suivi modifiée.');
  await expect(page.getByTestId('bulk-bar')).toBeHidden();
  await page.getByTestId('audible-filter-unmonitored').click();
  await expect(row).toHaveCount(1);
  await page.getByTestId('audible-filter-all').click();
  await row.getByRole('button').first().click();
  await expect(detail.getByTestId('audible-follow-monitored')).toHaveText('Non surveillé');
  await expect(detail.getByTestId('audible-follow-monitor-new').locator('input')).toBeChecked();

  // Nettoyage : fin du suivi (rejoué d'un projet à l'autre).
  await page.getByTestId('audible-unfollow').filter({ visible: true }).click();
  await page.getByTestId('confirm').click();
  await expect(page).toHaveURL(/\/audible$/);
});

test('Audible : la carte des paramètres montre « Activé », pas « Vérification… » (#563)', async ({
  page,
}) => {
  await page.goto('/admin/settings/services');
  const state = page.locator('[data-service-card="audible"]').getByTestId('service-state');
  await expect(state).toHaveAttribute('data-status', 'downloaded');
  await expect(state).toHaveText('Activé');
});

test('Audible : lien « Ouvrir sur Audible » entier et aligné malgré un titre long (#589), décompte de la sortie (#598)', async ({
  page,
  request,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 390, height: 844 });
  await request.post(`${MOCKS_URL}/audible/__state`, {
    data: {
      tome3Title:
        'Reborn as a Space Mercenary: I Woke Up Piloting the Strongest Experimental Starship',
      // Sortie dans 20 jours : décompte, date au survol (#598).
      tome3Date: inDays(20),
    },
  });
  try {
    await page.goto('/audible');
    await page.getByTestId('audible-follow-open').filter({ visible: true }).click();
    const search = page.getByTestId('audible-search-dialog');
    await search.getByTestId('audible-search-input').locator('input').fill('Chroniques du Phare');
    await search.getByTestId('audible-search-submit').click();
    await search.getByTestId('audible-search-follow').click();
    await search.getByTestId('audible-add-submit').click();
    await expect(search).toBeHidden();

    const box = async (locator: Locator) => {
      const found = await locator.boundingBox();
      expect(found).not.toBeNull();
      return found ?? { x: 0, y: 0, width: 0, height: 0 };
    };
    // Lien entier (zone tactile de 44 px) et dans la carte de la liste.
    const checkLink = async (row: Locator) => {
      const link = row.getByTestId('audible-release-link');
      await expect(link).toBeVisible();
      const linkBox = await box(link);
      const cardBox = await box(row.locator('xpath=ancestor::ul[1]'));
      expect(linkBox.width).toBeGreaterThanOrEqual(44);
      expect(linkBox.x + linkBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
      return linkBox;
    };

    await page.getByTestId('detail-tab-upcoming').click();
    const upcoming = page.getByTestId('audible-upcoming');
    await expect(upcoming).toHaveCount(1);
    await expect(upcoming).toContainText('Tome 3 · Reborn as a Space Mercenary');
    // Le titre s'arrête avant le lien (il s'ellipse au lieu de le repousser).
    const upcomingLink = await checkLink(upcoming);
    const title = await box(upcoming.locator('.audible-release__open'));
    expect(title.x + title.width).toBeLessThanOrEqual(upcomingLink.x);
    const countdown = upcoming.getByTestId('audible-release-countdown');
    await expect(countdown).toHaveText('dans 20 jours');
    // Focus au clavier : depuis Vuetify 4.4, l'infobulle ne s'ouvre qu'au focus
    // visible (`:focus-visible`), qu'un focus par script ne donne pas après un clic.
    await page.keyboard.press('Shift');
    await countdown.focus();
    await expect(page.getByRole('tooltip')).toContainText(inDays(20).slice(0, 4));

    // Sorties : liens de toutes les lignes dans une même colonne.
    await page.getByTestId('detail-tab-releases').click();
    const releases = page.getByTestId('audible-release');
    await expect(releases).toHaveCount(2);
    const first = await checkLink(releases.nth(0));
    const second = await checkLink(releases.nth(1));
    expect(Math.abs(first.x - second.x)).toBeLessThan(1);

    // Nettoyage : fin du suivi (rejoué d'un projet à l'autre).
    await page.getByTestId('detail-tab-follows').click();
    const row = page.getByTestId('audible-follow').filter({ hasText: 'Les Chroniques du Phare' });
    await row.getByRole('button').first().click();
    await page.getByTestId('audible-unfollow').filter({ visible: true }).click();
    await page.getByTestId('confirm').click();
    await expect(page).toHaveURL(/\/audible$/);
  } finally {
    await request.post(`${MOCKS_URL}/audible/__reset`);
  }
});
