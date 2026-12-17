// SPDX-License-Identifier: AGPL-3.0-or-later
// « Suivre sur Audible » depuis Chaptarr (ticket #461), desktop et mobile, sur
// les faux Chaptarr et Audible : livre audio 12 retrouvé par son ASIN, suivi
// de sa série, « Ne plus suivre sur Audible » ; séries de l'autrice à cocher
// sur sa page. Le test retire ses suivis (rejoué d'un projet à l'autre).

import { expect, test, type Page } from '@playwright/test';

/** Bouton de la rangée d'actions (grand écran) ou entrée du menu « Plus » (mobile). */
async function audibleButton(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByTestId('action-bar-more').click();
  return page.getByTestId('audible-chaptarr').last();
}

test('Chaptarr : suivre la série d’un livre sur Audible, puis les séries de l’autrice', async ({
  page,
  isMobile,
}) => {
  await page.goto('/livres/12');
  await expect(page.getByTestId('book-title')).toHaveText('Les Marées de septembre');
  await (await audibleButton(page, isMobile)).click();

  const dialog = page.getByTestId('audible-book-match-dialog');
  await expect(dialog.getByTestId('audible-match-market')).toContainText('audible.fr');
  await expect(dialog.getByTestId('audible-match-hint')).toContainText('ASIN');
  const result = dialog.getByTestId('audible-match-result');
  await expect(result).toHaveCount(1);
  await expect(result).toContainText('Les Marées de septembre');
  await result.getByTestId('audible-match-follow-series').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('toast-region')).toContainText('« Saga des côtes » suivi.');

  // Suivi : le bouton propose d'arrêter, avec confirmation.
  const unfollow = await audibleButton(page, isMobile);
  await expect(unfollow).toContainText('Ne plus suivre sur Audible');
  await unfollow.click();
  await expect(page.getByText('Ne plus suivre « Saga des côtes » sur Audible ?')).toBeVisible();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('toast-region')).toContainText('n’est plus suivi');
  await expect(await audibleButton(page, isMobile)).toContainText('Suivre sur Audible');
  if (isMobile) await page.keyboard.press('Escape');

  // Page de l'autrice : séries à cocher.
  await page.goto('/livres/auteurs/1');
  await expect(page.getByTestId('author-title')).toHaveText('Adèle Marronnier');
  await (await audibleButton(page, isMobile)).click();
  const author = page.getByTestId('audible-author-match-dialog');
  const series = author.getByTestId('audible-match-series');
  await expect(series).toHaveCount(1);
  await expect(series).toContainText('Saga des côtes');
  await expect(series).toContainText('2 tomes trouvés');
  const submit = author.getByTestId('audible-match-follow-selected');
  await expect(submit).toBeDisabled();
  await series.click();
  await expect(submit).toHaveText('Suivre 1 série');
  await submit.click();
  await expect(author).toBeHidden();
  await expect(page.getByTestId('toast-region')).toContainText('1 série suivie.');

  // Rouverte : la série est suivie (cochée, grisée).
  await (await audibleButton(page, isMobile)).click();
  await expect(series).toContainText('Suivi');
  await expect(series.getByRole('checkbox')).toBeDisabled();
  await author.getByTestId('dialog-close').click();

  // Nettoyage depuis la page Audible.
  await page.goto('/audible');
  await page
    .getByTestId('audible-follow')
    .filter({ hasText: 'Saga des côtes' })
    .getByRole('button')
    .first()
    .click();
  await page.getByTestId('audible-unfollow').filter({ visible: true }).click();
  await page.getByTestId('confirm').click();
  await expect(
    page.getByTestId('audible-follow').filter({ hasText: 'Saga des côtes' }),
  ).toHaveCount(0);
});
