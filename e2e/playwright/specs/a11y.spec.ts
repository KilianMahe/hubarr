// SPDX-License-Identifier: AGPL-3.0-or-later
// Accessibilité (P5.5), en desktop et en mobile : lien d'évitement atteint au
// premier Tab et qui place le focus sur le contenu ; sur les écrans clés,
// chaque bouton, lien et champ exposé porte un nom accessible ; langue du document.

import { expect, test, type Page } from '@playwright/test';
import { LIBRARY, MOCKS_URL } from './env';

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
  ['découverte', '/decouverte', 'discover-view'],
  ['recommandé pour vous', '/decouverte/recommandations', 'recommendations-view'],
  ['calendrier', '/calendrier', 'calendar-view'],
  ['qBittorrent', '/qbittorrent', 'torrents-qbittorrent'],
  // Écrans ajoutés ou retouchés en P5c.
  ['historique Radarr', `${LIBRARY}/historique`, 'history-search'],
  ['file d’attente Radarr', '/medias/films/films/file-attente', 'radarr-queue-page'],
  ['prochains épisodes', '/medias/series/series/prochains', 'sonarr-upcoming-page'],
  ['file d’attente Sonarr', '/medias/series/series/file-attente', 'sonarr-queue-page'],
  ['Tracearr', '/tracearr', 'tracearr-page'],
  ['paramètres', '/admin/settings', 'tab-services'],
  ['journal d’activité', '/admin/settings/system/audit', 'audit-list'],
  ['utilisateurs et authentification unique', '/admin/settings/users', 'users-oidc'],
  // Écrans ajoutés ou retouchés en P5d.
  ['utilisateurs Tracearr', '/tracearr/utilisateurs', 'tracearr-users'],
  ['statistiques Tracearr', '/tracearr/statistiques', 'tracearr-quality'],
  ['comparaison Tracearr', '/tracearr/comparaison', 'tracearr-compare-row'],
  // Lot 8.1 : résumé du visionnage.
  ['résumé Tautulli', '/tautulli', 'watch-summary-movies'],
  ['paramètres d’un service', '/medias/films/radarr/tags', 'service-settings-nav'],
  ['Transmission', '/transmission', 'torrents-transmission'],
  ['SABnzbd', '/usenet/sabnzbd', 'usenet-row'],
  // Lot 4.
  ['journaux', '/admin/logs', 'logs-list'],
  // Lot 3 des évolutions 1.5.
  ['monitoring', '/monitoring', 'monitoring-stats'],
  // Lot 5.
  ['TrueNAS', '/truenas', 'truenas-widgets'],
  // Lot 6.
  ['Plex', '/plex/en-cours', 'plex-libraries'],
  // Lot 8.2.
  ['suivi de lecture Plex', '/plex/utilisateurs', 'progress-user-card'],
  ['suivi d’un utilisateur Plex', '/plex/utilisateurs/101', 'progress-user-stats'],
  // Lot 26.2.
  ['résumé Plex', '/plex', 'watch-summary-movies'],
  // Lot 26.3 : suivi du compte connecté.
  ['Mon Plex', '/plex/moi', 'plex-mine'],
  ['statistiques Plex', '/plex/statistiques', 'plex-stats-weekdays'],
  ['historique Plex', '/plex/historique', 'plex-history-row'],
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
  ['sorties Chaptarr', '/livres/sorties', 'books-release'],
  ['file d’attente Chaptarr', '/livres/file-attente', 'books-queue-item'],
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
  await page.goto('/tracearr/utilisateurs');
  await page.getByTestId('tracearr-user-card').first().click();
  await expect(page.getByTestId('tracearr-user-stats')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await unnamedControls(page)).toEqual([]);
});

test('noms accessibles : gestion d’un import bloqué (tableau de bord)', async ({
  page,
  request,
}) => {
  await request.post(`${MOCKS_URL}/sonarr/__reset`);
  await page.goto('/tableau-de-bord');
  const blocked = page.locator('[data-test="dashboard-queue-row"][data-manageable="true"]');
  await expect(blocked).toHaveCount(1, { timeout: 15_000 });
  await blocked.getByTestId('queue-row-manage').click();
  await expect(page.getByTestId('manual-file')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await unnamedControls(page)).toEqual([]);
});
