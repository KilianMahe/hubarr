// SPDX-License-Identifier: AGPL-3.0-or-later
// Affiche agrandissable des fiches film et série (ticket #204). Les faux
// Radarr et Sonarr n'ont pas d'images : la réponse de la fiche reçoit une
// affiche TMDB, servie par une image SVG locale.

import { expect, type Page } from '@playwright/test';

const POSTER = 'https://image.tmdb.org/t/p/original/hubarr-e2e-poster.svg';
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect width="600" height="900" fill="#3a3b63"/></svg>';

/** Affiche simulée sur la fiche (`…/detail` d'un film, `…/info` d'une série). */
export async function fakePoster(page: Page): Promise<void> {
  await page.route('https://image.tmdb.org/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: SVG }),
  );
  await page.route(/\/api\/.*\/\d+\/(detail|info)(\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    return route.fulfill({ response, json: { ...body, poster: POSTER } });
  });
}

/** Clic sur l'affiche : affiche en grand ; « Fermer » puis Échap la referment. */
export async function checkPosterZoom(page: Page, title: string): Promise<void> {
  const trigger = page.getByTestId('poster-zoom');
  await expect(trigger).toHaveAccessibleName(`Agrandir l'affiche de ${title}`);
  await trigger.click();
  const dialog = page.getByTestId('poster-zoom-dialog');
  await expect(dialog.getByRole('img', { name: title })).toHaveAttribute(
    'src',
    /\/w780\/hubarr-e2e-poster\.svg$/,
  );
  await page.getByTestId('dialog-close').click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
}
