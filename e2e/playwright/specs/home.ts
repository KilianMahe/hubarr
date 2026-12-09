// SPDX-License-Identifier: AGPL-3.0-or-later
// Disposition de l'accueil du compte de test, pour les tests qui ont besoin
// d'un widget en grand : « Files d'attente » est en S (une case de 140 px) par
// défaut sur mobile, trop petit pour ses lignes ; Débit et TrueNAS montrent
// leur rendu compact sur une case d'une rangée (ou S).

import type { Page } from '@playwright/test';

interface Layout {
  version: number;
  widgets: { id: string; w: number; h: number; m: 's' | 'm' | 'l' }[];
}

async function csrf(page: Page): Promise<Record<string, string>> {
  const { token } = (await (await page.request.get('/api/auth/csrf')).json()) as { token: string };
  return { 'x-csrf-token': token };
}

/** Disposition par défaut avec les widgets `ids` en taille L sur mobile. */
export async function largeOnMobile(page: Page, ids: string[]): Promise<void> {
  const { home } = (await (await page.request.get('/api/tableau-de-bord')).json()) as {
    home: { default: Layout };
  };
  const widgets = home.default.widgets.map((item) =>
    ids.includes(item.id) ? { ...item, m: 'l' as const } : item,
  );
  await page.request.post('/api/tableau-de-bord/disposition', {
    headers: await csrf(page),
    data: { ...home.default, widgets },
  });
}

/**
 * Disposition enregistrée du compte avec les widgets `ids` agrandis : trois
 * rangées sur PC (ramenées par le serveur dans les bornes du widget) et L sur
 * mobile, pour voir leur rendu complet plutôt que leur rendu compact.
 */
export async function enlarge(page: Page, ids: string[]): Promise<void> {
  const { home } = (await (await page.request.get('/api/tableau-de-bord')).json()) as {
    home: { layout: Layout };
  };
  const widgets = home.layout.widgets.map((item) =>
    ids.includes(item.id) ? { ...item, h: Math.max(item.h, 3), m: 'l' as const } : item,
  );
  await page.request.post('/api/tableau-de-bord/disposition', {
    headers: await csrf(page),
    data: { ...home.layout, widgets },
  });
}

/** Retour à la disposition par défaut. */
export async function resetHome(page: Page): Promise<void> {
  await page.request.post('/api/tableau-de-bord/disposition/reinitialiser', {
    headers: await csrf(page),
  });
}
