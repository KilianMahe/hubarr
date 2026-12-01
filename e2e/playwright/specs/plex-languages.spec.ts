// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues automatiques (lot 17), desktop et mobile : section des paramètres,
// activation, portée, utilisateurs du faux serveur Plex (propriétaire et
// partages lus sur le faux plex.tv), exclusion d'un utilisateur ; puis une
// lecture du faux Plex (événement du WebSocket) et le changement qui en suit.
// Le détail du choix des pistes est couvert par les tests Vitest du serveur.

import { expect, test, type Page } from '@playwright/test';
import { MOCKS_URL } from './env';

const URL = '/api/admin/settings/plex-languages';

async function post(page: Page, data: object) {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  const response = await page.request.post(URL, { data, headers: { 'x-csrf-token': token } });
  expect(response.ok()).toBe(true);
}

test.afterEach(async ({ page, request }) => {
  await request.post(`${MOCKS_URL}/plex/__reset`);
  await post(page, { enabled: false, scope: 'next', excludedUsers: [] });
});

test('langues automatiques : activation, portée, exclusion d’un utilisateur', async ({ page }) => {
  await page.goto('/admin/settings/automation/plex-languages');
  await expect(page.getByTestId('plex-languages-history')).toBeVisible();
  await expect(page.getByTestId('plex-languages-listener')).toContainText('Arrêté');
  await expect(page.getByTestId('plex-languages-scope')).toBeHidden();

  await page.getByTestId('plex-languages-enabled').getByRole('checkbox').check();
  await page.getByTestId('plex-languages-scope').click();
  await page.getByRole('option', { name: 'Toute la saison' }).click();

  const users = page.getByTestId('plex-languages-user');
  await expect(users.first()).toContainText('Propriétaire');
  expect(await users.count()).toBeGreaterThan(1);
  await users.nth(1).getByRole('checkbox').uncheck();

  await page.getByTestId('plex-languages-save').click();
  await expect(page.getByTestId('toast-region')).toContainText('Langues automatiques enregistrées');
  await expect(page.getByTestId('plex-languages-listener')).not.toContainText('Arrêté');

  const saved = (await (await page.request.get(URL)).json()) as {
    settings: { enabled: boolean; scope: string; excludedUsers: string[] };
  };
  expect(saved.settings).toMatchObject({ enabled: true, scope: 'season' });
  expect(saved.settings.excludedUsers).toHaveLength(1);

  await page.reload();
  await expect(users.nth(1).getByRole('checkbox')).not.toBeChecked();
});

interface Listing {
  listener: string;
  history: { userName: string; show: string; reference: string; episodes: number }[];
}

test('lecture d’un épisode : pistes reprises sur les épisodes suivants', async ({
  page,
  request,
}) => {
  await page.goto('/admin/settings/automation/plex-languages');
  await post(page, { enabled: true, scope: 'next', excludedUsers: [] });
  const listing = async () => (await (await page.request.get(URL)).json()) as Listing;
  await expect.poll(async () => (await listing()).listener, { timeout: 15_000 }).toBe('connected');
  const before = (await listing()).history.length;

  // Carol passe S01E02 en anglais sous-titré français : événement `playing`.
  await request.post(`${MOCKS_URL}/plex/__play-episode`, { data: { user: 'carol' } });
  await expect
    .poll(async () => (await listing()).history.length, { timeout: 20_000 })
    .toBe(before + 1);
  expect((await listing()).history[0]).toMatchObject({
    userName: 'carol',
    show: 'Les Veilleurs',
    reference: 'S01E02',
    episodes: 2,
  });

  await page.reload();
  const change = page.getByTestId('plex-languages-change').first();
  await expect(change).toContainText('Les Veilleurs · carol');
  await expect(change).toContainText('Audio : English (EAC3 5.1)');
  await expect(change).toContainText('Sous-titres : Français (SRT)');
  await expect(page.getByTestId('plex-languages-listener')).toContainText('À l’écoute de Plex');
});
