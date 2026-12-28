// SPDX-License-Identifier: AGPL-3.0-or-later
// « Changer la fiche » d'une série (Vikunja #297) : recherche, confirmation,
// passage au nouvel id, ancienne fiche remise, erreurs.

import type { Series, SeriesDetail } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { settle } from './helpers';
import { cleanupMounted, clickIn, mountSeries, seriesItem } from './series-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});
afterEach(cleanupMounted);

function detailOf(id: number, title: string): SeriesDetail {
  return {
    ...seriesItem(id, { title }),
    tmdbId: null,
    imdbId: null,
    fanart: null,
    banner: null,
    certification: null,
    airTime: null,
    path: '/tv/Severance',
    rootFolderPath: '/tv',
    seasonFolder: true,
    monitorNewItems: 'all',
    ratings: null,
    seasons: [],
    firstAired: null,
    previousAiring: null,
  };
}
const found = (id: number | null, tvdbId: number, title: string) =>
  ({ ...detailOf(1, title), id, tvdbId }) as Series;

type Routes = NonNullable<Parameters<typeof mountSeries>[1]>;
async function openPanel(rematch: Routes[string]) {
  const empty = () => ({ body: [] });
  const routes: Routes = {
    'GET /api/medias/sonarr/series/lookup': () => ({
      body: [found(null, 5000, 'Right'), found(3, 1003, 'Owned'), found(2, 1002, 'Wrong')],
    }),
    'POST /api/medias/sonarr/series/2/rematch': rematch,
    'POST /api/medias/sonarr/series/9/refresh': () => ({ body: { ok: true, cmdId: null } }),
  };
  for (const [id, title] of [
    [2, 'Wrong'],
    [9, 'Right'],
  ] as const) {
    routes[`GET /api/medias/sonarr/series/${id}/info`] = () => ({ body: detailOf(id, title) });
    for (const section of ['episodes', 'files', 'history']) {
      routes[`GET /api/medias/sonarr/series/${id}/${section}`] = empty;
    }
  }
  const app = await mountSeries('/medias/sonarr/series/2?onglet=reglages', routes);
  await settle();
  const input = document.querySelector<HTMLInputElement>(
    '[data-test="series-rematch-search"] input',
  );
  if (input === null) throw new Error('champ de recherche introuvable');
  input.value = 'tvdb:5000';
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await settle();
  return app;
}
async function confirm(): Promise<void> {
  clickIn('[data-test="series-rematch-choose"]');
  await settle();
  clickIn('[data-test="series-rematch-confirm"]');
  await settle();
}

describe('changer la fiche', () => {
  it('seule une série absente de Sonarr se choisit ; la page passe au nouvel id', async () => {
    const { router, fetch } = await openPanel(() => ({
      body: { ok: true, series: detailOf(9, 'Right') },
    }));
    expect(document.querySelectorAll('[data-test="series-rematch-result"]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-test="series-rematch-choose"]')).toHaveLength(1);
    await confirm();
    expect(fetch.calls.find((call) => call.url.endsWith('/2/rematch'))?.body).toEqual({
      tvdbId: 5000,
    });
    expect(router.currentRoute.value.params.id).toBe('9');
  });

  it('ancienne fiche remise : nouvel id suivi, message affiché', async () => {
    const { router } = await openPanel(() => ({
      status: 502,
      body: { code: 'UPSTREAM_ERROR', details: { reason: 'restored', seriesId: 9 } },
    }));
    await confirm();
    expect(router.currentRoute.value.params.id).toBe('9');
    expect(document.querySelector('[data-test="series-detail-banner"]')?.textContent).toContain(
      t('media.series.detail.rematch_restored'),
    );
  });

  it('ancienne fiche perdue : la fenêtre reste ouverte avec le dossier et l’identifiant', async () => {
    const { router } = await openPanel(() => ({
      status: 502,
      body: {
        code: 'UPSTREAM_ERROR',
        details: { reason: 'lost', path: '/tv/Severance', tvdbId: 1002 },
      },
    }));
    await confirm();
    expect(router.currentRoute.value.params.id).toBe('2');
    const text = document.querySelector('[data-test="series-rematch-error"]')?.textContent;
    expect(text).toContain('/tv/Severance');
    expect(text).toContain('tvdb:1002');
  });
});
