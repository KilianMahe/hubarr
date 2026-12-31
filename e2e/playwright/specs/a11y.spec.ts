// SPDX-License-Identifier: AGPL-3.0-or-later
// Accessibilité (P5.5), en desktop et en mobile : lien d'évitement atteint au
// premier Tab et qui place le focus sur le contenu ; sur les écrans clés,
// chaque bouton, lien et champ exposé porte un nom accessible ; langue du document.

import { expect, test, type Page } from '@playwright/test';
import {
  AUDIOBOOKSHELF_READ_KEY,
  BOOKORBIT_PERSONAL_KEY,
  BOOKORBIT_READ_KEY,
  BOOKORBIT_REQUESTS_WRITE_KEY,
  LIBRARY,
  MOCKS_URL,
} from './env';
import { largeOnMobile, resetHome } from './home';

/**
 * Éléments interactifs visibles sans nom accessible (texte, aria-label, title,
 * libellé). Script exécuté dans la page (le projet Playwright n'a pas les
 * types du DOM).
 */
const UNNAMED_CONTROLS = `(() => {
  const visible = (el) => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  };
  const nameOf = (el) => {
    const labelledBy = el.getAttribute('aria-labelledby');
    // Référence introuvable ou vide : ignorée (calcul du nom accessible).
    const fromIds = labelledBy
      ? labelledBy.split(/\\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim()
      : '';
    if (fromIds !== '') return fromIds;
    const aria = el.getAttribute('aria-label') ?? el.getAttribute('title') ?? '';
    if (aria.trim() !== '') return aria;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      const label = el.id ? document.querySelector('label[for="' + el.id + '"]')?.textContent : null;
      return (label ?? el.placeholder ?? '').trim();
    }
    const img = el.querySelector('img[alt]');
    return ((el.textContent ?? '') + (img?.getAttribute('alt') ?? '')).trim();
  };
  const controls = document.querySelectorAll(
    'button, a[href], input:not([type="hidden"]), textarea, [role="button"], [role="tab"]',
  );
  // Hors de l'arbre d'accessibilité (\`aria-hidden\`) : rien à nommer (icône de menu de Vuetify).
  const hidden = (el) => el.closest('[aria-hidden="true"]') !== null;
  return [...controls]
    .filter((el) => visible(el) && !hidden(el) && nameOf(el) === '')
    .map((el) => el.outerHTML.slice(0, 120));
})()`;

async function unnamedControls(page: Page): Promise<string[]> {
  return page.evaluate<string[]>(UNNAMED_CONTROLS);
}

test('lien d’évitement : premier arrêt du clavier, focus sur le contenu', async ({ page }) => {
  await page.goto('/tableau-de-bord');
  await expect(page.getByTestId('dashboard-view')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.keyboard.press('Tab');
  const skip = page.getByTestId('skip-link');
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText('Aller au contenu');
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

for (const [name, path, ready] of [
  ['tableau de bord', '/tableau-de-bord', 'dashboard-view'],
  ['films', LIBRARY, 'movies-content'],
  // Bibliothèques et fiches Cinéma (lot 7).
  ['fiche d’un film', `${LIBRARY}/5`, 'movie-title'],
  ['séries', '/medias/series/series', 'series-content'],
  ['fiche d’une série', '/medias/series/series/1', 'series-title'],
  ['découverte', '/decouverte', 'discover-view'],
  ['recommandé pour vous', '/decouverte/recommandations', 'recommendations-view'],
  ['calendrier', '/calendrier', 'calendar-view'],
  ['qBittorrent', '/qbittorrent', 'torrents-qbittorrent'],
  // Indexeurs Cinéma (lot 11).
  ['indexeurs', '/prowlarr', 'prowlarr-indexer-row'],
  // Écrans ajoutés ou retouchés en P5c.
  ['historique Radarr', `${LIBRARY}/historique`, 'history-search'],
  ['file d’attente Radarr', '/medias/films/films/file-attente', 'radarr-queue-page'],
  ['prochains épisodes', '/medias/series/series/prochains', 'sonarr-upcoming-page'],
  ['file d’attente Sonarr', '/medias/series/series/file-attente', 'sonarr-queue-page'],
  ['Activité', '/activite', 'activity-recent'],
  ['paramètres', '/admin/settings', 'tab-services'],
  ['journal d’activité', '/admin/settings/system/audit', 'audit-list'],
  ['utilisateurs et authentification unique', '/admin/settings/users', 'users-oidc'],
  // Écrans ajoutés ou retouchés en P5d.
  ['utilisateurs Activité', '/activite/utilisateurs', 'tracearr-users'],
  ['statistiques Activité', '/activite/statistiques', 'activity-stats-quality'],
  ['comparaison Activité', '/activite/comparaison', 'tracearr-compare-row'],
  // Lot 8.1 : statistiques détaillées de Tautulli.
  ['Tautulli', '/activite/tautulli', 'tautulli-stats'],
  ['paramètres d’un service', '/medias/films/radarr/tags', 'service-settings-nav'],
  ['Transmission', '/transmission', 'torrents-transmission'],
  ['SABnzbd', '/usenet/sabnzbd', 'usenet-row'],
  // Lot 4.
  ['journaux', '/admin/logs', 'logs-list'],
  // Lot 3 des évolutions 1.5.
  ['monitoring', '/monitoring', 'monitoring-stats'],
  // Lot 5.
  ['TrueNAS', '/truenas', 'truenas-widgets'],
  // Ticket #397.
  ['Hôte', '/hote', 'host-widgets'],
  // Ticket #398.
  ['Glances', '/glances', 'glances-widgets'],
  ['Glances, processus', '/glances?onglet=processes', 'glances-processes-summary'],
  ['Glances, alertes', '/glances?onglet=alerts', 'glances-alerts-events'],
  // Vikunja #308.
  ['Carte graphique', '/gpu', 'gpu-usage'],
  // Ticket #459.
  ['Audible', '/audible', 'audible-follows'],
  ['Audible, sorties', '/audible?onglet=releases', 'audible-releases'],
  // Ticket #482.
  ['Audible, à venir', '/audible?onglet=upcoming', 'audible-releases'],
  // Refonte Cinéma, lot 14B.
  ['résumé de la semaine', '/resume-semaine', 'weekly-digest-totals'],
  // Refonte Cinéma, lot 14C.
  ['historique Prowlarr', '/prowlarr/historique', 'history-row'],
  ['applications Prowlarr', '/prowlarr/applications', 'app-profile-row'],
  ['liste de blocage Sonarr', '/medias/series/series/blocklist', 'blocklist-row'],
  // Refonte Cinéma, lot 14C-2.
  ['système Radarr', '/medias/films/radarr/systeme', 'system-status'],
  ['onglet Serveur Radarr', '/medias/films/radarr/serveur', 'server-panel'],
  ['exclusions Radarr', '/medias/films/radarr/exclusions', 'exclusion-row'],
  ['journaux Radarr', '/medias/films/radarr/logs', 'log-row'],
  // Lot 6.
  ['lectures en cours', '/activite/en-cours', 'plex-libraries'],
  // Lot 8.2.
  ['suivi d’un utilisateur Plex', '/activite/utilisateurs/plex/101', 'progress-user-stats'],
  // Lot 26.3 : suivi du compte connecté.
  ['Mon Plex', '/activite/mon-plex', 'plex-mine'],
  // Lot 9 de la refonte Cinéma : historique fusionné.
  ['historique Activité', '/activite/historique', 'play-row'],
  // Lot 15.
  ['nettoyage', '/nettoyage', 'cleanup-view'],
  ['réglages du nettoyage', '/admin/settings/automation/cleanup', 'cleanup-exclusions'],
  // Lot 16.
  ['fichiers orphelins', '/fichiers-orphelins', 'orphans-view'],
  ['réglages des fichiers orphelins', '/admin/settings/automation/orphans', 'orphans-exclusions'],
  // Lot 17.
  ['langues automatiques', '/admin/settings/automation/plex-languages', 'plex-languages-history'],
  // Lot 34.
  ['alertes de lecture', '/admin/settings/automation/playback-alerts', 'playback-snapshot'],
  // Lot 22.
  ['à propos', '/a-propos', 'about-dependencies'],
  // Lot 35 : page Musique (Lidarr).
  ['musique', '/medias/musique/musique', 'music-grid'],
  ['fiche d’un artiste', '/medias/musique/musique/1', 'album-row'],
  ['fiche d’un album', '/medias/musique/musique/albums/12', 'track-row'],
  ['sorties Lidarr', '/medias/musique/musique/sorties', 'music-release'],
  ['file d’attente Lidarr', '/medias/musique/musique/file-attente', 'lidarr-queue-page'],
  // Lot 35b : administration Lidarr.
  ['profils de métadonnées', '/medias/musique/lidarr/profils-metadonnees', 'metadata-profile-row'],
  ['dossiers racine Lidarr', '/medias/musique/lidarr/dossiers-racine', 'root-folder-row'],
  // Lot 36b : administration Chaptarr.
  ['qualité Chaptarr', '/livres/qualite', 'quality-profile-row'],
  ['profils de métadonnées Chaptarr', '/livres/profils-metadonnees', 'metadata-profile-row'],
  ['dossiers racine Chaptarr', '/livres/dossiers-racine', 'root-folder-row'],
  // Lot 36 : page Livres (Chaptarr).
  ['livres', '/livres', 'books-grid'],
  ['fiche d’un livre', '/livres/12', 'book-file'],
  ['fiche d’un auteur', '/livres/auteurs/1', 'author-book-row'],
  ['auteurs', '/livres/auteurs', 'author-card'],
  // #500 : onglet Séries et fiche série.
  ['séries de livres', '/livres/series', 'series-card'],
  ['fiche d’une série de livres', '/livres/series/1', 'series-book-row'],
  ['sorties Chaptarr', '/livres/sorties', 'books-release'],
  ['file d’attente Chaptarr', '/livres/file-attente', 'books-queue-item'],
  // #508 : onglet Lecture (BookOrbit), fiches livre, série et auteur.
  ['livres BookOrbit', '/livres/bookorbit', 'bookorbit-book-card'],
  ['lecture BookOrbit', '/livres/bookorbit/lecture', 'reading-shelf-item'],
  ['auteurs BookOrbit', '/livres/bookorbit/auteurs', 'bookorbit-author-card'],
  ['séries BookOrbit', '/livres/bookorbit/series', 'bookorbit-series-card'],
  ['fiche d’un livre BookOrbit', '/livres/bookorbit/7', 'bookorbit-book-reading'],
  ['série BookOrbit', '/livres/bookorbit/series/1', 'bookorbit-book-row'],
  ['auteur BookOrbit', '/livres/bookorbit/auteurs/1', 'bookorbit-book-row'],
  ['livres Audiobookshelf', '/livres/audiobookshelf', 'audiobookshelf-book-card'],
  ['écoute Audiobookshelf', '/livres/audiobookshelf/ecoute', 'listening-shelf-item'],
  ['auteurs Audiobookshelf', '/livres/audiobookshelf/auteurs', 'audiobookshelf-author-card'],
  [
    'fiche d’un livre Audiobookshelf',
    '/livres/audiobookshelf/d6a4f5e7-9e0b-4fb0-8b3c-4d5e6f708192',
    'audiobookshelf-chapter',
  ],
  [
    'série Audiobookshelf',
    '/livres/audiobookshelf/series/cafe0001-5e71-4e5a-9d2b-000000000001',
    'audiobookshelf-book-row',
  ],
  // Refonte Cinéma, lot 14C-3 : historique de Bazarr (sans préchauffage de l'index).
  ['historique Bazarr', '/bazarr/history', 'bazarr-history-movies'],
  // Lot 14C-4 de la refonte Cinéma : Seerr hors demandes et Découverte.
  ['utilisateurs Seerr', '/jellyseerr/utilisateurs', 'seerr-user-row'],
  ['services Seerr', '/jellyseerr/parametres/services', 'seerr-server'],
  ['tâches et cache Seerr', '/jellyseerr/parametres/taches-cache', 'seerr-job'],
  ['collections de Découvrir', '/decouverte/collections', 'collection-tile'],
  ['watchlist', '/decouverte/watchlist', 'watchlist-view'],
  // #610 : saison d'animés (faux AniList, candidats du faux Sonarr de 2027).
  ['saison d’animés', '/decouverte/animes?season=WINTER&year=2027', 'anime-season-group-new'],
  // Lot 14D de la refonte Cinéma : profil (cartes de réglages).
  ['profil', '/profil', 'profile-preferences'],
  // Refonte Cinéma, lot 4 : page Plus du mobile (dock compris sur mobile).
  ['plus', '/plus', 'more-view'],
] as const) {
  test(`noms accessibles : ${name}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByTestId(ready).first()).toBeVisible();
    // Laisse les cartes chargées à part s'afficher.
    await page.waitForLoadState('networkidle');
    expect(await unnamedControls(page)).toEqual([]);
  });
}

test('noms accessibles : fiche d’un utilisateur Tracearr', async ({ page }) => {
  // Adresse à jeton (D148) : on passe par la liste des utilisateurs.
  await page.goto('/activite/utilisateurs');
  await page.getByTestId('tracearr-user-card').first().click();
  await expect(page.getByTestId('tracearr-user-stats')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await unnamedControls(page)).toEqual([]);
});

// #509 : page Demandes › BookOrbit avec une clé qui peut décider
// (sélecteur de bibliothèque, boutons Refuser et Approuver).
test('noms accessibles : demandes BookOrbit', async ({ page }) => {
  const useKey = async (apiKey: string) => {
    const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as {
      token: string;
    };
    const response = await page.request.post('/api/admin/settings', {
      data: { services: { bookorbit: { url: `${MOCKS_URL}/bookorbit`, apiKey } } },
      headers: { 'x-csrf-token': token },
    });
    expect(response.ok()).toBe(true);
  };
  await useKey(BOOKORBIT_REQUESTS_WRITE_KEY);
  try {
    await page.goto('/demandes/bookorbit');
    await expect(page.getByTestId('bookorbit-request-approve').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await unnamedControls(page)).toEqual([]);
  } finally {
    await useKey(BOOKORBIT_READ_KEY);
  }
});

// #527, #579 : « Mon BookOrbit » d'Activité (statistiques et livres), avec la clé personnelle du compte.
test('noms accessibles : Mon BookOrbit et Découvrir', async ({ page }) => {
  const csrf = async () =>
    ((await (await page.request.get('/api/auth/csrf')).json()) as { token: string }).token;
  const saved = await page.request.post('/api/profil/bookorbit', {
    data: { apiKey: BOOKORBIT_PERSONAL_KEY },
    headers: { 'x-csrf-token': await csrf() },
  });
  expect(saved.ok()).toBe(true);
  try {
    await page.goto('/activite/mon-bookorbit');
    await expect(page.getByTestId('reading-heatmap')).toBeVisible();
    await expect(page.getByTestId('reading-stops')).toBeVisible();
    // Livres du compte (#579) : en cours, suite des séries, historique.
    await expect(page.getByTestId('reading-nightstand-book').first()).toBeVisible();
    await expect(page.getByTestId('reading-up-next-book').first()).toBeVisible();
    await expect(page.getByTestId('reading-history-item').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await unnamedControls(page)).toEqual([]);
    // Découvrir (Vikunja #298) : suggestions trouvées, puis détail de l'une d'elles.
    await page.goto('/livres/bookorbit/decouvrir');
    await page.getByTestId('bookorbit-discover-search').click();
    await expect(page.getByTestId('bookorbit-suggestion').first()).toBeVisible();
    expect(await unnamedControls(page)).toEqual([]);
    await page.getByTestId('bookorbit-suggestion').first().getByRole('button').click();
    await expect(page.getByTestId('bookorbit-suggestion-audible')).toBeVisible();
    expect(await unnamedControls(page)).toEqual([]);
  } finally {
    await page.request.post('/api/profil/bookorbit/delete', {
      headers: { 'x-csrf-token': await csrf() },
    });
  }
});

// #619 : « Mon Audiobookshelf » d'Activité, avec la clé personnelle du compte.
test('noms accessibles : Mon Audiobookshelf', async ({ page }) => {
  const csrf = async () =>
    ((await (await page.request.get('/api/auth/csrf')).json()) as { token: string }).token;
  const saved = await page.request.post('/api/profil/audiobookshelf', {
    data: { apiKey: AUDIOBOOKSHELF_READ_KEY },
    headers: { 'x-csrf-token': await csrf() },
  });
  expect(saved.ok()).toBe(true);
  try {
    await page.goto('/activite/mon-audiobookshelf');
    await expect(page.getByTestId('reading-heatmap')).toBeVisible();
    await expect(page.getByTestId('listening-in-progress-book').first()).toBeVisible();
    await expect(page.getByTestId('listening-history-book').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await unnamedControls(page)).toEqual([]);
  } finally {
    await page.request.post('/api/profil/audiobookshelf/delete', {
      headers: { 'x-csrf-token': await csrf() },
    });
  }
});

test('noms accessibles : gestion d’un import bloqué (tableau de bord)', async ({
  page,
  request,
}) => {
  await request.post(`${MOCKS_URL}/sonarr/__reset`);
  // « Files d'attente » en grand : en S sur mobile, ses lignes ne tiennent pas.
  await largeOnMobile(page, ['queue']);
  await page.goto('/tableau-de-bord');
  const blocked = page.locator('[data-test="dashboard-queue-row"][data-manageable="true"]');
  await expect(blocked).toHaveCount(1, { timeout: 15_000 });
  await blocked.getByTestId('queue-row-manage').click();
  await expect(page.getByTestId('manual-file')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await unnamedControls(page)).toEqual([]);
  await resetHome(page);
});

// Refonte Cinéma, lot 12 : centre de notifications ouvert (fenêtre sur
// mobile, panneau sous la cloche sur PC), avec une entrée non lue.
test('noms accessibles : centre de notifications ouvert', async ({ page }) => {
  await page.goto('/plus');
  await page.evaluate(async () => {
    const response = await fetch('api/bootstrap');
    const body = (await response.json()) as { user: { id: number } };
    const entry = {
      id: 'a11y-1',
      key: 'downloads.toast.completed',
      values: { name: 'Film.mkv', size: '1 Go' },
      kind: 'success',
      at: Date.now(),
      read: false,
    };
    localStorage.setItem(`hubarr.notifications.${body.user.id}`, JSON.stringify([entry]));
  });
  await page.reload();
  await page.getByTestId('notification-center').first().click();
  await expect(page.getByTestId('notification-panel').locator('[data-notification]')).toHaveCount(
    1,
  );
  expect(await unnamedControls(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('hubarr.notifications.')) localStorage.removeItem(key);
  });
});
