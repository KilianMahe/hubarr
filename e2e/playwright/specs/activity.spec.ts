// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours d'activité (P3e.4 ; page unique, lot 9 de la refonte Cinéma), en
// desktop et en mobile, contre les faux Tracearr, Tautulli, Plex, Emby et
// Jellyfin : une seule page Activité aux onglets communs fusionnés (une
// lecture vue par trois sources n'y figure qu'une fois), filtre par serveur,
// arrêt d'une lecture par Tracearr, statistiques et historique fusionnés,
// onglets propres (Mon Plex / Mon Emby / Mon Jellyfin, Utilisateurs,
// Comparaison, Tautulli) ; proxy d'images ; « Vu » via Tracearr (lot 7) ;
// « Ouvrir dans Plex » (lot 6 des évolutions 1.5) ; suivi de lecture de Plex,
// d'Emby et de Jellyfin (lot 8.2) ; « Vu » depuis le serveur média relié (lot 30).

import { expect, test, type BrowserContextOptions, type Page } from '@playwright/test';
import { ADMIN, LIBRARY, MOCKS_URL, SERIES_LIBRARY } from './env';
import { setTracearrLink } from './tracearr';

/** Onglet de la page Activité : en haut sur desktop, rangée d'onglets sous le titre sur mobile. */
async function goTab(page: Page, isMobile: boolean, label: string): Promise<void> {
  if (isMobile) await page.getByTestId('route-tabs').getByRole('link', { name: label }).click();
  else await page.getByTestId('activity-nav').getByRole('tab', { name: label }).click();
}

test('Activité : une seule page, une lecture vue par trois sources n’y figure qu’une fois', async ({
  page,
  isMobile,
}) => {
  await page.goto('/activite');
  await expect(page.getByTestId('activity-page')).toHaveAttribute('data-section', 'summary');
  // Une seule entrée « Activité » dans le menu (ordinateur), plus une par source.
  if (!isMobile) {
    await expect(page.locator('[data-drawer-item="activity"]')).toBeVisible();
    for (const id of ['tracearr', 'tautulli', 'plex', 'emby', 'jellyfin'])
      await expect(page.locator(`[data-drawer-item="${id}"]`)).toHaveCount(0);
    await expect(page.getByTestId('activity-nav').getByRole('tab')).toHaveText([
      'Résumé',
      'En cours',
      'Statistiques',
      'Historique',
      'Mon Plex',
      'Mon Emby',
      'Mon Jellyfin',
      'Utilisateurs',
      'Comparaison',
      'Tautulli',
    ]);
  }
  // Filtre par serveur : un serveur par nom, le même derrière Tracearr, Tautulli et Plex.
  const servers = page.getByTestId('activity-server').first();
  for (const name of ['Tous', 'Plex E2E', 'Emby E2E', 'Jellyfin E2E'])
    await expect(servers.getByRole('button', { name })).toBeVisible();
  await expect(page.getByTestId('activity-summary-tiles').locator('[data-tile]')).toHaveCount(6);

  // « Lecture 1 » : Tracearr, Tautulli et Plex la rapportent, une seule ligne.
  const shared = page
    .getByTestId('activity-recent')
    .getByTestId('play-row')
    .filter({ hasText: 'Lecture 1' });
  await expect(shared).toHaveCount(1);
  await expect(shared).toHaveAttribute('data-sources', 'tracearr,tautulli,plex');
  await expect(shared).toContainText('3 sources');
  await shared.click();
  const detail = page.getByTestId('play-detail');
  for (const name of ['Tracearr', 'Tautulli', 'Plex'])
    await expect(detail.getByTestId('play-detail-sources')).toContainText(name);
  await expect(detail.getByTestId('play-detail-player')).toContainText('Firefox');
  await page.getByTestId('dialog-close').click();
  await expect(detail).toBeHidden();

  // Anciennes adresses : l'onglet équivalent.
  await page.goto('/tracearr/historique');
  await expect(page).toHaveURL(/\/activite\/historique$/);
  await page.goto('/plex/moi');
  await expect(page).toHaveURL(/\/activite\/mon-plex$/);
  // Aucune adresse d'un serveur dans la page.
  expect(await page.content()).not.toContain(MOCKS_URL);
});

test('Activité : en cours, filtre par serveur, arrêt d’une lecture, statistiques et historique', async ({
  page,
  isMobile,
}) => {
  await page.goto('/activite/en-cours');
  const cards = page.getByTestId('session-card');
  await expect(cards.filter({ hasText: 'Les Veilleurs — S01E03 · Le Guet' })).toHaveCount(1);
  await expect(cards.filter({ hasText: 'Le Phare des Brumes' })).toHaveCount(1);
  await expect(cards.filter({ hasText: 'Les Lanternes' })).toHaveCount(1);
  // Affiches proxifiées par Hubarr.
  await expect(cards.first().locator('img')).toHaveAttribute('src', /^api\//);
  // Derniers ajouts de chaque serveur ; bibliothèques de Plex (l'album est écarté).
  await expect(page.getByTestId('plex-latest-item')).toHaveCount(2);
  await expect(page.getByTestId('emby-latest-item')).toHaveCount(2);
  await expect(page.getByTestId('jellyfin-latest-item')).toHaveCount(2);
  const libraries = page.getByTestId('plex-libraries');
  await expect(libraries.getByTestId('library-row')).toHaveCount(3);
  await expect(libraries).toContainText('18 épisodes');

  // Serveur Emby : ses lectures et ses derniers ajouts seulement.
  const servers = page.getByTestId('activity-server').first();
  await servers.getByRole('button', { name: 'Emby E2E' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Le Phare des Brumes');
  await expect(cards.getByTestId('session-progress')).toHaveText('20 / 100 min');
  await expect(page.getByTestId('plex-latest')).toHaveCount(0);
  await expect(page.getByTestId('emby-latest')).toContainText('Marées Hautes');
  await servers.getByRole('button', { name: 'Tous' }).click();

  // Lecture vue par Tracearr : détail (bottom sheet sur mobile), puis arrêt.
  const episode = cards.filter({ hasText: 'Les Veilleurs — S01E03 · Le Guet' });
  await episode.click();
  await expect(page.getByTestId('session-detail')).toBeVisible();
  await expect(page.getByTestId('session-detail-server')).toHaveText('Plex E2E');
  await page.getByTestId('session-detail-terminate').click();
  await expect(page.getByTestId('session-terminate-message')).toContainText('Les Veilleurs');
  await page.getByTestId('session-terminate-reason').locator('input').fill('Pause dîner');
  await page.getByTestId('session-terminate-confirm').click();
  await expect(page.getByTestId('session-detail')).toBeHidden();
  await expect(page.getByText('Lecture arrêtée')).toBeVisible();

  // Statistiques recalculées sur l'historique fusionné.
  await goTab(page, isMobile, 'Statistiques');
  await expect(page).toHaveURL(/\/activite\/statistiques$/);
  const tiles = page.getByTestId('activity-stats-tiles');
  await expect(tiles.locator('[data-tile="plays"]')).toContainText(/\d/);
  await expect(page.getByTestId('activity-stats-quality')).toBeVisible();
  await expect(page.getByTestId('activity-stats-top-shows')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('bar-chart').first()).toBeVisible();
  await page.getByTestId('activity-stats-period').getByRole('button', { name: 'Année' }).click();
  await expect(page.getByTestId('activity-stats-daily')).toContainText('Lectures par semaine');

  // Historique fusionné : 25 par page, puis la suite.
  await goTab(page, isMobile, 'Historique');
  await expect(page).toHaveURL(/\/activite\/historique$/);
  const rows = page.getByTestId('activity-history').getByTestId('play-row');
  await expect(rows).toHaveCount(25);
  await page.getByTestId('activity-history-more').click();
  await expect(rows).toHaveCount(32);
  await expect(page.getByTestId('activity-history-more')).toHaveCount(0);
  await rows.filter({ hasText: 'Le Phare des Brumes' }).first().click();
  await expect(page.getByTestId('play-detail-sources')).toContainText('Plex');
  await page.getByTestId('dialog-close').click();
});

test('Activité : onglet Tautulli (statistiques détaillées, historique, métadonnées)', async ({
  page,
}) => {
  await page.goto('/tautulli');
  await expect(page).toHaveURL(/\/activite\/tautulli$/);
  await expect(page.locator('[data-tile="peak"]')).toContainText(/\d{2}:\d{2}/);
  await expect(page.getByTestId('tautulli-stats')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('bar-chart').first()).toBeVisible();
  const rows = page.getByTestId('tautulli-history-row');
  await expect(rows).toHaveCount(25);
  await page.getByTestId('tautulli-history-more').click();
  // 40 lectures anciennes et la lecture commune de la page Activité.
  await expect(rows).toHaveCount(41);
  await rows.nth(1).click();
  await expect(page.getByTestId('tautulli-metadata')).toBeVisible();

  // Tableau de bord (source Tautulli) : la fenêtre des métadonnées.
  await page.goto('/tableau-de-bord');
  await page.getByTestId('card-activity').getByTestId('activity-row').first().click();
  await expect(page.getByTestId('tautulli-metadata')).toContainText('signal');
});

test('Activité : utilisateurs (fiches Tracearr, suivi de Plex) et comparaison', async ({
  page,
  isMobile,
}) => {
  await page.goto('/tracearr/utilisateurs');
  await expect(page).toHaveURL(/\/activite\/utilisateurs$/);
  await expect(page.getByTestId('tracearr-users')).toContainText('alice');

  // Fiche d'un utilisateur Tracearr (P5d.2, V23) : historique et statistiques.
  await expect(page.getByTestId('tracearr-user-card')).toHaveCount(2);
  await page.getByTestId('tracearr-user-card').filter({ hasText: 'bob' }).click();
  await expect(page).toHaveURL(/\/activite\/utilisateurs\/tracearr\/[A-Za-z0-9_-]{22}$/);
  await expect(page.getByTestId('tracearr-user-name')).toContainText('bob');
  // 9 épisodes de « Les Veilleurs » sur Android TV dans l'historique simulé.
  await expect(page.getByTestId('tracearr-user-stats')).toContainText('9');
  await expect(page.getByTestId('tracearr-user-top')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('tracearr-user-platforms')).toContainText('Android TV');
  await expect(page.getByTestId('tracearr-user-history').getByTestId('play-row')).toHaveCount(9);
  if (isMobile)
    await expect(
      page.getByTestId('route-tabs').getByRole('link', { name: 'Utilisateurs' }),
    ).toHaveClass(/active/);
  await page.getByTestId('tracearr-user-back').click();
  await expect(page).toHaveURL(/\/activite\/utilisateurs$/);

  // Suivi de lecture de Plex (admin) : la fiche de Carol, lue avec son jeton.
  const plex = page.getByTestId('plex-progress-users');
  const carol = plex.getByTestId('progress-user-card').filter({ hasText: 'carol' });
  await expect(carol.getByTestId('progress-user-activity')).toContainText('Dernière activité');
  await carol.click();
  await expect(page).toHaveURL(/\/activite\/utilisateurs\/plex\/101$/);
  await expect(page.getByTestId('progress-user-name')).toHaveText('carol');
  await expect(
    page.getByTestId('progress-user-stats').locator('[data-tile="plays"]'),
  ).toContainText('2');
  await expect(page.getByTestId('plex-progress-next_up')).toContainText('Les Veilleurs');
  await expect(page.getByTestId('plex-progress-paused')).toHaveCount(0);
  await page.getByTestId('progress-user-back').click();
  await expect(page).toHaveURL(/\/activite\/utilisateurs$/);
  // Aucun jeton dans la page.
  expect(await page.content()).not.toContain('e2e-plex-share');

  // Comparaison des utilisateurs : depuis le début, alice (19 films) devant bob
  // (9 épisodes) ; par durée, même ordre ; la fiche s'ouvre depuis le nom.
  await goTab(page, isMobile, 'Comparaison');
  await expect(page).toHaveURL(/\/activite\/comparaison$/);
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

test('Jellyfin : jeton MediaBrowser et proxy d’images', async ({ page }) => {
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
    await page.goto('/activite/mon-jellyfin');
    await expect(page.getByTestId('jellyfin-progress-resume')).toContainText('Les Lanternes');
    const next = page.getByTestId('jellyfin-progress-next_up');
    await expect(next).toContainText('Cimes');
    await expect(next).toContainText('S02E04 · Le Col');
    const paused = page.getByTestId('jellyfin-progress-paused').getByTestId('progress-grid-item');
    await expect(paused).toHaveCount(1);
    await expect(paused).toContainText('Vents Contraires');
    await page.goto('/activite/utilisateurs');
    const users = page.getByTestId('jellyfin-progress-users').getByTestId('progress-user-card');
    await expect(users).toHaveCount(2);
    await expect(users.first()).toContainText('carol');
    await expect(users.first()).toContainText('Compte Hubarr');
  } finally {
    await link(/^Aucun$/);
  }
  await page.goto('/activite/mon-jellyfin');
  await expect(page.getByTestId('jellyfin-mine-unlinked')).toBeVisible();
});

test('Plex : proxy d’images', async ({ page }) => {
  const poster = await page.request.get('/api/plex/image?item=5001');
  expect(poster.headers()['content-type']).toBe('image/png');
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
    await page.goto('/activite/mon-emby');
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
    await page.goto('/activite/utilisateurs');
    const users = page.getByTestId('emby-progress-users').getByTestId('progress-user-card');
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
  await page.goto('/activite/mon-emby');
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

test('niveau personnel : « Mon Plex » et « Mon Emby » seuls, sans rien d’autre des serveurs', async ({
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
  // « Personnel » n'existe que sur les serveurs média ; il l'emporte sur les
  // droits donnés à Tracearr et à Tautulli (#418).
  await expect(dialog.getByTestId('permission-tautulli-personal')).toHaveCount(0);
  await dialog.getByTestId('permission-tracearr-write').click();
  await dialog.getByTestId('permission-tautulli-read').click();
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

    // « Mon Emby » et « Mon Plex », seuls onglets de la page Activité : ni
    // lectures en cours, ni derniers ajouts, ni filtre par serveur.
    await user.goto('/emby/moi');
    await expect(user).toHaveURL(/\/activite\/mon-emby$/);
    await expect(user.getByTestId('emby-progress-resume')).toContainText('Le Phare des Brumes');
    await expect(user.getByTestId('emby-progress-next_up')).toContainText('Marées Hautes');
    if (info.project.use.isMobile)
      await expect(user.getByTestId('route-tabs').getByRole('link')).toHaveText([
        'Mon Plex',
        'Mon Emby',
      ]);
    else
      await expect(user.getByTestId('activity-nav').getByRole('tab')).toHaveText([
        'Mon Plex',
        'Mon Emby',
      ]);
    await expect(user.getByTestId('activity-server')).toHaveCount(0);
    await expect(user.getByTestId('session-card')).toHaveCount(0);
    await expect(user.getByTestId('emby-latest')).toHaveCount(0);
    // Un onglet fermé ramène au premier ouvert ; l'API ne donne rien d'autre.
    await user.goto('/activite/historique');
    await expect(user).toHaveURL(/\/activite\/mon-plex$/);
    await expect(user.getByTestId('plex-mine-unlinked')).toBeVisible();
    expect((await user.request.get('/api/emby/activity')).status()).toBe(403);
    for (const path of ['/api/tracearr/comparison', '/api/tracearr/users', '/api/tautulli/stats'])
      expect((await user.request.get(path)).status()).toBe(403);
    await user.goto('/activite/comparaison');
    await expect(user).toHaveURL(/\/activite\/mon-plex$/);
    const history = await user.request.get('/api/activite/historique');
    expect(((await history.json()) as { rows: unknown[] }).rows).toEqual([]);
    await context.close();
  } finally {
    await linkEmby(/^Aucun$/);
  }
});

test('lecture seule : ni « Utilisateurs » ni fiches, « Comparaison » sans lien (#418)', async ({
  page,
  browser,
}, info) => {
  const email = `lecteur-activite-${info.project.name}@hubarr.test`;
  const password = 'lecteur-e2e-123';
  await page.goto('/admin/settings/users');
  await page.getByTestId('user-add').click();
  const dialog = page.getByTestId('user-dialog');
  await dialog.getByTestId('user-email').locator('input').fill(email);
  await dialog.getByTestId('user-display-name').locator('input').fill('Lecteur');
  await dialog.getByTestId('user-password').locator('input').fill(password);
  await dialog.getByTestId('permission-tracearr-read').click();
  await dialog.getByTestId('permission-plex-read').click();
  await dialog.getByTestId('user-submit').click();
  await expect(dialog).toBeHidden();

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

  // Onglet « Utilisateurs » absent, ses adresses ramènent au résumé.
  await user.goto('/activite/comparaison');
  const nav = isMobile
    ? user.getByTestId('route-tabs').getByRole('link')
    : user.getByTestId('activity-nav').getByRole('tab');
  await expect(nav.filter({ hasText: 'Comparaison' })).toHaveCount(1);
  await expect(nav.filter({ hasText: 'Utilisateurs' })).toHaveCount(0);
  // Comparaison visible, sans lien vers les fiches.
  const rows = user.getByTestId('tracearr-compare').getByTestId('tracearr-compare-row');
  await expect(rows.first()).toBeVisible();
  await expect(rows.locator('a')).toHaveCount(0);
  for (const path of ['/tracearr/utilisateurs', '/activite/utilisateurs', '/plex/utilisateurs']) {
    await user.goto(path);
    await expect(user).toHaveURL(/\/activite$/);
  }
  expect((await user.request.get('/api/tracearr/users')).status()).toBe(403);
  expect((await user.request.get('/api/plex/progress/users')).status()).toBe(403);
  await context.close();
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
