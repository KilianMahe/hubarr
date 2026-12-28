// SPDX-License-Identifier: AGPL-3.0-or-later
// Parcours P4 (P4.6), en desktop et en mobile, contre les faux Radarr,
// Sonarr, Seerr et TMDB : tableau de bord (cartes indépendantes, aperçu
// rapide), calendrier et flux iCal, découverte (fiche, watchlist, ajout
// rapide à Radarr, suggestions du lot 8, sous-onglets du lot 12,
// recommandations personnelles du lot 31), calendrier dédoublonné entre
// instances (lot 32), recherche globale.

import { expect, test, type Page } from '@playwright/test';
import { ADMIN, MOCKS_URL, RADARR_KEY } from './env';
import { setTracearrLink } from './tracearr';

/** alice, utilisateur du faux Emby. */
const EMBY_ALICE = 'a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1';

test.beforeEach(async ({ request }) => {
  for (const service of ['radarr', 'sonarr', 'seerr', 'tmdb']) {
    await request.post(`${MOCKS_URL}/${service}/__reset`);
  }
});

test('tableau de bord : salutation, indicateurs, À faire, cartes, aperçu rapide d’un ajout récent', async ({
  page,
  isMobile,
}) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('page-title')).toContainText('Admin E2E');
  await expect(page.getByTestId('attention-card')).toBeVisible();
  // Zone de salutation fixe en tête : date, salutation, recherche et cloche
  // (mobile ; sur PC, dans l'en-tête de la barre latérale, ticket #330),
  // disposition, chiffres ; mise en avant en carte sur PC, en ligne de pied
  // sur mobile (lot 5B).
  const hero = page.getByTestId('dashboard-hero');
  await expect(hero.getByTestId('page-title')).toBeVisible();
  await expect(hero.getByTestId('dashboard-clock')).toBeVisible();
  await expect(hero.getByTestId('layout-edit')).toBeVisible();
  const tools = isMobile ? hero : page.getByTestId('nav-drawer');
  await expect(tools.getByTestId('global-search-open')).toBeVisible();
  await expect(tools.getByTestId('notification-center')).toBeVisible();
  if (!isMobile) {
    await expect(hero.getByTestId('global-search-open')).toHaveCount(0);
    await expect(hero.getByTestId('notification-center')).toHaveCount(0);
  }
  await expect(hero.getByTestId('hero-stat-value').first()).toHaveText(/^\d+$/);
  if (isMobile) {
    // Mobile : les trois premiers chiffres (films, séries, débit), sans mise en avant.
    await expect(hero.getByTestId('hero-stat')).toHaveCount(3);
    for (const stat of ['films', 'series', 'speed'])
      await expect(hero.locator(`[data-stat="${stat}"]`)).toBeVisible();
    await expect(hero.getByTestId('hero-spot')).toHaveCount(0);
    // Image du titre mis en avant en fond, ligne « Titre · année › » vers la fiche.
    await expect(hero.getByTestId('hero-image')).toBeAttached();
    const line = hero.getByTestId('hero-spot-line');
    await expect(line).toHaveAccessibleName(/Voir la fiche|Découvrir/);
    await line.click();
    await expect(page.getByTestId('quicklook')).toBeVisible();
    await page.getByTestId('dialog-close').click();
    await expect(page.getByTestId('quicklook')).toHaveCount(0);
  } else {
    await expect(hero.getByTestId('hero-spot')).toBeVisible();
    // Activité en direct : débit, éléments en file et lectures en cours.
    for (const stat of ['speed', 'queue', 'streams'])
      await expect(hero.locator(`[data-stat="${stat}"]`)).toBeVisible();
  }
  await expect(page.getByTestId('home-grid').locator('[data-widget="hero"]')).toHaveCount(0);
  await expect(page.getByTestId('card-health')).toContainText('Films');
  await expect(page.getByTestId('card-upcoming')).toContainText('Orbite Basse III');
  // Demandes, une rangée (S sur mobile) par défaut : nombre à valider, en accent.
  await expect(page.getByTestId('card-requests').getByTestId('requests-total')).toHaveText(
    /^[1-9]\d*$/,
  );
  await expect(page.getByTestId('card-trending')).toContainText('Nébuleuse');
  await page.getByTestId('card-recent').locator('.v-card').first().click();
  await expect(page.getByTestId('quicklook')).toBeVisible();
  // Fiche de Découvrir : « Voir dans » mène à l'instance exacte.
  await expect(page.getByTestId('quicklook').getByTestId('detail-library')).toHaveAttribute(
    'href',
    /\/medias\/[^/]+\/(films|series)\/\d+$/,
  );
});

test('calendrier : grille à points, liste du jour, filtres, flux iCal', async ({
  page,
  request,
  isMobile,
}) => {
  // Cartographes (hier) est dans la file : « En cours ».
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/calendrier?date=${yesterday}`);
  const month = page.getByTestId('calendar-month');
  // La grille ne montre aucun titre : des points, le détail dans la liste du jour.
  await expect(month.getByTestId('calendar-cell').locator('.cal-dot').first()).toBeVisible();
  await expect(month).not.toContainText('Cartographes');
  // Cases dans leur colonne : voisines sans chevauchement, numéro entier (#270).
  const cells = month.getByTestId('calendar-cell');
  const [first, second] = [await cells.nth(0).boundingBox(), await cells.nth(1).boundingBox()];
  expect(first && second && first.x + first.width <= second.x).toBe(true);
  const [cell, number] = [
    await cells.nth(10).boundingBox(),
    await cells.nth(10).locator('.cal-cell__number').boundingBox(),
  ];
  expect(cell && number && number.x >= cell.x).toBe(true);
  const day = page.getByTestId('calendar-day');
  const queued = day.getByTestId('calendar-event').filter({ hasText: 'Cartographes' });
  await expect(queued.getByTestId('calendar-event-status')).toHaveText('En cours');
  // Un autre jour, puis retour : la liste suit la case choisie.
  await month.locator(`[data-day="${yesterday.slice(0, 7)}-01"]`).click();
  if (yesterday.slice(8) !== '01') await expect(queued).toBeHidden();
  await month.locator(`[data-day="${yesterday}"]`).click();
  await expect(month.locator(`[data-day="${yesterday}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(queued).toBeVisible();
  // Filtres : menu sur grand écran, feuille du bas sur mobile.
  await page.getByTestId('calendar-filters-open').click();
  const panel = page.getByTestId('calendar-filters');
  await panel.getByTestId('calendar-status-downloaded').locator('input').check();
  await expect(queued).toBeHidden();
  await panel.getByTestId('calendar-filters-reset').click();
  await expect(queued).toBeVisible();
  if (isMobile) {
    await panel.getByTestId('calendar-kind-episode').click();
    await expect(queued).toBeHidden();
    await panel.getByTestId('calendar-kind-all').click();
    await page.keyboard.press('Escape');
  } else {
    await page.keyboard.press('Escape');
    await page.getByTestId('calendar-kind-episode').click();
    await expect(queued).toBeHidden();
    await page.getByTestId('calendar-kind-all').click();
  }
  await expect(queued).toBeVisible();
  const ics = await request.get('/calendrier.ics');
  expect(ics.status()).toBe(200);
  expect(ics.headers()['content-type']).toContain('text/calendar');
  const body = await ics.text();
  expect(body).toContain('BEGIN:VCALENDAR');
  expect(body).toContain('UID:radarr-tmdb-9003-digital@hubarr.local');
});

test('calendrier : nouvelle saison dans la grille, groupe d’épisodes, badge d’état', async ({
  page,
}) => {
  // Faux Sonarr : première de saison des Veilleurs aujourd'hui (à venir),
  // Brume téléchargé le même jour, trois épisodes de Relais 19 demain.
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/calendrier?date=${today}`);
  const month = page.getByTestId('calendar-month');
  // « Nouv. saison » visible sur toutes les tailles, sans chevaucher le numéro
  // ni les points (#319).
  const cell = month.locator(`[data-day="${today}"]`);
  const premiere = cell.getByTestId('calendar-cell-premiere');
  await expect(premiere).toBeVisible();
  await expect(cell).toHaveAttribute('aria-label', /première d'une saison/);
  const [label, number, dots] = await Promise.all([
    premiere.boundingBox(),
    cell.locator('.cal-cell__number').boundingBox(),
    cell.locator('.cal-cell__dots').boundingBox(),
  ]);
  expect(label && number && label.y + label.height <= number.y + 1).toBe(true);
  expect(number && dots && number.y + number.height <= dots.y + 1).toBe(true);
  await expect(month.getByTestId('calendar-legend-premiere')).toBeVisible();
  // Liste du jour : badge d'état avec son fond, au ton de l'état.
  const day = page.getByTestId('calendar-day');
  const watchers = day.getByTestId('calendar-event').filter({ hasText: 'Les Veilleurs' });
  await expect(watchers.getByTestId('calendar-event-premiere')).toBeVisible();
  await expect(watchers.getByTestId('calendar-event-status')).toHaveAttribute('data-tone', 'info');
  const mist = day.getByTestId('calendar-event').filter({ hasText: 'Brume' });
  await expect(mist.getByTestId('calendar-event-status')).toHaveAttribute('data-tone', 'success');
  // Une série ouvre la même fiche que Découvrir, « Voir dans » vers son instance.
  await watchers.click();
  const sheet = page.getByTestId('quicklook');
  await expect(page.getByTestId('tmdb-detail')).toBeVisible();
  await expect(sheet.getByTestId('detail-library')).toHaveAttribute(
    'href',
    /\/medias\/[^/]+\/series\/\d+$/,
  );
  await sheet.getByTestId('dialog-close').click();
  await expect(sheet).toHaveCount(0);
  // Demain : une carte pour les trois épisodes, dépliable.
  await month.locator(`[data-day="${tomorrow}"]`).click();
  const group = day.getByTestId('calendar-event-group');
  await expect(group.getByTestId('calendar-event-count')).toHaveText('3');
  await group.click();
  await expect(day.getByTestId('calendar-event')).toHaveCount(3);
});

test('calendrier : sortie suivie par deux instances affichée une fois, avec ses instances', async ({
  page,
  isMobile,
}) => {
  // Seconde instance Radarr (« Films 4K ») sur le même faux Radarr : chaque
  // film y est donc suivi deux fois. Retirée en fin de test.
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const headers = { 'x-csrf-token': token };
  const added = await page.request.post('/api/admin/instances/radarr/add', {
    headers,
    data: { name: 'Films 4K', url: `${MOCKS_URL}/radarr`, apiKey: RADARR_KEY },
  });
  expect(added.ok()).toBe(true);
  const { instances } = (await added.json()) as {
    instances: { id: number; slug: string; name: string }[];
  };
  const second = instances.find((row) => row.name === 'Films 4K');
  if (second === undefined) throw new Error('instance « Films 4K » absente');
  try {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    await page.goto(`/calendrier?date=${yesterday}`);
    const day = page.getByTestId('calendar-day');
    const queued = day.getByTestId('calendar-event').filter({ hasText: 'Cartographes' });
    await expect(queued).toHaveCount(1);
    await expect(queued.getByTestId('calendar-event-status')).toHaveText('En cours');
    const pills = queued.getByTestId('calendar-event-instances');
    if (!isMobile) {
      await expect(pills.getByTestId('calendar-event-instance')).toHaveText(['Films', 'Films 4K']);
    } else {
      await expect(pills.getByTestId('service-dot')).toHaveCount(2);
    }
    // Filtre sur la seule instance 4K : la sortie reste, avec cette instance.
    await page.getByTestId('calendar-filters-open').click();
    const panel = page.getByTestId('calendar-filters');
    await panel.getByTestId(`calendar-instance-${second.slug}`).locator('input').check();
    await page.keyboard.press('Escape');
    await expect(queued).toHaveCount(1);
    // Une seule instance : son nom sur ordinateur, pas de repères sur mobile.
    await expect(queued.getByTestId('service-dot')).toHaveCount(isMobile ? 0 : 1);
  } finally {
    await page.request.post(`/api/admin/instances/${second.id}/delete`, { headers });
  }
});

test('découverte : fiche par l’URL, watchlist, puis page Watchlist', async ({ page }) => {
  await page.goto('/decouverte?onglet=tendances');
  await expect(
    page.getByTestId('media-card-movie-9001').first().getByTestId('lib-status'),
  ).toBeVisible();
  await page.getByTestId('media-card-movie-9801').first().click();
  await expect(page).toHaveURL(/detail=movie\/9801/);
  const detail = page.getByTestId('tmdb-detail');
  await expect(detail).toContainText('Jeanne Réalisatrice');
  await detail.getByTestId('detail-watchlist').click();
  await expect(detail.getByTestId('detail-watchlist')).toContainText('watchlist', {
    ignoreCase: true,
  });
  await page.goto('/decouverte/watchlist');
  await expect(page.getByTestId('watchlist-item-9801')).toBeVisible();
  await page.getByTestId('watchlist-item-9801').getByTestId('watchlist-remove').click();
  await page
    .getByRole('button', { name: /confirmer|supprimer/i })
    .last()
    .click();
  await expect(page.getByTestId('watchlist-item-9801')).toHaveCount(0);
});

test('découverte : sous-onglets, suggestions d’après Tracearr, par dossier racine, par année', async ({
  page,
  isMobile,
}) => {
  // alice a vu « Orbite Basse » (TMDB 9001) et des épisodes des « Veilleurs ».
  await setTracearrLink(page, 'alice');
  await page.goto('/profil');
  const card = page.getByTestId('profile-tracearr');
  await expect(card.getByTestId('profile-tracearr-sync')).toContainText('3 lectures');
  try {
    // « Pour vous » par défaut, sans les requêtes des autres onglets.
    const requests: string[] = [];
    page.on('request', (r) => requests.push(new URL(r.url()).pathname));
    await page.goto('/decouverte');
    await expect(page.getByTestId('discover-tab-pour-vous')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const watched = page.getByTestId('discover-watched');
    await expect(watched).toContainText('Nébuleuse');
    await expect(watched.getByTestId('media-card-movie-9001')).toHaveCount(0);

    // Dossier racine « /movies » du faux Radarr : sans les films possédés.
    const folder = page.getByTestId('discover-folder').filter({ hasText: 'Pour « movies »' });
    await expect(folder).toHaveCount(1);
    await expect(folder).toContainText('Nébuleuse');
    await expect(folder.getByTestId('media-card-movie-9001')).toHaveCount(0);

    expect(requests.some((path) => path.endsWith('/api/decouverte'))).toBe(false);
    expect(requests.some((path) => path.includes('/api/decouverte/annee/'))).toBe(false);

    await page.getByTestId('discover-tab-par-annee').click();
    await expect(page).toHaveURL(/onglet=par-annee/);
    await expect(watched).toHaveCount(0);
    const byYear = page.getByTestId('discover-by-year');
    await expect(byYear).toContainText(`Populaires en ${new Date().getFullYear()}`);
    await expect(
      byYear.getByTestId('media-card-movie-9001').getByTestId('lib-status'),
    ).toBeVisible();

    // « Masquer ce que j'ai » : même vue, sans les titres possédés (mobile : feuille des filtres).
    if (isMobile) await page.getByTestId('discover-filters-open').click();
    await page.getByTestId('discover-hide-owned').getByRole('checkbox').check();
    await expect(byYear.getByTestId('media-card-movie-9001')).toHaveCount(0);
    await expect(byYear).toBeVisible();
    await expect(page.getByTestId('discover-tabs')).toBeVisible();
    await expect(page.getByTestId('search-results')).toHaveCount(0);
    await page.getByTestId('discover-hide-owned').getByRole('checkbox').uncheck();
    await expect(byYear.getByTestId('media-card-movie-9001')).toBeVisible();
    if (isMobile) await page.keyboard.press('Escape');

    await byYear.getByTestId('by-year-tv').click();
    await expect(byYear).toContainText('Les Veilleurs');

    // Rangée sans barre de défilement : flèches aux bords, la précédente au-delà du début.
    await expect(byYear.locator('.scroll-row__track')).toHaveCSS('scrollbar-width', 'none');
    await expect(byYear.getByTestId('scroll-prev')).toBeHidden();

    // Onglet mémorisé dans l'URL : il survit au rechargement.
    await page.getByTestId('discover-tab-mieux-notes').click();
    await expect(page).toHaveURL(/onglet=mieux-notes/);
    await page.reload();
    await expect(page.getByTestId('discover-tab-mieux-notes')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText('Films les mieux notés')).toBeVisible();
  } finally {
    await setTracearrLink(page, null);
    await page.goto('/profil');
    await expect(page.getByTestId('profile-tracearr-sync')).toHaveCount(0);
  }
});

/**
 * Lien Emby du compte admin, posé par l'API : la fenêtre du compte lirait aussi
 * les utilisateurs Seerr, gardés une minute, et fausserait les tests Seerr suivants.
 */
async function linkEmby(page: Page, embyUserId: string | null): Promise<void> {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as {
    token: string;
  };
  const { users } = (await (await page.request.get('/api/admin/users')).json()) as {
    users: { id: number; email: string }[];
  };
  const admin = users.find((user) => user.email === ADMIN.email);
  expect(admin).toBeDefined();
  const saved = await page.request.post(`/api/admin/users/${String(admin?.id)}/save`, {
    headers: { 'x-csrf-token': token },
    data: { embyUserId },
  });
  expect(saved.ok()).toBe(true);
}

test('cette semaine : « Mes séries » d’après Emby, choix gardé par le compte', async ({
  page,
  isMobile,
}) => {
  await page.goto('/tableau-de-bord');
  const card = page.getByTestId('card-upcoming');
  const scope = card.getByTestId('upcoming-scope');
  // Sélecteur segmenté sur PC ; sur mobile, bouton à menu (en-tête sur une ligne).
  const choose = async (value: 'all' | 'mine') => {
    if (isMobile) {
      await scope.click();
      await page.getByTestId(`upcoming-scope-${value}`).click();
    } else await card.getByTestId(`upcoming-scope-${value}`).click();
  };
  const expectChosen = async (value: 'all' | 'mine') => {
    if (isMobile) await expect(scope).toHaveText(value === 'mine' ? 'Mes séries' : 'Tout');
    else
      await expect(card.getByTestId(`upcoming-scope-${value}`)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
  };
  // Sans source de lecture reliée : pas de choix.
  await expect(card).toContainText('Orbite Basse III');
  await expect(scope).toHaveCount(0);
  // alice a vu « Les Veilleurs » (TVDB 70001) sur le faux Emby.
  await linkEmby(page, EMBY_ALICE);
  try {
    await page.reload();
    await choose('mine');
    await expectChosen('mine');
    await expect(card).toContainText('Les Veilleurs');
    await expect(card).not.toContainText('Orbite Basse III');
    await expect(card).not.toContainText('Relais 19');
    // Préférence du compte : retrouvée au rechargement.
    await page.reload();
    await expectChosen('mine');
    await expect(card).not.toContainText('Orbite Basse III');
    await choose('all');
    await expect(card).toContainText('Orbite Basse III');
  } finally {
    const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as {
      token: string;
    };
    const prefs = (await (await page.request.get('/api/bootstrap')).json()) as {
      userPreferences: Record<string, unknown>;
    };
    await page.request.post('/api/profil/preferences', {
      headers: { 'x-csrf-token': token },
      data: { ...prefs.userPreferences, upcomingScope: 'all' },
    });
    await linkEmby(page, null);
  }
});

test('recommandé pour vous : d’après Emby, en tête de « Pour vous » et en widget d’accueil', async ({
  page,
  isMobile,
}) => {
  const link = (embyUserId: string | null) => linkEmby(page, embyUserId);
  // alice a vu Orbite Basse (TMDB 9001) sur le faux Emby : ses recommandations
  // TMDB (Le Grand Détour, Nébuleuse) sont proposées, sans Orbite Basse.
  await link(EMBY_ALICE);
  try {
    await page.goto('/decouverte?onglet=pour-vous');
    const row = page.getByTestId('discover-watched');
    await expect(row).toContainText('Recommandé pour vous');
    await expect(row.getByTestId('media-card-movie-9801')).toBeVisible();
    await expect(row.getByTestId('media-card-movie-9001')).toHaveCount(0);
    const open = row.getByTestId('media-card-movie-9801').getByTestId('media-card-open');
    await expect(open).toHaveAttribute(
      'aria-description',
      /Parce que vous avez regardé .*Orbite Basse/,
    );
    if (!isMobile) {
      await open.hover();
      await expect(
        page.getByRole('tooltip', { name: /Parce que vous avez regardé/ }),
      ).toContainText('Orbite Basse');
    }

    // « Tout voir » : page dédiée, filtres (feuille du bas sur mobile) et tri.
    await row.getByRole('link', { name: /Tout voir/ }).click();
    await expect(page).toHaveURL(/\/decouverte\/recommandations$/);
    const view = page.getByTestId('recommendations-view');
    await expect(
      view.getByTestId('recommendations-grid').getByTestId('media-card-movie-9801'),
    ).toBeVisible();
    const count = view.getByTestId('recommendations-count');
    await expect(count).not.toHaveText('Aucun titre');
    if (isMobile) await view.getByTestId('recommendations-filters-open').click();
    const filters = isMobile ? page.locator('.v-bottom-sheet') : view;
    await filters.getByRole('button', { name: 'Séries', exact: true }).click();
    if (isMobile) await page.getByRole('button', { name: 'Appliquer' }).click();
    // alice n'a vu aucune série reconnue par TMDB : rien à proposer en séries.
    await expect(count).toHaveText('Aucun titre');
    await expect(view.getByTestId('recommendations-no-results')).toBeVisible();
    await view.getByRole('button', { name: 'Réinitialiser' }).click();
    await expect(view.getByTestId('media-card-movie-9801')).toBeVisible();

    // Année : décennies présentes suivies de leurs années (« Nébuleuse » : 2025).
    if (isMobile) await view.getByTestId('recommendations-filters-open').click();
    await filters.getByTestId('recommendations-year').click();
    await expect(page.getByRole('option', { name: '– 2025' })).toBeVisible();
    await page.getByRole('option', { name: 'Années 2020' }).click();
    if (isMobile) await page.getByRole('button', { name: 'Appliquer' }).click();
    await expect(view.getByTestId('media-card-movie-9801')).toBeVisible();
    await view.getByRole('button', { name: 'Réinitialiser' }).click();

    // Widget d'accueil « Recommandé pour vous », ajouté depuis le catalogue.
    await page.goto('/tableau-de-bord');
    await expect(page.getByTestId('home-grid').locator('[data-widget="attention"]')).toBeVisible();
    await page.getByTestId('layout-edit').click();
    await page.getByTestId('layout-add').click();
    const catalog = page.getByTestId('layout-catalog');
    await catalog
      .getByTestId('layout-catalog-group-discover')
      .getByTestId('layout-catalog-recommended')
      .click();
    await page.getByTestId('layout-catalog-confirm').click();
    await page.getByTestId('layout-save').click();
    await expect(page.getByTestId('layout-toolbar')).toBeHidden();
    const widget = page.getByTestId('card-recommended');
    await expect(widget).toContainText('Recommandé pour vous');
    await expect(widget.getByTestId('media-card-movie-9801')).toBeVisible();
  } finally {
    const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as {
      token: string;
    };
    await page.request.post('/api/tableau-de-bord/disposition/reinitialiser', {
      headers: { 'x-csrf-token': token },
    });
    await link(null);
  }
});

test('explorateur : filtre par année précise, qui remplace la décennie, et masquer ce que j’ai', async ({
  page,
}) => {
  await page.goto('/decouverte/explorer');
  await page.getByText('Années 1990').click();
  await page.getByTestId('explorer-year').click();
  await page.getByRole('option', { name: '2020', exact: true }).click();
  const request = page.waitForRequest((r) => r.url().includes('/api/decouverte/filter'));
  await page.getByTestId('explorer-search').click();
  const url = new URL((await request).url());
  expect(url.searchParams.get('year_min')).toBe('2020');
  expect(url.searchParams.get('year_max')).toBe('2020');
  await expect(page.getByTestId('media-card-movie-9801')).toBeVisible();

  // « Masquer ce que j'ai » : les films du faux Radarr disparaissent, sans requête.
  await expect(page.getByTestId('media-card-movie-9001')).toBeVisible();
  await page.getByTestId('explorer-hide-owned').getByRole('checkbox').check();
  await expect(page.getByTestId('media-card-movie-9001')).toHaveCount(0);
  await expect(page.getByTestId('media-card-movie-9801')).toBeVisible();
});

test('animés : type de l’explorateur (séries par défaut) et filtre de la recherche', async ({
  page,
  isMobile,
}) => {
  await page.goto('/decouverte/explorer');
  await page.getByTestId('explorer-type-anime').click();
  await expect(page.getByTestId('explorer-anime-type')).toBeVisible();
  let request = page.waitForRequest((r) => r.url().includes('/api/decouverte/filter'));
  await page.getByTestId('explorer-search').click();
  let url = new URL((await request).url());
  expect(url.searchParams.get('type')).toBe('tv');
  expect(url.searchParams.get('anime')).toBe('1');
  await page.getByTestId('explorer-anime-type').getByRole('button', { name: 'Films' }).click();
  request = page.waitForRequest((r) => r.url().includes('/api/decouverte/filter'));
  await page.getByTestId('explorer-search').click();
  url = new URL((await request).url());
  expect(url.searchParams.get('type')).toBe('movie');

  await page.goto('/decouverte');
  request = page.waitForRequest(
    (r) => r.url().includes('/api/decouverte/recherche') && r.url().includes('anime=1'),
  );
  if (isMobile) await page.getByTestId('discover-filters-open').click();
  await page.getByTestId('discover-type-anime').click();
  url = new URL((await request).url());
  expect(url.searchParams.get('type')).toBe('all');
  await expect(page.getByTestId('search-results')).toBeVisible();
});

test('découverte : recherche puis ajout rapide à Radarr', async ({ page }) => {
  await page.goto('/decouverte');
  await page.getByTestId('discover-search').locator('input').fill('grand détour');
  await expect(page.getByTestId('best-match')).toContainText('Le Grand Détour');
  await page.getByTestId('best-match').click();
  await page.getByTestId('tmdb-detail').getByTestId('detail-add').click();
  const dialog = page.getByTestId('quick-add-dialog');
  await expect(dialog).toContainText('Le Grand Détour');
  const added = page.waitForResponse((r) => r.url().endsWith('/api/medias/films/films/add'));
  await page.getByTestId('qa-submit').click();
  await expect(page.getByTestId('qa-submit')).toBeDisabled();
  // Retrait par Hubarr, qui vide sa bibliothèque en cache : la réinitialisation
  // du faux Radarr ne l'atteint pas, et le passage suivant (mobile) verrait
  // le film comme déjà présent, sans bouton « Ajouter ».
  const { movieId } = (await (await added).json()) as { movieId: number };
  // « Voir » dans le toast : fiche du film ajouté.
  await page.getByTestId('toast').getByTestId('toast-action').click();
  await expect(page).toHaveURL(new RegExp(`/medias/films/films/${movieId}$`));
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const removed = await page.request.post(`/api/medias/films/films/${movieId}/delete`, {
    data: {},
    headers: { 'x-csrf-token': token },
  });
  expect(removed.ok()).toBe(true);
});

test('recherche globale : bibliothèque et en ligne', async ({ page, isMobile }) => {
  // Barre latérale sur desktop ; page Plus sur mobile.
  await page.goto(isMobile ? '/plus' : '/profil');
  if (isMobile) {
    await page.getByTestId('global-search-open').click();
    await page.getByRole('dialog').locator('input').fill('orbite');
    await expect(page.getByRole('dialog')).toContainText('Orbite Basse II');
  } else {
    await page.getByTestId('global-search-open').click();
    await page.getByTestId('global-search').locator('input').fill('orbite');
    await expect(page.getByTestId('global-search-results')).toContainText('Orbite Basse II');
    // « Orbite Basse » commence par la requête : carte du meilleur résultat.
    await page.getByTestId('search-best').click();
    await expect(page.getByTestId('quicklook')).toBeVisible();
  }
});

test('recherche globale : fautes tolérées, artistes et livres, filtre de type (lot 37)', async ({
  page,
  isMobile,
}) => {
  await page.goto(isMobile ? '/plus' : '/profil');
  await page.getByTestId('global-search-open').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('[data-test="global-search"] input').fill('phars');
  const results = page.getByTestId('global-search-results');
  // Faute de frappe : l'artiste Lidarr et le livre Chaptarr sont trouvés.
  await expect(results).toContainText('Les Phares');
  await expect(results).toContainText('Le Phare des brumes');
  await page.getByTestId('search-type-livre').click();
  await expect(results).not.toContainText('Les Phares');
  await results.getByText('Le Phare des brumes').click();
  await expect(page).toHaveURL(/\/livres\/13$/);
});

test('découverte : « Tout voir » d’une rangée, onglet Collections', async ({ page }) => {
  await page.goto('/decouverte?onglet=tendances');
  await page.getByTestId('discover-row-popular-movies').getByRole('link').click();
  await expect(page).toHaveURL(/\/decouverte\/section\/popular-movies$/);
  await expect(page.getByTestId('section-grid')).toContainText('Orbite Basse');
  await page.goto('/decouverte/collections');
  const owned = page.getByTestId('collections-owned');
  await expect(owned).toContainText('Orbite Basse — la collection');
  await owned.getByTestId('collection-tile').first().click();
  await expect(page.getByTestId('media-card-movie-9001')).toBeVisible();
});
