// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Monitoring (lot 3), desktop et mobile : une sonde lancée par
// « Actualiser », une carte par service ou instance (statut, version, mise à
// jour signalée par le service ou par le faux GitHub), frise de la période,
// latence en fenêtre, réglages ; lien depuis la carte Services (desktop).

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
  await page.goto('/monitoring');

  if (!isMobile) {
    await page.getByTestId('health-card').click();
    await page.getByTestId('health-card-monitoring').click();
    await expect(page).toHaveURL(/\/monitoring$/);
  }
});
