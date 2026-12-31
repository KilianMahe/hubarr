// SPDX-License-Identifier: AGPL-3.0-or-later
// Page TrueNAS (lot 5), desktop et mobile, sur le faux TrueNAS : jauges,
// pools (scrub en cours, disques), alertes, avertissement d'adresse en clair,
// seuils ; installation 24.10 (seul `/websocket` répond) : repli automatique
// sur l'API historique. Entrée « Infrastructure » du menu (desktop). Alerte
// ignorée puis rétablie par « Annuler », bouton absent pour un compte simple
// (#409). Erreurs d'un disque effacées par la fausse API zpool-clear, après
// confirmation ; réglages de l'API testés (#456).

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL, TRUENAS_KEY, ZPOOL_CLEAR_TOKEN } from './env';
import { userPage } from './nav';

async function configure(page: Page, url: string) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post('/api/admin/settings', {
    data: { services: { truenas: { url, apiKey: TRUENAS_KEY } } },
    headers: { 'x-csrf-token': token },
  });
  expect(response.ok()).toBe(true);
}

test.afterEach(async ({ page }) => {
  await configure(page, `${MOCKS_URL}/truenas`);
});

test('TrueNAS : jauges, pools, alertes, seuils, repli 24.10', async ({ page, isMobile }) => {
  await page.goto('/truenas');
  // Widgets : processeur, mémoire, réseau, pools.
  const cpuWidget = page.getByTestId('truenas-cpu');
  await expect(cpuWidget).toContainText('AMD Ryzen 5 5600G');
  await expect(cpuWidget.locator('[role="meter"]')).toHaveAttribute('aria-valuenow', '24');
  await expect(cpuWidget.getByTestId('cpu-bars')).toBeVisible();
  await expect(page.getByTestId('truenas-memory').locator('[data-segment]')).toHaveCount(3);
  const iface = page.locator('[data-interface="enp5s0"]');
  await expect(iface.getByTestId('interface-address')).toHaveText('192.168.1.22');
  await expect(iface).toContainText('Lien actif');
  await expect(page.getByTestId('truenas-insecure')).toBeVisible();

  const tank = page.locator('[data-pool="tank"]');
  await expect(tank.getByTestId('pool-status')).toHaveText('En ligne');
  await expect(tank.getByTestId('pool-topology')).toHaveText('1 × RAIDZ1 · 3 disques par vdev');
  await expect(tank.getByTestId('pool-scan')).toContainText('Scrub en cours : 42 %');
  await expect(page.locator('[data-pool="apps"]').getByTestId('pool-last-scrub')).not.toHaveText(
    '—',
  );
  // Alerte rédigée en HTML : lignes et puces, sans balises.
  await expect(page.locator('[data-alert="a1"] .truenas__alert-message')).toHaveText(
    /^Des certificats expirent bientôt\.\s+Certificats concernés :\s+• « truenas_default » dans 20 jours$/,
  );

  // Détail des disques : modèle, numéro de série, température.
  const disks = page.getByTestId('truenas-disks');
  await expect(disks.locator('[data-disk]')).toHaveCount(4);
  await expect(disks.locator('[data-disk="sdc"]')).toContainText('WD-CA03E2E');
  await expect(disks.locator('[data-disk="sdc"]')).toContainText('41 °C');
  await expect(disks.locator('[data-disk="nvme0n1"]')).toContainText('SSD');

  // En-tête : version et durée de fonctionnement (desktop) ; historique réseau, puis disques.
  if (!isMobile)
    await expect(page.getByTestId('page-header')).toContainText('24.10.2 · en marche depuis 12 j');
  await page.getByTestId('truenas-metric-network').click();
  await expect(
    page.getByTestId('truenas-chart').or(page.getByTestId('truenas-chart-empty')),
  ).toBeVisible();
  await page.getByTestId('truenas-metric-disks').click();
  await expect(page.getByTestId('truenas-metric-disks')).toHaveAttribute('aria-pressed', 'true');
  // Cinq onglets : aucun libellé ne déborde de son segment (mobile).
  expect(
    await page
      .locator('[data-test^="truenas-metric-"]')
      .evaluateAll(
        (items: { scrollWidth: number; clientWidth: number }[]) =>
          items.filter((item) => item.scrollWidth > item.clientWidth).length,
      ),
  ).toBe(0);
  await expect(
    page.getByTestId('truenas-chart').or(page.getByTestId('truenas-chart-empty')),
  ).toBeVisible();
  // Historique mémoire : cache ZFS, services et total utilisé (s'il y a déjà des mesures).
  await page.getByTestId('truenas-metric-memory').click();
  const chart = page.getByTestId('truenas-chart');
  await expect(chart.or(page.getByTestId('truenas-chart-empty'))).toBeVisible();
  if (await chart.isVisible())
    await expect(chart.locator('.area-chart__legend')).toHaveText(
      /Cache ZFS\s*Services\s*Total utilisé/,
    );

  // Interface masquée depuis son widget, réaffichée depuis les réglages.
  await page.locator('[data-interface="enp5s0"]').getByTestId('interface-hide').click();
  await expect(page.locator('[data-interface="enp5s0"]')).toHaveCount(0);
  await page.getByTestId('truenas-settings').click();
  await page.locator('[data-interface-toggle="enp5s0"] input').check();
  await page.getByTestId('truenas-settings-save').click();
  await expect(page.locator('[data-interface="enp5s0"]')).toBeVisible();

  // Seuils : enregistrés puis remis à leur valeur.
  await page.getByTestId('truenas-settings').click();
  const cpu = page.getByTestId('truenas-cpu-threshold').locator('input');
  await cpu.fill('80');
  await page.getByTestId('truenas-settings-save').click();
  await expect(page.getByTestId('toast-region')).toContainText('Réglages TrueNAS enregistrés');
  await page.getByTestId('truenas-settings').click();
  await expect(cpu).toHaveValue('80');
  await cpu.fill('90');
  await page.getByTestId('truenas-settings-save').click();
  await expect(page.getByTestId('truenas-cpu-threshold')).toBeHidden();

  // TrueNAS 24.10 : `/api/current` refusé, repli sur `/websocket`.
  await configure(page, `${MOCKS_URL}/truenas-2410`);
  await page.reload();
  if (!isMobile)
    await expect(page.getByTestId('page-header')).toContainText('API historique (24.10)');
  await expect(page.locator('[data-pool="tank"]')).toBeVisible();
  // 24.10 : mémoire (`virtual_memory`, classes), températures par cœur.
  await expect(page.getByTestId('memory-total')).toHaveText(/32/);
  await expect(page.getByTestId('truenas-memory').locator('[data-segment]')).toHaveCount(3);
  await expect(page.getByTestId('cpu-hottest')).toContainText('48 °C');

  if (!isMobile) {
    await page.goto('/tableau-de-bord');
    await page.locator('[data-drawer-item="truenas"]').first().click();
    await expect(page).toHaveURL(/\/truenas$/);
  }
});

test('TrueNAS : alerte ignorée puis rétablie, réservé aux admins', async ({
  page,
  browser,
}, info) => {
  await page.request.post(`${MOCKS_URL}/truenas/__reset`);
  await page.goto('/truenas');
  const alert = page.locator('[data-alert="a1"]');
  await expect(alert).toContainText('truenas_default');
  await alert.getByTestId('truenas-alert-dismiss').click();
  await expect(page.getByTestId('toast-region')).toContainText('Alerte ignorée');
  await expect(alert).toHaveCount(0);
  await expect(page.getByTestId('truenas-alerts-empty')).toBeVisible();
  await page.getByTestId('toast-action').click();
  await expect(page.getByTestId('toast-region')).toContainText('Alerte rétablie');
  await expect(alert).toBeVisible();

  const { context, user } = await userPage(page, browser, info, 'truenas', { truenas: 'write' });
  await user.goto('/truenas');
  await expect(user.locator('[data-alert="a1"]')).toBeVisible();
  await expect(user.getByTestId('truenas-alert-dismiss')).toHaveCount(0);
  await context.close();
});

test('TrueNAS : erreurs d’un disque effacées (zpool clear)', async ({ page, browser }, info) => {
  await page.request.post(`${MOCKS_URL}/truenas/__reset`);
  await page.request.post(`${MOCKS_URL}/truenas/__disk-errors`, {
    data: { disk: 'sdb', errors: 5 },
  });
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const saveClearApi = (data: object) =>
    page.request.post('/api/truenas/clear-api', { data, headers: { 'x-csrf-token': token } });
  try {
    // Réglages : adresse et token saisis, testés, enregistrés.
    await page.goto('/truenas');
    const sdb = page.getByTestId('truenas-disks').locator('[data-disk="sdb"]');
    await expect(sdb).toContainText('5 erreurs');
    await expect(page.getByTestId('truenas-disk-clear')).toHaveCount(0);
    await page.getByTestId('truenas-settings').click();
    await page.getByTestId('truenas-clear-url').locator('input').fill(`${MOCKS_URL}/zpool-clear`);
    await page.getByTestId('truenas-clear-token').locator('input').fill('mauvais');
    await page.getByTestId('truenas-clear-test').click();
    await expect(page.getByTestId('truenas-clear-test-result')).toHaveText(
      "Token refusé par l'API.",
    );
    await page.getByTestId('truenas-clear-token').locator('input').fill(ZPOOL_CLEAR_TOKEN);
    await page.getByTestId('truenas-clear-test').click();
    await expect(page.getByTestId('truenas-clear-test-result')).toHaveText('Connexion réussie');
    await page.getByTestId('truenas-settings-save').click();
    await expect(page.getByTestId('truenas-clear-url')).toBeHidden();

    // Compte simple : pas de bouton. Vérifié avant l'effacement, sur l'état
    // inchangé du mock : l'aperçu est en cache partagé entre comptes.
    const { context, user } = await userPage(page, browser, info, 'truenas-zpool', {
      truenas: 'write',
    });
    await user.goto('/truenas');
    await expect(user.locator('[data-disk="sdb"]')).toContainText('5 erreurs');
    await expect(user.getByTestId('truenas-disk-clear')).toHaveCount(0);
    await context.close();

    // Effacement : confirmation, puis plus d'erreur.
    await sdb.getByTestId('truenas-disk-clear').click();
    await expect(page.getByTestId('confirm')).toBeVisible();
    await page.getByTestId('confirm').click();
    await expect(page.getByTestId('toast-region')).toContainText('Erreurs de sdb effacées');
    await expect(sdb).not.toContainText('erreur');
    await expect(page.getByTestId('truenas-disk-clear')).toHaveCount(0);
  } finally {
    await saveClearApi({ url: '', clearToken: true });
    await page.request.post(`${MOCKS_URL}/truenas/__reset`);
  }
});
