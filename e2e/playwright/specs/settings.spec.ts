// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Paramètres de Hubarr (lot 13) : six groupes de sections, une adresse
// par section. Desktop : liste latérale groupée ; mobile : liste des sections,
// puis la section en page avec un retour vers la liste.

import { createHmac } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  DISCORD_WEBHOOK_PATH,
  LIBRARY,
  MOCKS_URL,
  NTFY_TOKEN,
  PUSHOVER_APP_TOKEN,
  PUSHOVER_USER_KEY,
  SERIES_LIBRARY,
} from './env';

/** Section ouverte depuis la liste (latérale sur desktop, page sur mobile). */
async function openSection(page: Page, section: string): Promise<void> {
  await page.getByTestId(`tab-${section}`).click();
}

test('paramètres : navigation entre les sections', async ({ page, isMobile }) => {
  await page.goto('/admin/settings');
  await expect(page.getByTestId('tab-services')).toBeVisible();
  await expect(page.getByTestId('settings-group-automation')).toHaveText('Automatisations');
  await expect(page.getByTestId('route-tabs')).toHaveCount(0);
  await openSection(page, 'backup');
  await expect(page).toHaveURL(/\/admin\/settings\/system\/backup$/);
  await expect(page.locator('[data-section="backup"]')).toBeVisible();
  if (isMobile) {
    // La section en page : son nom en titre, son groupe en sous-titre, retour vers la liste.
    await expect(page.getByTestId('page-title')).toHaveText('Sauvegarde');
    await expect(page.getByTestId('page-header').locator('.page-header__meta')).toHaveText(
      'Système',
    );
    await expect(page.getByTestId('settings-nav')).toHaveCount(0);
    await page.getByTestId('page-back').click();
    await expect(page).toHaveURL(/\/admin\/settings$/);
    await expect(page.getByTestId('tab-backup')).toBeVisible();
  } else {
    await expect(page.getByTestId('tab-backup')).toHaveClass(/settings-nav__active/);
    await expect(page.getByTestId('mobile-nav')).toHaveCount(0);
  }
  // Ancienne adresse : redirigée vers la section.
  await page.goto('/admin/settings#section-stalled');
  await expect(page).toHaveURL(/\/admin\/settings\/automation\/stalled$/);
});

test('paramètres : section Journaux', async ({ page, isMobile }) => {
  await page.goto('/admin/settings');
  await openSection(page, 'logs');
  await expect(page).toHaveURL(/\/admin\/settings\/system\/logs$/);
  await expect(page.getByTestId('logs-list')).toBeVisible();
  if (isMobile) await expect(page.getByTestId('page-title')).toHaveText('Journaux');
});

test('paramètres : tâches planifiées', async ({ page, request, isMobile }) => {
  await request.post(`${MOCKS_URL}/sonarr/__reset`);
  await page.goto('/admin/settings');
  await openSection(page, 'tasks');
  await expect(page).toHaveURL(/\/admin\/settings\/automation\/tasks$/);
  if (isMobile) await expect(page.getByTestId('page-title')).toHaveText('Tâches');
  const card = page.locator('[data-task="sonarr_tba_refresh"]');
  const toggle = card.getByTestId('task-enabled').locator('input');
  const status = card.getByTestId('task-status');

  // Désactivée par défaut, toutes les heures.
  await expect(toggle).not.toBeChecked();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les heures');
  await expect(status).toContainText('aucun passage planifié');

  await toggle.check();
  await expect(status).toContainText('Prochain passage');
  await card.getByTestId('task-interval').click();
  await page.getByRole('option', { name: 'Toutes les 2 heures', exact: true }).click();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les 2 heures');

  // L'import bloqué du mock ne l'est pas pour un titre TBA : rien à actualiser.
  await card.getByTestId('task-run').click();
  await expect(status).toContainText('Dernier passage');
  await expect(status).toContainText('aucune série actualisée');

  // Réglages conservés au rechargement, puis remis par défaut.
  await page.reload();
  await expect(toggle).toBeChecked();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les 2 heures');
  await toggle.uncheck();
  await expect(status).toContainText('aucun passage planifié');
  await card.getByTestId('task-interval').click();
  await page.getByRole('option', { name: 'Toutes les heures', exact: true }).click();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les heures');
});

test('paramètres : tâche quotidienne à heure fixe (métadonnées Plex)', async ({ page }) => {
  await page.goto('/admin/settings');
  await openSection(page, 'tasks');
  const card = page.locator('[data-task="plex_metadata_refresh"]');
  const toggle = card.getByTestId('task-enabled').locator('input');
  const time = card.getByTestId('task-time').locator('input');
  const status = card.getByTestId('task-status');

  // Chaque jour à minuit par défaut, sans choix de fréquence.
  await expect(card.getByTestId('task-mode')).toContainText('Chaque jour à heure fixe');
  await expect(card.getByTestId('task-interval')).toHaveCount(0);
  await expect(time).toHaveValue('00:00');

  await toggle.check();
  await expect(status).toContainText('Prochain passage');
  const saved = page.waitForResponse((response) =>
    response.url().endsWith('/tasks/plex_metadata_refresh/save'),
  );
  await time.fill('03:30');
  await time.blur();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect(time).toHaveValue('03:30');

  // Le faux Plex vient d'ajouter un film et deux épisodes.
  await card.getByTestId('task-run').click();
  await expect(status).toContainText('3 éléments actualisés');

  // Retour à l'intervalle, puis remise par défaut.
  await card.getByTestId('task-mode').click();
  await page.getByRole('option', { name: 'À intervalle régulier', exact: true }).click();
  await expect(card.getByTestId('task-interval')).toContainText('Toutes les heures');
  await card.getByTestId('task-mode').click();
  await page.getByRole('option', { name: 'Chaque jour à heure fixe', exact: true }).click();
  const reset = page.waitForResponse((response) =>
    response.url().endsWith('/tasks/plex_metadata_refresh/save'),
  );
  await time.fill('00:00');
  await time.blur();
  expect((await reset).ok()).toBe(true);
  await toggle.uncheck();
  await expect(status).toContainText('aucun passage planifié');
});

test('paramètres : canaux de notification, test par canal, webhook signé', async ({
  page,
  request,
}) => {
  for (const channel of ['ntfy', 'discord', 'pushover', 'webhook']) {
    await request.post(`${MOCKS_URL}/${channel}/__reset`);
  }
  const inbox = async <T>(channel: string): Promise<T[]> =>
    (await (await request.get(`${MOCKS_URL}/${channel}/__messages`)).json()) as T[];
  await page.goto('/admin/settings');
  await openSection(page, 'notifications');
  await expect(page).toHaveURL(/\/admin\/settings\/notifications$/);
  const section = page.locator('[data-section="notifications"]');
  // Historique commun aux projets desktop et mobile : compté à partir de l'existant.
  await expect(section.getByTestId('channel-add')).toBeVisible();
  const log = section.getByTestId('notifications-log-row');
  const before = await log.count();
  const dialog = page.getByTestId('channel-dialog');

  async function add(type: string, name: string): Promise<void> {
    await section.getByTestId('channel-add').click();
    await page.getByTestId('channel-add-menu').locator(`[data-type="${type}"]`).click();
    await dialog.getByTestId('channel-name').locator('input').fill(name);
  }
  async function testChannel(): Promise<void> {
    await page.getByTestId('channel-test').click();
  }
  async function close(): Promise<void> {
    await page.getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(dialog).toBeHidden();
  }

  // ntfy : mauvais jeton refusé (motif affiché et gardé), puis bon jeton.
  await add('ntfy', 'Téléphone');
  await dialog.getByTestId('ntfy-server').locator('input').fill(`${MOCKS_URL}/ntfy`);
  await dialog.getByTestId('ntfy-topic').locator('input').fill('hubarr-e2e');
  await dialog.getByTestId('ntfy-auth').click();
  await page.getByRole('option', { name: "Jeton d'accès", exact: true }).click();
  await dialog.getByTestId('ntfy-token').locator('input').fill('mauvais-jeton');
  await testChannel();
  await expect(page.getByText('Accès refusé (HTTP 401)', { exact: false }).first()).toBeVisible();
  // Enregistré par le test : le jeton n'est plus réaffiché.
  await expect(dialog.getByTestId('ntfy-token').locator('input')).toHaveValue('');
  await dialog.getByTestId('ntfy-token').locator('input').fill(NTFY_TOKEN);
  await testChannel();
  await expect
    .poll(() => inbox<{ title: string }>('ntfy'))
    .toEqual([expect.objectContaining({ topic: 'hubarr-e2e', title: 'Hubarr : test' })]);
  await close();

  // Discord : embed.
  await add('discord', 'Salon');
  await dialog
    .getByTestId('discord-webhook')
    .locator('input')
    .fill(`${MOCKS_URL}/discord${DISCORD_WEBHOOK_PATH}`);
  await testChannel();
  await expect
    .poll(() => inbox<{ embeds: { title: string }[] }>('discord'))
    .toEqual([
      expect.objectContaining({ embeds: [expect.objectContaining({ title: 'Hubarr : test' })] }),
    ]);
  await close();

  // Pushover : jeton d'application et clé utilisateur.
  await add('pushover', 'Pushover');
  await dialog.getByTestId('pushover-token').locator('input').fill(PUSHOVER_APP_TOKEN);
  await dialog.getByTestId('pushover-user').locator('input').fill(PUSHOVER_USER_KEY);
  await testChannel();
  await expect
    .poll(() => inbox<{ title: string }>('pushover'))
    .toEqual([expect.objectContaining({ title: 'Hubarr : test', priority: 0 })]);
  await close();

  // Webhook : secret montré une fois à l'enregistrement, signature vérifiable.
  await add('webhook', 'Domotique');
  await dialog.getByTestId('webhook-url').locator('input').fill(`${MOCKS_URL}/webhook/in`);
  await page.getByTestId('channel-save').click();
  const secret = (await page.getByTestId('webhook-secret-value').textContent()) ?? '';
  expect(secret).toMatch(/^whsec_/);
  await testChannel();
  await expect.poll(async () => (await inbox('webhook')).length).toBe(1);
  const [hook] = await inbox<{ raw: string; headers: Record<string, string> }>('webhook');
  const timestamp = hook?.headers['x-hubarr-timestamp'] ?? '';
  expect(hook?.headers['x-hubarr-signature']).toBe(
    `sha256=${createHmac('sha256', secret)
      .update(`${timestamp}.${hook?.raw ?? ''}`)
      .digest('hex')}`,
  );
  expect(JSON.parse(hook?.raw ?? '{}')).toMatchObject({ version: 1, event: 'test' });
  await close();

  // Liste et historique ; au rechargement, le secret n'est plus montré.
  const rows = section.getByTestId('channel-row');
  await expect(rows).toHaveCount(4);
  await expect(log).toHaveCount(before + 5);
  await expect(log.first()).toContainText('Domotique');
  await expect(log.filter({ hasText: 'Échec' }).first()).toContainText('Téléphone');
  await page.reload();
  await rows.filter({ hasText: 'Domotique' }).click();
  await expect(dialog.getByTestId('webhook-secret')).toContainText('jamais réaffiché');
  await expect(page.getByTestId('webhook-secret-value')).toHaveCount(0);
  await close();

  // Suppression : la liste se vide, l'historique reste.
  for (let left = 4; left > 0; left--) {
    await rows.first().getByTestId('channel-row-delete').click();
    const confirm = page.getByRole('button', { name: 'Supprimer', exact: true });
    await expect(confirm).toBeVisible();
    await confirm.click();
    await expect(rows).toHaveCount(left - 1);
  }
  await expect(section.getByTestId('channels-empty')).toBeVisible();
  await expect(log).toHaveCount(before + 5);
});

test('page À propos par l’icône du menu : Aide et Code source, réglages par l’icône', async ({
  page,
  isMobile,
}) => {
  await page.goto(LIBRARY);
  // Mobile : la page Plus tient lieu de barre latérale.
  if (isMobile) await page.getByTestId('mobile-nav-more').click();
  // Aide et Code source ne sont plus dans la barre latérale (lot 22).
  await expect(page.getByRole('link', { name: 'Code source' })).toHaveCount(0);
  // Entrée de la page Plus : jamais de « false » en sous-titre (#265).
  if (isMobile) await expect(page.getByTestId('drawer-about')).not.toContainText('false');
  await page.getByTestId('drawer-about').click();
  await expect(page).toHaveURL(/\/a-propos$/);
  await expect(page.getByTestId('page-title')).toHaveText('À propos');
  await expect(page.getByTestId('about-link-help')).toHaveAttribute('href', 'docs/fr/');
  await expect(page.getByTestId('about-link-source')).toHaveAttribute('target', '_blank');
  await page.goto(LIBRARY);
  if (isMobile) await page.getByTestId('mobile-nav-more').click();
  await page.getByTestId('drawer-settings').click();
  await expect(page).toHaveURL(/\/admin\/settings/);
});

test('avis de nouvelle version : pastille de l’icône ⓘ, carte et notes de la page À propos', async ({
  page,
  isMobile,
}) => {
  // Vérification forcée (« Actualiser » du monitoring) : le faux GitHub
  // propose Hubarr 1.5.1, les E2E tournent en 1.5.0.
  await page.goto('/monitoring');
  const refreshed = page.waitForResponse(
    (response) => response.url().endsWith('/api/monitoring/refresh') && response.ok(),
  );
  await page.getByTestId('monitoring-refresh').click();
  await refreshed;
  await page.goto(LIBRARY);
  if (isMobile) await page.getByTestId('mobile-nav-more').click();
  const entry = page.getByTestId('drawer-about');
  await expect(entry.getByTestId('drawer-about-update').locator('.v-badge__badge')).toBeVisible();
  await entry.click();
  await expect(page).toHaveURL(/\/a-propos$/);
  const card = page.getByTestId('about-update');
  await expect(card.getByTestId('about-update-version')).toHaveText('Hubarr 1.5.1 est disponible');
  const notes = card.getByTestId('about-update-notes');
  await expect(notes.getByRole('heading', { name: 'Added' })).toBeVisible();
  await expect(notes.getByRole('link', { name: 'release notes' })).toHaveAttribute(
    'href',
    'https://github.com/KilianMahe/hubarr/releases',
  );
  await expect(card.getByTestId('about-update-open')).toHaveAttribute(
    'href',
    'https://github.com/KilianMahe/hubarr/releases/tag/v1.5.1',
  );
});

test('mobile : barre du bas, onglets du service sous le titre (Radarr, Sonarr)', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Barre du bas propre au mobile');
  await page.goto(LIBRARY);
  await expect(page.getByTestId('page-title')).toHaveText('Films');
  await expect(page.getByTestId('page-search')).toBeVisible();
  await expect(page.getByTestId('mobile-nav-films')).toHaveClass(/v-btn--active/);
  await page.getByTestId('route-tabs').getByRole('link', { name: 'Serveur' }).click();
  await expect(page.getByTestId('route-tabs').locator('[aria-current="page"]')).toHaveText(
    'Serveur',
  );
  await page.getByTestId('mobile-nav-series').click();
  await expect(page).toHaveURL(new RegExp(`${SERIES_LIBRARY}$`));
  await expect(page.getByTestId('page-title')).toHaveText('Séries');
  // Films rouvre la dernière instance consultée.
  await page.getByTestId('mobile-nav-films').click();
  await expect(page).toHaveURL(new RegExp(`${LIBRARY}$`));
  // Plus : pages de second niveau avec retour.
  await page.getByTestId('mobile-nav-more').click();
  await page.getByTestId('more-view').locator('[data-drawer-item="downloads"]').click();
  await expect(page).toHaveURL(/\/telechargements$/);
  await page.getByTestId('page-back').click();
  await expect(page).toHaveURL(/\/plus$/);
});
