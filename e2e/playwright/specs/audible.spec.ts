// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (ticket #459), desktop et mobile, sur le faux catalogue
// (`e2e/mocks/src/audible/routes.ts`) : recherche dans le marché par défaut,
// suivi d'une série (état initial, sans notification), détail des tomes (fiche
// fantôme écartée, onglets « À venir » et « Sorties », prochain tome annoncé, « Ajouter à Chaptarr » pré-rempli),
// tome annoncé dans le Calendrier (#460) qui ramène au suivi, vérification,
// puis fin du suivi (le test se rejoue d'un projet à l'autre).

import { expect, test } from '@playwright/test';

test('Audible : rechercher, suivre une série, tomes et Chaptarr, vérifier, ne plus suivre', async ({
  page,
}) => {
  await page.goto('/audible');
  await expect(page.getByTestId('audible-follows')).toBeVisible();

  await page.getByTestId('audible-follow-open').click();
  const search = page.getByTestId('audible-search-dialog');
  await expect(search.getByTestId('audible-search-market')).toContainText('audible.fr');
  await search.getByTestId('audible-search-input').locator('input').fill('Chroniques du Phare');
  await search.getByTestId('audible-search-submit').click();
  const result = search.getByTestId('audible-search-result');
  await expect(result).toHaveCount(1);
  await expect(result).toContainText('Les Chroniques du Phare');
  await result.getByTestId('audible-search-follow').click();
  await expect(search).toBeHidden();

  const row = page.getByTestId('audible-follow').filter({ hasText: 'Les Chroniques du Phare' });
  await expect(row).toHaveCount(1);
  // Affiche comme la grille des Séries : deux tomes sortis sur trois, tome 3 annoncé.
  await expect(row).toContainText('2/3');
  await expect(row).toContainText('Tome 3 ·');

  // Calendrier (#460) : le tome 3, annoncé dans 60 jours, ouvre le suivi.
  const in60 = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/calendrier?date=${in60}`);
  const tome = page
    .getByTestId('calendar-day')
    .getByTestId('calendar-event')
    .filter({ hasText: 'Le Dernier Gardien' });
  await expect(tome).toContainText('Les Chroniques du Phare · Tome 3 · audible.fr');
  await expect(tome.getByTestId('calendar-event-status')).toHaveText('Annoncé');
  await tome.click();
  await expect(page).toHaveURL(/\/audible\?suivi=\d+$/);
  const linked = page.getByTestId('audible-follow-dialog');
  await expect(linked.getByTestId('audible-follow-next')).toContainText('Le Dernier Gardien');
  await linked.getByTestId('dialog-close').click();
  await expect(page).toHaveURL(/\/audible$/);

  // Onglet « À venir » (#482) : le tome 3 annoncé.
  await page.getByTestId('detail-tab-upcoming').click();
  await expect(page).toHaveURL(/onglet=upcoming/);
  const upcoming = page.getByTestId('audible-upcoming');
  await expect(upcoming).toHaveCount(1);
  await expect(upcoming).toContainText('Tome 3 · Le Dernier Gardien');
  // Onglet « Sorties » : les deux tomes sortis, le plus récent d'abord.
  await page.getByTestId('detail-tab-releases').click();
  await expect(page).toHaveURL(/onglet=releases/);
  const releases = page.getByTestId('audible-release');
  await expect(releases).toHaveCount(2);
  await expect(releases.first()).toContainText('Tome 2 · La Tempête');
  await page.getByTestId('detail-tab-follows').click();

  // Détail : trois tomes (la fiche à date fictive est écartée), tome 3 annoncé.
  await row.getByRole('button').first().click();
  const detail = page.getByTestId('audible-follow-dialog');
  await expect(detail.getByTestId('audible-follow-next')).toContainText('Le Dernier Gardien');
  const books = detail.getByTestId('audible-book');
  await expect(books).toHaveCount(3);
  await expect(books.nth(2).getByTestId('audible-book-state')).toHaveText('Annoncé');
  await books.nth(0).getByTestId('audible-add-chaptarr').click();
  const term = page.getByTestId('books-add-term').locator('input');
  await expect(term).toHaveValue('La Lanterne Maëlle Kerbrat');
  // Échap ne ferme que la fenêtre d'ajout (une fois qu'elle a le focus).
  await expect(term).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('books-add-search')).toBeHidden();
  await expect(detail).toBeVisible();

  await detail.getByTestId('audible-check').click();
  await expect(page.getByText('Vérification terminée.')).toBeVisible();

  await detail.getByTestId('audible-unfollow').click();
  await page.getByTestId('confirm').click();
  await expect(row).toHaveCount(0);
});
