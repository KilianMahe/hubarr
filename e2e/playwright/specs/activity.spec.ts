// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours d'activité (P3e.4), en desktop et en mobile, contre les faux
// Tautulli et Tracearr : lecture en cours avec affiche proxifiée,
// statistiques, graphiques, historique (« Charger plus »), métadonnées ;
// page et proxy d'images d'Emby ; « Vu » via Tracearr (lot 7) ; page Plex et
// « Ouvrir dans Plex » (lot 6 des évolutions 1.5) ; suivi de lecture de Plex
// et d'Emby (lot 8.2) ; « Vu » depuis le serveur média relié (lot 30).

import { expect, test, type BrowserContextOptions } from '@playwright/test';
import { ADMIN, LIBRARY, MOCKS_URL, SERIES_LIBRARY } from './env';
import { setTracearrLink } from './tracearr';

test('Tautulli : résumé, statistiques, graphiques, historique et métadonnées', async ({
  page,
  isMobile,
}) => {
  await page.goto('/tautulli');
  const card = page.getByTestId('session-card');
  await expect(card).toContainText('Orbite Basse');
  await expect(card.locator('img')).toHaveAttribute('src', /^api\/tautulli\/image\?img=/);
  // Minutes de lecture (plan des écarts D2).
  await expect(card.getByTestId('session-progress')).toHaveText('42 / 112 min');
  // Résumé du visionnage (lot 8.1) : indicateurs et classements de la période.
  const summary = page.getByTestId('watch-summary');
  await expect(summary.locator('[data-tile="viewers"]')).toContainText('1');
  await expect(summary.locator('[data-tile="transcoded"]')).toContainText('%');
  await expect(page.getByTestId('watch-summary-movies')).toContainText('Orbite Basse');
  await expect(page.getByTestId('watch-summary-clients')).toContainText('Android');
  await page.getByTestId('watch-summary-range').getByRole('button', { name: '90 j' }).click();
  await expect(page.getByTestId('watch-summary-users')).toContainText('alice');
  await card.click();
  await expect(page.getByTestId('tautulli-metadata')).toContainText('signal');
  await page.keyboard.press('Escape');

  // Onglet Statistiques : en haut sur desktop, dans la barre basse sur mobile.
  if (isMobile)
    await page.getByTestId('route-tabs').getByRole('link', { name: 'Statistiques' }).click();
  else await page.getByTestId('tautulli-nav').getByRole('tab', { name: 'Statistiques' }).click();
  await expect(page).toHaveURL(/\/tautulli\/statistiques$/);
  await expect(page.locator('[data-tile="peak"]')).toContainText(/\d{2}:\d{2}/);
  await expect(page.getByTestId('tautulli-stats')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('bar-chart').first()).toBeVisible();
  const rows = page.getByTestId('tautulli-history-row');
  await expect(rows).toHaveCount(25);
  await page.getByTestId('tautulli-history-more').click();
  await expect(rows).toHaveCount(40);
  await rows.first().click();
  await expect(page.getByTestId('tautulli-metadata')).toBeVisible();

  // Tableau de bord (source Tautulli) : la même fenêtre que la page.
  await page.goto('/tableau-de-bord');
  await page.getByTestId('card-activity').getByTestId('activity-row').first().click();
  await expect(page.getByTestId('tautulli-metadata')).toContainText('signal');
});

test('Tracearr : onglets (résumé, en cours, statistiques, historique, utilisateurs, comparaison) et détail d’une lecture', async ({
  page,
  isMobile,
}) => {
  // Onglets en haut sur desktop, onglets sous le titre sur mobile (P5c.7, V9) ;
  // sur mobile, « Utilisateurs » ouvre un menu (liste, comparaison).
  const bottomNav = page.getByTestId('route-tabs');
  const go = async (label: string) => {
    if (!isMobile) {
      await page.getByTestId('tracearr-nav').getByRole('tab', { name: label }).click();
    } else if (label === 'Utilisateurs' || label === 'Comparaison') {
      await bottomNav.getByRole('button', { name: 'Utilisateurs' }).click();
      await page
        .getByTestId(label === 'Utilisateurs' ? 'tracearr-menu-users' : 'tracearr-menu-compare')
        .click();
    } else {
      await bottomNav.getByRole('link', { name: label }).click();
    }
  };
  await page.goto('/tracearr');
  await expect(page.getByTestId('tracearr-stats')).toContainText('87');
  await expect(page.getByTestId('tracearr-history-row')).toHaveCount(5);
  // Résumé du visionnage (lot 8.1), calculé sur l'historique ; un spectateur mène à sa fiche.
  await page.getByTestId('watch-summary-range').getByRole('button', { name: '90 j' }).click();
  await expect(page.getByTestId('watch-summary').locator('[data-tile="plays"]')).toContainText(
    '28',
  );
  await expect(page.getByTestId('watch-summary-shows')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('watch-summary-clients')).toContainText('Plex Web');
  await page.getByTestId('watch-summary-users').getByRole('link', { name: 'alice' }).click();
  await expect(page).toHaveURL(/\/tracearr\/utilisateurs\/[A-Za-z0-9_-]{22}$/);
  await page.goBack();

  await go('En cours');
  await expect(page).toHaveURL(/\/tracearr\/en-cours$/);
  const card = page.getByTestId('session-card');
  await expect(card).toContainText('Les Veilleurs — S01E03 · Le Guet');
  // Détail d'une lecture (V19), bottom sheet sur mobile.
  await card.click();
  await expect(page.getByTestId('session-detail')).toBeVisible();
  await page.keyboard.press('Escape');
  // Arrêt d'une lecture (admin) : confirmation avec message, puis fermeture du détail.
  await card.click();
  await page.getByTestId('session-detail-terminate').click();
  await expect(page.getByTestId('session-terminate-message')).toContainText('Les Veilleurs');
  await page.getByTestId('session-terminate-reason').locator('input').fill('Pause dîner');
  await page.getByTestId('session-terminate-confirm').click();
  await expect(page.getByTestId('session-detail')).toBeHidden();
  await expect(page.getByText('Lecture arrêtée')).toBeVisible();

  await go('Statistiques');
  await expect(page.getByTestId('tracearr-quality')).toBeVisible();
  await page.getByTestId('tracearr-period').getByRole('button').first().click();

  await go('Historique');
  const rows = page.getByTestId('tracearr-history-row');
  await expect(rows).toHaveCount(24);
  await page.getByTestId('tracearr-history-more').click();
  await expect(rows).toHaveCount(28);
  // Fiche d'une lecture de l'historique.
  await rows.first().click();
  const sheet = page.getByTestId('tracearr-history-detail');
  await expect(sheet).toContainText('Lecture 1');
  await expect(sheet.getByTestId('tracearr-history-detail-quality')).toHaveText('1080p');
  await expect(sheet.getByTestId('tracearr-history-detail-player')).toContainText('Firefox');
  await page.getByTestId('dialog-close').click();
  await expect(sheet).toBeHidden();

  await go('Utilisateurs');
  await expect(page.getByTestId('tracearr-users')).toContainText('alice');

  // Fiche d'un utilisateur (P5d.2, V23) : historique et statistiques.
  await expect(page.getByTestId('tracearr-user-card')).toHaveCount(2);
  await page.getByTestId('tracearr-user-card').filter({ hasText: 'bob' }).click();
  await expect(page).toHaveURL(/\/tracearr\/utilisateurs\/[A-Za-z0-9_-]{22}$/);
  await expect(page.getByTestId('tracearr-user-name')).toContainText('bob');
  // 9 épisodes de « Les Veilleurs » sur Android TV dans l'historique simulé.
  await expect(page.getByTestId('tracearr-user-stats')).toContainText('9');
  await expect(page.getByTestId('tracearr-user-top')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('tracearr-user-platforms')).toContainText('Android TV');
  await expect(page.getByTestId('tracearr-user-history-row')).toHaveCount(9);
  if (isMobile)
    await expect(bottomNav.getByRole('button', { name: 'Utilisateurs' })).toHaveClass(/active/);
  await page.getByTestId('tracearr-user-back').click();
  await expect(page).toHaveURL(/\/tracearr\/utilisateurs$/);

  // Comparaison des utilisateurs : depuis le début, alice (19 films) devant bob
  // (9 épisodes) ; par durée, même ordre ; la fiche s'ouvre depuis le nom.
  await go('Comparaison');
  await expect(page).toHaveURL(/\/tracearr\/comparaison$/);
  const compare = page.getByTestId('tracearr-compare');
  await compare
    .getByTestId('tracearr-compare-period')
    .getByRole('button', { name: 'Depuis le début' })
    .click();
  const compareRows = compare.getByTestId('tracearr-compare-row');
  await expect(compareRows).toHaveCount(2);
  await expect(compareRows.first().getByTestId('tracearr-compare-name')).toHaveText('alice');
  await expect(compareRows.first()).toContainText('19 lectures');
  await expect(compareRows.nth(1).getByTestId('tracearr-compare-platforms')).toContainText(
    'Android TV',
  );
  await compare
    .getByTestId('tracearr-compare-metric')
    .getByRole('button', { name: 'Durée' })
    .click();
  await expect(compareRows.first().getByTestId('tracearr-compare-value')).toHaveText('19h 00m');
  if (isMobile)
    await expect(bottomNav.getByRole('button', { name: 'Utilisateurs' })).toHaveClass(/active/);
  await compareRows.nth(1).getByTestId('tracearr-compare-name').click();
  await expect(page.getByTestId('tracearr-user-name')).toContainText('bob');
});

test('Tracearr : « Vu » après association du compte par l’admin', async ({ page }) => {
  await setTracearrLink(page, 'alice');
  await page.goto('/profil');
  const card = page.getByTestId('profile-tracearr');
  await expect(card.getByTestId('profile-tracearr-account')).toHaveText('Compte Tracearr : alice');
  // Premier import en arrière-plan : la carte se relit jusqu'à sa fin.
  await expect(card.getByTestId('profile-tracearr-sync')).toContainText('3 lectures');

  try {
    // Film vu : badge dans la bibliothèque (carte sur desktop, ligne de la
    // vue liste sur mobile) et sur la fiche.
    await page.goto(LIBRARY);
    const movie = page
      .locator('[data-test="poster-card"], .movie-row')
      .filter({ has: page.getByText('Orbite Basse', { exact: true }) });
    await expect(movie.getByTestId('watched-badge')).toHaveText('Vu');
    await page.goto(`${LIBRARY}/1`);
    await expect(page.getByTestId('movie-detail').getByTestId('watched-badge')).toHaveText('Vu');

    // Série : épisodes vus sur la carte, la fiche, la saison et les épisodes.
    await page.goto(SERIES_LIBRARY);
    const series = page
      .locator('[data-test="poster-card"], .series-row')
      .filter({ has: page.getByText('Les Veilleurs', { exact: true }) });
    await expect(series.getByTestId('watched-badge')).toHaveText(/^2\/\d+ vus$/);
    await page.goto(`${SERIES_LIBRARY}/1`);
    await expect(page.getByTestId('series-badges').getByTestId('watched-badge')).toHaveText(
      /^2\/\d+ vus$/,
    );
    const season = page.locator('[data-season="1"]');
    await expect(season.getByTestId('season-watched')).toHaveText(/^2\/\d+ vus$/);
    if ((await season.getByTestId('episode-row').count()) === 0)
      await season.locator('.season__toggle').click();
    await expect(season.getByTestId('episode-watched')).toHaveCount(2);

    // Tableau de bord : tendances TMDB et derniers ajouts.
    await page.goto('/tableau-de-bord');
    const tile = (card: string, title: string) =>
      page
        .getByTestId(card)
        .locator('.v-card')
        .filter({ has: page.getByText(title, { exact: true }) })
        .getByTestId('watched-badge');
    await expect(tile('card-trending', 'Orbite Basse')).toHaveText('Vu');
    await expect(tile('card-recent', 'Les Veilleurs')).toHaveText(/^2\/\d+ vus$/);
  } finally {
    // Dissociation : les autres parcours voient la bibliothèque sans badge.
    await setTracearrLink(page, null);
    await page.goto('/profil');
    await expect(page.getByTestId('profile-tracearr-sync')).toHaveCount(0);
  }
});

test('Emby : activité et proxy d’images', async ({ request }) => {
  const activity = await request.get('/api/emby/activity');
  const body = (await activity.json()) as { streamCount: number; sessions: { poster: string }[] };
  expect(body.streamCount).toBe(1);
  const image = await request.get(body.sessions[0]?.poster ?? '');
  expect(image.headers()['content-type']).toBe('image/png');
});

test('Emby : page de la source (lectures en cours, derniers ajouts)', async ({
  page,
  isMobile,
}) => {
  await page.goto('/emby');
  // Entrée du menu, sous Activité (ordinateur).
  if (!isMobile) await expect(page.locator('[data-drawer-item="emby"]')).toBeVisible();
  await expect(page.getByTestId('activity-source-emby')).toHaveAttribute('aria-pressed', 'true');
  const card = page.getByTestId('session-card');
  await expect(card).toContainText('Le Phare des Brumes');
  await expect(card.getByTestId('session-progress')).toHaveText('20 / 100 min');
  await expect(page.getByTestId('emby-latest-item')).toHaveCount(2);
  await expect(page.getByTestId('emby-latest')).toContainText('Marées Hautes');
});

test('Jellyfin : jeton MediaBrowser, page de la source (lectures, derniers ajouts)', async ({
  page,
  isMobile,
}) => {
  await page.goto('/jellyfin');
  if (!isMobile) await expect(page.locator('[data-drawer-item="jellyfin"]')).toBeVisible();
  await expect(page.getByTestId('activity-source-jellyfin')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const card = page.getByTestId('session-card');
  await expect(card).toContainText('Les Lanternes');
  await expect(card.getByTestId('session-progress')).toHaveText('60 / 120 min');
  await expect(page.getByTestId('jellyfin-latest-item')).toHaveCount(2);
  await expect(page.getByTestId('jellyfin-latest')).toContainText('Cimes');
  // Affiches proxifiées par Hubarr, jamais l'adresse du serveur.
  expect(await page.content()).not.toContain(MOCKS_URL);
  const image = await page.request.get('api/jellyfin/image?item=4a0000000000000000000000000000a1');
  expect(image.headers()['content-type']).toBe('image/png');
});

test('Jellyfin : « Reprendre », « À suivre » et séries en pause après le lien choisi', async ({
  page,
}) => {
  const link = async (name: RegExp) => {
    await page.goto('/admin/settings/users');
    const row = page.locator('[data-test^="user-row-"]', { hasText: ADMIN.email });
    await row.locator('[data-test^="user-edit-"]').click();
    const dialog = page.getByTestId('user-dialog');
    await dialog.getByTestId('user-jellyfin').locator('.v-field').click();
    await page.getByRole('option', { name }).click();
    await dialog.getByTestId('user-submit').click();
    await expect(dialog).toBeHidden();
  };
  await link(/^carol$/);
  try {
    await page.goto('/jellyfin/moi');
    await expect(page.getByTestId('jellyfin-progress-resume')).toContainText('Les Lanternes');
    const next = page.getByTestId('jellyfin-progress-next_up');
    await expect(next).toContainText('Cimes');
    await expect(next).toContainText('S02E04 · Le Col');
    const paused = page.getByTestId('jellyfin-progress-paused').getByTestId('progress-grid-item');
    await expect(paused).toHaveCount(1);
    await expect(paused).toContainText('Vents Contraires');
    await page.goto('/jellyfin/utilisateurs');
    const users = page.getByTestId('progress-user-card');
    await expect(users).toHaveCount(2);
    await expect(users.first()).toContainText('carol');
    await expect(users.first()).toContainText('Compte Hubarr');
  } finally {
    await link(/^Aucun$/);
  }
  await page.goto('/jellyfin/moi');
  await expect(page.getByTestId('jellyfin-mine-unlinked')).toBeVisible();
});

test('Plex : page de la source (lectures, derniers ajouts, bibliothèques)', async ({
  page,
  isMobile,
}) => {
  await page.goto('/plex/en-cours');
  if (!isMobile) await expect(page.locator('[data-drawer-item="plex"]')).toBeVisible();
  await expect(page.getByTestId('activity-source-plex')).toHaveAttribute('aria-pressed', 'true');
  const card = page.getByTestId('session-card');
  await expect(card).toContainText('Orbite Basse');
  await expect(card.getByTestId('session-progress')).toHaveText('30 / 100 min');
  // Le film et la saison ; l'album est écarté.
  await expect(page.getByTestId('plex-latest-item')).toHaveCount(2);
  await expect(page.getByTestId('plex-latest')).toContainText('Les Veilleurs');
  const libraries = page.getByTestId('plex-libraries');
  await expect(libraries.getByTestId('library-row')).toHaveCount(3);
  await expect(libraries).toContainText('18 épisodes');
  // Affiche proxifiée : aucune adresse du serveur Plex dans la page.
  const poster = await page.request.get('/api/plex/image?item=5001');
  expect(poster.headers()['content-type']).toBe('image/png');
  expect(await page.content()).not.toContain(MOCKS_URL);
});

test('Plex : suivi de lecture de tous les utilisateurs (onglet de l’admin)', async ({
  page,
  isMobile,
}) => {
  await page.goto('/plex');
  // Onglets en haut sur desktop, barre basse sur mobile.
  if (isMobile)
    await page.getByTestId('route-tabs').getByRole('link', { name: 'Utilisateurs' }).click();
  else await page.getByRole('tab', { name: 'Utilisateurs' }).click();
  await expect(page).toHaveURL(/\/plex\/utilisateurs$/);
  // Historique de 30 jours : deux lectures de Carol, une du propriétaire.
  await expect(page.locator('[data-tile="plays"]')).toContainText('3');
  await expect(page.locator('[data-tile="viewers"]')).toContainText('2');
  const cards = page.getByTestId('progress-user-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText('carol');
  // Liste légère (lot 26.1) : dernière activité tirée de l'historique.
  await expect(cards.first().getByTestId('progress-user-activity')).toContainText(
    'Dernière activité',
  );
  await cards.first().click();
  // Page de Carol, lue avec son jeton (lu sur plex.tv) : « Les Veilleurs » à suivre,
  // donc pas en pause.
  await expect(page).toHaveURL(/\/plex\/utilisateurs\/101$/);
  await expect(page.getByTestId('progress-user-name')).toHaveText('carol');
  await expect(
    page.getByTestId('progress-user-stats').locator('[data-tile="plays"]'),
  ).toContainText('2');
  await expect(page.getByTestId('plex-progress-next_up')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('plex-progress-paused')).toHaveCount(0);
  await page.getByTestId('progress-user-back').click();
  await expect(page).toHaveURL(/\/plex\/utilisateurs$/);
  // Aucun jeton dans la page.
  expect(await page.content()).not.toContain('e2e-plex-share');
});

test('Plex : résumé, statistiques et historique tirés de l’historique de Plex (lot 26.2)', async ({
  page,
  isMobile,
}) => {
  await page.goto('/plex');
  await expect(page.getByTestId('plex-page')).toHaveAttribute('data-section', 'summary');
  // Résumé sur 30 jours : deux lectures de Carol, une du propriétaire ; durée estimée.
  const summary = page.getByTestId('watch-summary');
  await expect(summary.locator('[data-tile="plays"]')).toContainText('3');
  await expect(summary.locator('[data-tile="viewers"]')).toContainText('2');
  await expect(summary.locator('[data-tile="transcoded"]')).toHaveCount(0);
  await expect(page.getByTestId('watch-summary-movies')).toContainText('Orbite Basse');
  await expect(page.getByTestId('watch-summary-users')).toContainText('carol');
  await expect(page.getByTestId('plex-summary-note')).toBeVisible();
  // Dernières lectures, puis l'onglet Historique.
  await expect(page.getByTestId('plex-history-row')).toHaveCount(4);
  await page.getByTestId('plex-see-history').click();
  await expect(page).toHaveURL(/\/plex\/historique$/);
  await expect(page.getByTestId('plex-history-row').first()).toContainText('Le Phare des Brumes');
  await expect(page.getByTestId('plex-history-row').last()).toContainText(
    'Les Veilleurs — S01E06 Le Guet',
  );
  // Filtre par utilisateur : les lectures de Carol seulement.
  await page.getByTestId('plex-history-user').locator('.v-field').click();
  await page.getByRole('option', { name: 'carol' }).click();
  await expect(page.getByTestId('plex-history-row')).toHaveCount(3);

  // Statistiques : tuiles et graphiques (onglets en haut, ou barre de la route sur mobile).
  if (isMobile)
    await page.getByTestId('route-tabs').getByRole('link', { name: 'Statistiques' }).click();
  else await page.getByRole('tab', { name: 'Statistiques' }).click();
  await expect(page).toHaveURL(/\/plex\/statistiques$/);
  const tiles = page.getByTestId('plex-stats-tiles');
  await expect(tiles.locator('[data-tile="movie"]')).toContainText('Orbite Basse');
  await expect(tiles.locator('[data-tile="user"]')).toContainText('carol');
  await expect(page.getByTestId('plex-stats-weekdays')).toBeVisible();
  await expect(page.getByTestId('plex-stats-byUser')).toBeVisible();
  // Sur 90 jours, l'épisode de Carol compte : série la plus vue.
  await page.getByTestId('plex-stats-range').getByRole('button', { name: '90 j' }).click();
  await expect(tiles.locator('[data-tile="show"]')).toContainText('Les Veilleurs');
  // Aucune adresse du serveur Plex dans la page.
  expect(await page.content()).not.toContain(MOCKS_URL);
});

test('Emby : « Reprendre » et « À suivre » après le lien choisi dans Utilisateurs', async ({
  page,
}) => {
  const link = async (name: RegExp) => {
    await page.goto('/admin/settings/users');
    const row = page.locator('[data-test^="user-row-"]', { hasText: ADMIN.email });
    await row.locator('[data-test^="user-edit-"]').click();
    const dialog = page.getByTestId('user-dialog');
    await dialog.getByTestId('user-emby').locator('.v-field').click();
    await page.getByRole('option', { name }).click();
    await dialog.getByTestId('user-submit').click();
    await expect(dialog).toBeHidden();
  };
  await link(/^alice$/);
  try {
    // Le suivi du compte a son onglet, « Mon Emby » (lot 26.3).
    await page.goto('/emby/moi');
    const resume = page.getByTestId('emby-progress-resume');
    await expect(resume).toContainText('Le Phare des Brumes');
    await expect(resume.getByTestId('poster-progress')).toBeVisible();
    const next = page.getByTestId('emby-progress-next_up');
    await expect(next).toContainText('Marées Hautes');
    await expect(next).toContainText('S01E03 · La Relève');
    // Séries en pause : en grille, sans « Marées Hautes » (déjà dans « À suivre »).
    const paused = page.getByTestId('emby-progress-paused').getByTestId('progress-grid-item');
    await expect(paused).toHaveCount(1);
    await expect(paused).toContainText('Brumes du Nord');
    // Suivi de tous : sa propre page ; alice reliée au compte admin, l'utilisateur
    // désactivé écarté.
    await page.goto('/emby/utilisateurs');
    const users = page.getByTestId('progress-user-card');
    await expect(users).toHaveCount(2);
    await expect(users.first()).toContainText('alice');
    await expect(users.first()).toContainText('Compte Hubarr');
    await expect(users.first().getByTestId('progress-user-activity')).toContainText(
      'Dernière activité il y a 1 heure',
    );
    await expect(users.last().getByTestId('progress-user-activity')).toHaveText(
      'Aucune activité connue',
    );
  } finally {
    await link(/^Aucun$/);
  }
  await page.goto('/emby/moi');
  await expect(page.getByTestId('emby-mine-unlinked')).toBeVisible();
  await expect(page.getByTestId('emby-progress-resume')).toHaveCount(0);
});

test('« Vu » depuis Emby : bibliothèque, fiche série et calendrier', async ({ page }) => {
  const link = async (name: RegExp) => {
    await page.goto('/admin/settings/users');
    const row = page.locator('[data-test^="user-row-"]', { hasText: ADMIN.email });
    await row.locator('[data-test^="user-edit-"]').click();
    const dialog = page.getByTestId('user-dialog');
    await dialog.getByTestId('user-emby').locator('.v-field').click();
    await page.getByRole('option', { name }).click();
    await dialog.getByTestId('user-submit').click();
    await expect(dialog).toBeHidden();
  };
  // alice a vu Orbite Basse et les trois premiers épisodes des Veilleurs.
  await link(/^alice$/);
  try {
    await page.goto(LIBRARY);
    const movie = page
      .locator('[data-test="poster-card"], .movie-row')
      .filter({ has: page.getByText('Orbite Basse', { exact: true }) });
    await expect(movie.getByTestId('watched-badge')).toHaveText('Vu');

    await page.goto(`${SERIES_LIBRARY}/1`);
    await expect(page.getByTestId('series-badges').getByTestId('watched-badge')).toHaveText(
      /^3\/\d+ vus$/,
    );
    const season = page.locator('[data-season="1"]');
    await expect(season.getByTestId('season-watched')).toHaveText(/^3\/\d+ vus$/);
    if ((await season.getByTestId('episode-row').count()) === 0)
      await season.locator('.season__toggle').click();
    await expect(season.getByTestId('episode-watched')).toHaveCount(3);

    // Calendrier : sortie numérique d'Orbite Basse (il y a trois jours) cochée,
    // Cartographes (hier, pas vu) sans coche.
    const day = (offset: number) =>
      new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    await page.goto(`/calendrier?date=${day(-3)}`);
    const agenda = page.getByTestId('calendar-day');
    const orbit = agenda.getByTestId('calendar-event').filter({ hasText: 'Orbite Basse' });
    await expect(orbit.getByTestId('calendar-event-watched')).toBeVisible();
    await page.goto(`/calendrier?date=${day(-1)}`);
    const maps = agenda.getByTestId('calendar-event').filter({ hasText: 'Cartographes' });
    await expect(maps).toBeVisible();
    await expect(maps.getByTestId('calendar-event-watched')).toHaveCount(0);
  } finally {
    await link(/^Aucun$/);
  }
});

test('niveau personnel : « Mon Emby » seul, sans rien d’autre du serveur', async ({
  page,
  browser,
}, info) => {
  const email = `personnel-${info.project.name}@hubarr.test`;
  const password = 'personnel-e2e-123';
  await page.goto('/admin/settings/users');
  await page.getByTestId('user-add').click();
  let dialog = page.getByTestId('user-dialog');
  await dialog.getByTestId('user-email').locator('input').fill(email);
  await dialog.getByTestId('user-display-name').locator('input').fill('Personnel');
  await dialog.getByTestId('user-password').locator('input').fill(password);
  await dialog.getByTestId('permission-emby-personal').click();
  await dialog.getByTestId('permission-plex-personal').click();
  // « Personnel » n'existe que sur les serveurs média.
  await expect(dialog.getByTestId('permission-tautulli-personal')).toHaveCount(0);
  await dialog.getByTestId('user-submit').click();
  await expect(dialog).toBeHidden();
  const row = page.locator('[data-test^="user-row-"]', { hasText: email });
  await expect(row).toContainText('Personnel : 2');
  const linkEmby = async (name: RegExp) => {
    await page.goto('/admin/settings/users');
    await page
      .locator('[data-test^="user-row-"]', { hasText: email })
      .locator('[data-test^="user-edit-"]')
      .click();
    dialog = page.getByTestId('user-dialog');
    await dialog.getByTestId('user-emby').locator('.v-field').click();
    await page.getByRole('option', { name }).click();
    await dialog.getByTestId('user-submit').click();
    await expect(dialog).toBeHidden();
  };
  await linkEmby(/^alice$/);

  try {
    const { baseURL, locale, viewport, isMobile, hasTouch } = info.project.use;
    const settings = { baseURL, locale, viewport, isMobile, hasTouch };
    const context = await browser.newContext({
      ...(Object.fromEntries(
        Object.entries(settings).filter(([, value]) => value !== undefined),
      ) as BrowserContextOptions),
      storageState: { cookies: [], origins: [] },
    });
    const user = await context.newPage();
    await user.goto('/login');
    await user.getByTestId('login-email').locator('input').fill(email);
    await user.getByTestId('login-password').locator('input').fill(password);
    await user.getByTestId('login-submit').click();
    await expect(user).not.toHaveURL(/\/login$/);

    // La page Emby s'ouvre sur « Mon Emby », seul onglet : ni onglets, ni
    // lectures en cours, ni derniers ajouts.
    await user.goto('/emby');
    await expect(user).toHaveURL(/\/emby\/moi$/);
    await expect(user.getByTestId('emby-progress-resume')).toContainText('Le Phare des Brumes');
    await expect(user.getByTestId('emby-progress-next_up')).toContainText('Marées Hautes');
    await expect(user.getByTestId('emby-nav')).toHaveCount(0);
    await expect(user.getByTestId('route-tabs')).toHaveCount(0);
    await expect(user.getByTestId('session-card')).toHaveCount(0);
    await expect(user.getByTestId('emby-latest')).toHaveCount(0);
    // Un autre onglet ramène à « Mon Emby » ; l'API refuse le reste.
    await user.goto('/plex/historique');
    await expect(user).toHaveURL(/\/plex\/moi$/);
    await expect(user.getByTestId('plex-mine-unlinked')).toBeVisible();
    expect((await user.request.get('/api/emby/activity')).status()).toBe(403);
    expect((await user.request.get('/api/plex/history')).status()).toBe(403);
    await context.close();
  } finally {
    await linkEmby(/^Aucun$/);
  }
});

test('Plex : « Ouvrir dans Plex » sur les fiches film et série', async ({ page }) => {
  await page.goto(`${LIBRARY}/1`);
  await expect(page.getByTestId('movie-detail')).toBeVisible();
  await expect(page.getByTestId('open-in-plex')).toHaveAttribute(
    'href',
    'https://app.plex.tv/desktop/#!/server/e2eplexmachine0001/details?key=%2Flibrary%2Fmetadata%2F5001',
  );
  await page.goto(`${SERIES_LIBRARY}/1`);
  await expect(page.getByTestId('series-detail')).toBeVisible();
  await expect(page.getByTestId('open-in-plex')).toHaveAttribute('href', /metadata%2F5100$/);
  // Film absent des bibliothèques Plex : pas de lien.
  await page.goto(`${LIBRARY}/2`);
  await expect(page.getByTestId('movie-title')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('open-in-plex')).toHaveCount(0);
});
