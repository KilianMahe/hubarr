// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Monitoring (lot 3), desktop et mobile : une sonde lancée par
// « Actualiser », une carte par service ou instance (statut, version, mise à
// jour signalée par le service ou par le faux GitHub), frise de la période,
// latence en fenêtre, réglages ; entrée Services du menu (desktop, rail et
// page Plus du mobile), avec le nombre de services qui répondent.
// Prévision du stockage (lot 38) : volumes relevés par ce passage (disque du
// dossier racine Radarr, pools TrueNAS), encore sans tendance.

import { expect, test } from '@playwright/test';

test('monitoring : cartes, mises à jour, période, latence, réglages', async ({
  page,
  isMobile,
}) => {
  await page.goto('/monitoring');
  await expect(page.getByTestId('monitoring-view')).toBeVisible();
  await page.getByTestId('monitoring-refresh').click();

  const films = page.locator('[data-monitor="radarr:films"]');
  await expect(films.getByTestId('monitor-status')).toHaveText('En ligne');
  // Total de la tuile « En ligne », repris par le compteur du menu (#309 : sans TMDB).
  const onlineTile = page.getByTestId('monitoring-stats').getByTestId('stat-tile').first();
  await expect(onlineTile.locator('.stat-tile__value')).toHaveText(/^\d+\/\d+$/);
  const monitoredTotal = (await onlineTile.locator('.stat-tile__value').innerText()).split('/')[1];
  const sameTotal = new RegExp(`^\\d+/${monitoredTotal}$`);
  await expect(films.getByTestId('monitor-version')).toHaveText('5.14.0.9383');
  // Mise à jour signalée par Radarr lui-même : pas de lien GitHub.
  await expect(films.getByTestId('monitor-update')).toContainText('5.15.0.9412');
  await expect(films.getByTestId('monitor-update').locator('a')).toHaveCount(0);

  // SABnzbd 4.4.0 installé, 4.5.0 publié sur le faux GitHub.
  const sab = page.locator('[data-monitor="sabnzbd"]');
  await expect(sab.getByTestId('monitor-update')).toContainText('4.5.0');
  await expect(sab.getByTestId('monitor-update').locator('a')).toHaveAttribute(
    'href',
    'https://github.com/sabnzbd/sabnzbd/releases/tag/4.5.0',
  );
  // qBittorrent (tags seulement) : v5.0.0 installé, 5.0.2 stable publié.
  await expect(
    page.locator('[data-monitor="qbittorrent"]').getByTestId('monitor-update'),
  ).toContainText('5.0.2');
  // Plex : version lue à la racine, aucune mise à jour proposée.
  const plex = page.locator('[data-monitor="plex"]');
  await expect(plex.getByTestId('monitor-version')).toHaveText('1.41.3.9314-a0bfb8370');
  await expect(plex.getByTestId('monitor-update')).toHaveCount(0);
  // NZBGet à jour : pas de badge.
  await expect(page.locator('[data-monitor="nzbget"]').getByTestId('monitor-update')).toHaveCount(
    0,
  );

  // Stockage : premier relevé, pas encore assez de recul pour une tendance.
  const storage = page.getByTestId('monitoring-storage');
  const movies = storage.locator('[data-volume="arr:/movies"]');
  await expect(movies).toContainText('Radarr · Sonarr');
  await expect(movies.getByTestId('storage-percent')).toHaveText('75 %');
  await expect(movies.getByTestId('storage-forecast')).toHaveText(
    'Mesures insuffisantes (24 h minimum)',
  );
  await expect(storage.locator('[data-volume="truenas:tank"]')).toContainText('Pool TrueNAS');

  // Frise de la période (48 tranches sur 24 h, 56 sur 7 jours).
  await expect(films.locator('.strip__cell')).toHaveCount(48);
  await page.getByTestId('monitoring-range-7d').click();
  await expect(films.locator('.strip__cell')).toHaveCount(56);

  await films.getByTestId('monitor-latency-open').click();
  const dialog = page.getByTestId('responsive-dialog');
  await expect(dialog).toContainText('Latence de Films');
  await expect(dialog.getByTestId('latency-chart')).toBeVisible();
  await expect(dialog.locator('.area-chart__line')).not.toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // Réglages : section des paramètres (lot 13), intervalle enregistré puis remis à sa valeur par défaut.
  await page.getByTestId('monitoring-settings').click();
  await expect(page).toHaveURL(/\/admin\/settings\/automation\/monitoring$/);
  const interval = page.getByTestId('monitoring-interval').locator('input');
  await interval.fill('120');
  await page.getByTestId('monitoring-settings-save').click();
  await expect(page.getByTestId('toast-region')).toContainText(
    'Réglages du monitoring enregistrés',
  );
  await page.reload();
  await expect(interval).toHaveValue('120');
  await interval.fill('60');
  await page.getByTestId('monitoring-settings-save').click();
  await expect(page.getByTestId('monitoring-settings-save')).toBeDisabled();

  // Entrée Services du menu (admins) : compteur `ok/total`, lien vers Monitoring.
  const entry = page.locator('[data-drawer-item="monitoring"]');
  if (isMobile) {
    await page.goto('/plus');
    await expect(entry.getByTestId('drawer-health-count')).toHaveText(sameTotal);
    await entry.click();
    await expect(page).toHaveURL(/\/monitoring$/);
  } else {
    await page.goto('/tableau-de-bord');
    await expect(entry.getByTestId('drawer-health-count')).toHaveText(sameTotal);
    await entry.click();
    await expect(page).toHaveURL(/\/monitoring$/);
    // Rail : icône seule, compteur dans le libellé ; la barre est rouverte ensuite.
    await page.goto('/tableau-de-bord');
    await page.getByTestId('drawer-profile').click();
    await page.getByTestId('drawer-rail-toggle').click();
    await expect(entry).toHaveAttribute(
      'aria-label',
      /^Services · \d+ services sur \d+ répondent$/,
    );
    await entry.click();
    await expect(page).toHaveURL(/\/monitoring$/);
    await page.getByTestId('drawer-profile').click();
    await page.getByTestId('drawer-rail-toggle').click();
  }
});
