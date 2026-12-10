// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Glances (ticket #398), desktop et mobile, sur le faux Glances v5 :
// en-tête, widgets (processeur et charge, mémoire, volumes sans les fichiers
// de Docker, disques sans partitions, températures, interfaces réelles) et
// courbe dans l'onglet Ressources ; onglets Conteneurs (triés et filtrés),
// Processus (tri et recherche par le serveur) et Alertes (en cours,
// historique) ; nom affiché enregistré puis remis ; entrée « Infrastructure »
// du menu (desktop).

import { expect, test } from '@playwright/test';

test('Glances : onglets ressources, conteneurs, processus et alertes, réglages, entrée du menu', async ({
  page,
  isMobile,
}) => {
  await page.goto('/glances');
  await expect(page.getByTestId('glances-widgets')).toBeVisible();
  const cpu = page.getByTestId('truenas-cpu');
  await expect(cpu.locator('[role="meter"]')).toHaveAttribute('aria-valuenow', '19');
  await expect(cpu.getByTestId('glances-load')).toHaveText('1,72/1,35/1,08');
  await expect(page.getByTestId('host-memory').locator('[data-segment]')).toHaveCount(3);
  await expect(page.locator('[data-volume]')).toHaveCount(2);
  await expect(page.locator('[data-volume="/etc/hosts"]')).toHaveCount(0);
  await expect(page.getByTestId('glances-disks').locator('[data-disk]')).toHaveCount(3);
  // Seuil aberrant ignoré, capteur de ventilateur écarté.
  await expect(page.locator('[data-sensor]')).toHaveCount(7);
  await expect(page.locator('[data-interface="eno1"]')).toBeVisible();
  await expect(page.locator('[data-interface="docker0"]')).toHaveCount(0);
  // Courbe de la période : mesure, sinon l'état vide (base neuve).
  await page.getByTestId('glances-metric-memory').click();
  await page.getByTestId('glances-range-7d').click();
  await expect(
    page.getByTestId('glances-chart').or(page.getByTestId('glances-chart-empty')),
  ).toBeVisible();

  // Conteneurs (onglet gardé dans l'URL) : processeur décroissant par défaut, filtre par image.
  await page.getByTestId('detail-tab-containers').click();
  await expect(page).toHaveURL(/onglet=containers/);
  await expect(page.getByTestId('glances-widgets')).toHaveCount(0);
  const section = page.getByTestId('glances-containers');
  await expect(section.getByTestId('glances-containers-count')).toHaveText(
    '8 conteneurs · 7 en marche',
  );
  await expect(section.locator('[data-container]').first()).toHaveAttribute(
    'data-container',
    'plex',
  );
  if (isMobile) {
    await section.getByTestId('glances-containers-dir').click();
  } else {
    await section.getByTestId('sort-cpu').click();
  }
  await expect(section.locator('[data-container]').first()).toHaveAttribute(
    'data-container',
    'backup',
  );
  await section.getByTestId('glances-containers-search').locator('input').fill('restic');
  await expect(section.locator('[data-container]')).toHaveCount(1);
  await expect(section.locator('[data-container="backup"]')).toContainText('Arrêté');

  // Processus : compteurs de Glances, processeur décroissant, recherche par le serveur.
  await page.getByTestId('detail-tab-processes').click();
  const processes = page.getByTestId('glances-processes');
  await expect(processes.getByTestId('glances-processes-summary')).toHaveText(
    '12 processus · 2 en cours · 9 en veille · 214 threads',
  );
  await expect(processes.locator('[data-process]')).toHaveCount(12);
  await expect(processes.locator('[data-process]').first()).toHaveAttribute('data-process', '4211');
  if (isMobile) {
    await processes.getByTestId('glances-processes-dir').click();
  } else {
    await processes.getByTestId('sort-cpu').click();
  }
  await expect(processes.locator('[data-process]').last()).toHaveAttribute('data-process', '4211');
  await processes.getByTestId('glances-processes-search').locator('input').fill('radarr');
  await expect(processes.locator('[data-process]')).toHaveCount(1);
  await expect(processes.locator('[data-process="1890"]')).toContainText('-data=/config');

  // Alertes : charge et volume en cours, historique du plus récent au plus ancien.
  await page.getByTestId('detail-tab-alerts').click();
  const active = page.getByTestId('glances-alerts-active');
  await expect(active.locator('[data-alert]')).toHaveCount(2);
  await expect(active.locator('[data-alert="load.min5"]')).toContainText('Charge (5 min)');
  await expect(active.locator('[data-alert="fs.used"]')).toContainText('/rootfs/mnt/media');
  const events = page.getByTestId('glances-alerts-events');
  await expect(events.locator('[data-alert]')).toHaveCount(6);
  await expect(events.locator('[data-alert="cpu.total"]').last()).toContainText(
    'Plex Transcoder, dockerd',
  );

  // Nom affiché : enregistré, repris dans l'en-tête (desktop), puis remis.
  await page.getByTestId('glances-settings').click();
  const name = page.getByTestId('glances-setting-name').locator('input');
  await name.fill('NAS du salon');
  await page.getByTestId('glances-settings-save').click();
  await expect(page.getByTestId('toast-region')).toContainText('Réglages Glances enregistrés');
  if (!isMobile) await expect(page.getByTestId('page-header')).toContainText('NAS du salon');
  await page.getByTestId('glances-settings').click();
  await expect(name).toHaveValue('NAS du salon');
  await name.fill('');
  await page.getByTestId('glances-settings-save').click();
  await expect(page.getByTestId('glances-setting-name')).toBeHidden();

  if (!isMobile) {
    await page.goto('/tableau-de-bord');
    await page.locator('[data-drawer-item="glances"]').first().click();
    await expect(page).toHaveURL(/\/glances$/);
  }
});
