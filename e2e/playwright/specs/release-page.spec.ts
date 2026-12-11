// SPDX-License-Identifier: AGPL-3.0-or-later
// Page de la release sur l'indexeur (#407), en desktop et en mobile, contre
// les faux Radarr et Sonarr : bouton des files d'attente (téléchargement en
// cours, import bloqué), ligne « Release » de la fiche film et de la boîte
// d'info d'un épisode ; lien visible aussi en lecture seule. Page
// Téléchargements et page qBittorrent (#428) : torrent et élément SABnzbd
// venus de Radarr, reliés par leur empreinte.

import { expect, test, type Locator } from '@playwright/test';
import { LIBRARY, MOCKS_URL, SERIES_LIBRARY } from './env';
import { userPage } from './nav';

test.beforeEach(async ({ request }) => {
  await request.post(`${MOCKS_URL}/radarr/__reset`);
  await request.post(`${MOCKS_URL}/sonarr/__reset`);
  await request.post(`${MOCKS_URL}/qbittorrent/__reset`);
  await request.post(`${MOCKS_URL}/sabnzbd/__reset`);
});

async function expectReleaseLink(link: Locator, url: string): Promise<void> {
  await expect(link).toHaveAttribute('href', url);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
}

test('page de la release : files d’attente, fiche film, épisode (#407)', async ({ page }) => {
  await page.goto(`${LIBRARY}/file-attente`);
  const movie = page.getByTestId('queue-item').filter({ hasText: 'Cartographes' });
  await expectReleaseLink(
    movie.getByTestId('queue-release-page'),
    'https://indexeur.test/torrents/cartographes',
  );

  await page.goto(`${LIBRARY}/1`);
  await expectReleaseLink(
    page.getByTestId('movie-file-card').getByTestId('release-page-link'),
    'https://indexeur.test/torrents/1',
  );
  await expect(page.getByTestId('movie-file-card')).toContainText('IndexeurTest');

  // Sonarr : import bloqué, le lien reste là.
  await page.goto(`${SERIES_LIBRARY}/file-attente`);
  await expectReleaseLink(
    page.getByTestId('queue-release-page').first(),
    'https://indexeur.test/torrents/veilleurs',
  );

  await page.goto(`${SERIES_LIBRARY}?open=1`);
  const detail = page.getByTestId('series-detail');
  await expect(detail.getByTestId('series-title')).toHaveText('Les Veilleurs (2021)');
  // Saison 2 : E6, E5 manquants, puis E4 téléchargé.
  await detail.getByTestId('episode-row').nth(2).getByTestId('episode-open').click();
  const info = page.getByTestId('episode-info');
  await expectReleaseLink(
    info.getByTestId('release-page-link'),
    'https://indexeur.test/torrents/veilleurs-s02e04',
  );
  await page.getByTestId('dialog-close').click();
  await expect(info).toBeHidden();
});

test('page de la release : visible en lecture seule (#407)', async ({ page, browser }, info) => {
  const { context, user } = await userPage(page, browser, info, 'release-lecture', {
    'radarr:films': 'read',
  });
  await user.goto(`${LIBRARY}/file-attente`);
  const movie = user.getByTestId('queue-item').filter({ hasText: 'Cartographes' });
  await expect(movie.getByTestId('queue-release-page')).toBeVisible();
  await expect(movie.getByTestId('queue-refresh-scan')).toBeHidden();
  await context.close();
});

test('page de la release : téléchargements venus de Radarr (#428)', async ({ page }) => {
  await page.goto('/telechargements');
  const rows = page.getByTestId('download-row');
  // Même torrent dans les trois faux clients torrent : relié dans chacun.
  const torrent = rows
    .filter({ hasText: 'Orbite.Basse.2019.1080p.BluRay' })
    .getByTestId('download-release-page');
  await expect(torrent).toHaveCount(3);
  await expectReleaseLink(torrent.first(), `https://indexeur.test/torrents/${'a1'.repeat(20)}`);
  // NZB : SABnzbd seulement (NZBGet a son propre identifiant).
  const nzb = rows
    .filter({ hasText: 'Orbite.Basse.2019.1080p.WEB-NZB' })
    .getByTestId('download-release-page');
  await expect(nzb).toHaveCount(1);
  await expectReleaseLink(nzb, 'https://indexeur.test/torrents/sabnzbd_nzo_e2e1');
  // Sans grab connu (catégorie Sonarr) ou sans *arr : pas de lien.
  await expect(
    rows.filter({ hasText: 'Les.Veilleurs.S01E02' }).getByTestId('download-release-page'),
  ).toHaveCount(0);
  await expect(
    rows.filter({ hasText: 'Distribution.Libre' }).getByTestId('download-release-page'),
  ).toHaveCount(0);

  await page.goto('/qbittorrent');
  const torrents = page.getByTestId('torrent-row');
  await expectReleaseLink(
    torrents.filter({ hasText: 'Orbite.Basse' }).getByTestId('torrent-release-page'),
    `https://indexeur.test/torrents/${'a1'.repeat(20)}`,
  );
  await expect(page.getByTestId('torrent-release-page')).toHaveCount(1);
});
