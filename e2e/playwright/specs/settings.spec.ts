// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Paramètres de Hubarr (lot 13) : six groupes de sections, une adresse
// par section. Desktop : onglets des groupes, puces des sections du groupe ;
// mobile : liste des sections, puis la section en page avec un retour vers la
// liste.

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

/** Groupe de chaque section à plusieurs sections (onglet à ouvrir d'abord sur desktop). */
const SECTION_GROUP: Record<string, string> = {
  backup: 'system',
  logs: 'system',
  tasks: 'automation',
};

/** Section ouverte : onglet du groupe puis puce (desktop), ligne de la liste (mobile). */
async function openSection(page: Page, section: string): Promise<void> {
  const group = SECTION_GROUP[section];
  if ((page.viewportSize()?.width ?? 0) >= 960 && group !== undefined)
    await page.getByTestId(`settings-group-${group}`).click();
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
    // Onglet du groupe souligné, puce de la section marquée.
    await expect(page.getByTestId('settings-group-system')).toHaveClass(/v-tab--selected/);
    await expect(page.getByTestId('tab-backup')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('tab-logs')).not.toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('mobile-nav')).toHaveCount(0);
  }
  // Ancienne adresse : redirigée vers la section.
  await page.goto('/admin/settings#section-stalled');
  await expect(page).toHaveURL(/\/admin\/settings\/automation\/stalled$/);
});

test('paramètres : Affichage enregistré tout de suite, thème Auto (lot 13B)', async ({
  page,
  isMobile,
}) => {
  await page.goto('/admin/settings/interface/display');
  const section = page.locator('[data-section="display"]');
  await expect(section).toBeVisible();
  await expect(page.getByTestId('display-save')).toHaveCount(0);
  const state = page.getByTestId('display-save-state');
  const time = section.locator('[data-display-option="display_time_format"]');

  /** Format d'heure choisi : segmenté sur desktop, liste sur mobile. */
  async function chooseTime(value: '12h' | '24h'): Promise<void> {
    if (isMobile) {
      await time.locator('.v-field').click();
      await page
        .getByRole('option', { name: value === '12h' ? '12h (2:30 PM)' : '24h (14:30)' })
        .click();
    } else {
      await time.getByTestId(`display_time_format-${value}`).click();
    }
    await expect(state).toHaveText('Enregistré');
  }

  // Le réglage part sans bouton et tient au rechargement.
  await chooseTime('12h');
  await page.reload();
  if (isMobile) await expect(time).toContainText('12h (2:30 PM)');
  else
    await expect(time.getByTestId('display_time_format-12h')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  await chooseTime('24h');

  // Thème Auto : suit la préférence du système, en direct.
  const html = page.locator('html');
  const theme = section.locator('[data-display-option="theme"]');
  await page.emulateMedia({ colorScheme: 'light' });
  if (isMobile) {
    await theme.locator('.v-field').click();
    await page.getByRole('option', { name: 'Auto', exact: true }).click();
  } else {
    await theme.getByTestId('theme-auto').click();
  }
  await expect(html).toHaveAttribute('data-theme-mode', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme-mode', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(html).toHaveAttribute('data-theme-mode', 'light');
  // Thème propre au navigateur : rien n'est parti au serveur.
  await expect(state).toHaveText('');
});

test('paramètres : rechercher un réglage (lot 13C)', async ({ page, isMobile }) => {
  await page.goto('/admin/settings');
  const input = page.getByRole('combobox', { name: 'Rechercher un réglage' });
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute('aria-expanded', 'false');

  // Insensible à la casse et aux accents ; résultats groupés par section.
  await input.fill('BLOQUE après');
  const list = page.getByRole('listbox', { name: 'Réglages trouvés' });
  await expect(list).toBeVisible();
  const option = list.getByRole('option').first();
  await expect(option).toHaveAttribute('data-setting-result', 'stalled-threshold');
  await expect(option).toHaveAttribute('aria-selected', 'true');
  await input.press('Enter');

  await expect(page).toHaveURL(/\/admin\/settings\/automation\/stalled$/);
  const setting = page.locator('[data-setting="stalled-threshold"]');
  await expect(setting).toHaveAttribute('data-setting-highlight', '');
  await expect(setting.locator('input')).toBeFocused();
  if (isMobile) await expect(page.getByTestId('page-title')).toHaveText('Téléchargements bloqués');

  // Échap ferme la liste puis vide le champ (PC : le champ reste dans l'en-tête).
  if (!isMobile) {
    await input.fill('zzzz');
    await expect(page.getByTestId('settings-search-empty')).toBeVisible();
    await input.press('Escape');
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await input.press('Escape');
    await expect(input).toHaveValue('');
  }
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

test('paramètres : tâche hebdomadaire (épisodes Plex restés en TBA)', async ({ page }) => {
  await page.goto('/admin/settings');
  await openSection(page, 'tasks');
  const card = page.locator('[data-task="plex_episode_tba_refresh"]');
  const toggle = card.getByTestId('task-enabled').locator('input');
  const day = card.getByTestId('task-day');
  const time = card.getByTestId('task-time').locator('input');
  const status = card.getByTestId('task-status');

  // Chaque lundi à 03:00 par défaut, sans choix de fréquence.
  await expect(card.getByTestId('task-mode')).toContainText('Chaque semaine');
  await expect(card.getByTestId('task-interval')).toHaveCount(0);
  await expect(day).toContainText('Lundi');
  await expect(time).toHaveValue('03:00');

  await toggle.check();
  await expect(status).toContainText('Prochain passage');
  const saved = page.waitForResponse((response) =>
    response.url().endsWith('/tasks/plex_episode_tba_refresh/save'),
  );
  await day.click();
  await page.getByRole('option', { name: 'Dimanche', exact: true }).click();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect(day).toContainText('Dimanche');

  // Le faux Plex a deux épisodes encore en TBA (« TBA » et « tbd »).
  await card.getByTestId('task-run').click();
  await expect(status).toContainText('2 épisodes actualisés');

  // Remise par défaut.
  const reset = page.waitForResponse((response) =>
    response.url().endsWith('/tasks/plex_episode_tba_refresh/save'),
  );
  await day.click();
  await page.getByRole('option', { name: 'Lundi', exact: true }).click();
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
  // Canal créé par le test : « Enregistrer » reste actif et ferme la fenêtre (#565).
  await page.getByTestId('channel-save').click();
  await expect(dialog).toBeHidden();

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

test('paramètres : langues de Hubarr sous leur nom natif, Aide dans la langue de l’interface', async ({
  page,
}) => {
  await page.goto('/admin/settings/interface/languages');
  const select = page.locator('[data-test="hubarr-ui"]');
  await expect(select).toContainText('Français');
  // Rien n'est enregistré : la langue de l'instance est partagée avec les autres specs.
  await select.click();
  await expect(page.getByRole('option', { name: 'English', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Français', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Español', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Deutsch', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Italiano', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Português', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  // Aperçu ponctuel en anglais : la documentation anglaise, à la racine.
  await page.goto('/a-propos?_locale=en');
  await expect(page.getByTestId('page-title')).toHaveText('About');
  await expect(page.getByTestId('about-link-help')).toHaveAttribute('href', 'docs/');
  // En espagnol : l'interface traduite et la documentation sous /docs/es/.
  await page.goto('/a-propos?_locale=es');
  await expect(page.getByTestId('page-title')).toHaveText('Acerca de');
  await expect(page.getByTestId('about-link-help')).toHaveAttribute('href', 'docs/es/');
  // En allemand : de même sous /docs/de/.
  await page.goto('/a-propos?_locale=de');
  await expect(page.getByTestId('page-title')).toHaveText('Über');
  await expect(page.getByTestId('about-link-help')).toHaveAttribute('href', 'docs/de/');
  // En italien : de même sous /docs/it/.
  await page.goto('/a-propos?_locale=it');
  await expect(page.getByTestId('page-title')).toHaveText('Informazioni');
  await expect(page.getByTestId('about-link-help')).toHaveAttribute('href', 'docs/it/');
  // En portugais européen : code `pt-PT`, documentation sous /docs/pt/.
  await page.goto('/a-propos?_locale=pt-PT');
  await expect(page.getByTestId('page-title')).toHaveText('Sobre');
  await expect(page.getByTestId('about-link-help')).toHaveAttribute('href', 'docs/pt/');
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
  // Grand écran : À propos est dans le menu du compte (profil en pied de barre).
  else await page.getByTestId('drawer-profile').click();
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
  else {
    // Pastille sur le profil, puis sur À propos dans le menu du compte.
    const profile = page.getByTestId('drawer-profile');
    await expect(
      profile.getByTestId('drawer-profile-update').locator('.v-badge__badge'),
    ).toBeVisible();
    await profile.click();
  }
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
  // Recherche derrière son bouton rond, onglets du service en segmenté.
  await expect(page.getByTestId('page-search-toggle')).toBeVisible();
  await expect(page.getByTestId('page-count')).toBeVisible();
  // Dock : l'entrée active est une pilule avec son libellé, les autres des icônes nommées.
  const dock = page.getByTestId('mobile-nav');
  await expect(page.getByTestId('mobile-nav-films')).toHaveAttribute('aria-current', 'page');
  await expect(dock.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(dock.locator('.hb-dock__label')).toHaveText(['Films']);
  await expect(page.getByTestId('mobile-nav-series')).toHaveAccessibleName('Séries');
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
