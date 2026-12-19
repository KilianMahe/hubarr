// SPDX-License-Identifier: AGPL-3.0-or-later
// Rapprochement manuel de l'onglet « Saison d'animés » (#633) : saisie et
// critères de recherche, candidats ajoutés à la main, fenêtre de recherche
// (Sonarr par titre dès l'ouverture, TMDB par identifiant, série sans id
// TVDB, TMDB indisponible), choix repris par la ligne et par l'import,
// lecture seule.
import type { AnimeMatchResult, AnimeSeasonCandidate } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VSelect } from 'vuetify/components';
import {
  addManualCandidate,
  carrySelection,
  matchCandidate,
  matchQuery,
  parseMatchId,
  withManualCandidates,
} from '../src/features/discover/anime-season';
import { click, mounted, open, PREVIEW, q, routes, SERVICES } from './anime-season-fixtures';
import { ADMIN, bootstrapOf, mountApp, settle } from './helpers';

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

const RESULT: AnimeMatchResult = {
  tvdbId: 92_007,
  tmdbId: 7007,
  title: 'Lost Lookup: The Series',
  originalTitle: 'ロスト・ルックアップ',
  year: 2027,
  firstAired: '2027-01-08',
  poster: null,
  seriesId: null,
};
const NO_TVDB: AnimeMatchResult = {
  ...RESULT,
  tvdbId: null,
  tmdbId: 77,
  title: 'TMDB only',
  originalTitle: null,
};
const CANDIDATE: AnimeSeasonCandidate = {
  tvdbId: 92_007,
  title: 'Lost Lookup: The Series',
  year: 2027,
  firstAired: '2027-01-08',
  poster: null,
  seriesId: null,
};

describe('rapprochement manuel : logique', () => {
  it('identifiant : entier positif uniquement', () => {
    expect(parseMatchId(' 42 ')).toBe(42);
    for (const value of ['', '0', '-3', '12.5', 'abc', '1e3', '99999999999']) {
      expect(parseMatchId(value), value).toBeNull();
    }
  });

  it('critère : titre, ou identifiant du type choisi', () => {
    expect(matchQuery('sonarr', 'title', '  Hoshi ', 'tvdb')).toEqual({
      source: 'sonarr',
      q: 'Hoshi',
    });
    expect(matchQuery('sonarr', 'title', '  ', 'tvdb')).toBeNull();
    expect(matchQuery('tmdb', 'id', '77', 'tmdb')).toEqual({ source: 'tmdb', tmdbId: 77 });
    expect(matchQuery('tmdb', 'id', '81', 'tvdb')).toEqual({ source: 'tmdb', tvdbId: 81 });
    expect(matchQuery('tmdb', 'id', 'x', 'tvdb')).toBeNull();
  });

  it('résultat → candidat ; sans id TVDB : aucun', () => {
    expect(matchCandidate(RESULT)).toEqual(CANDIDATE);
    expect(matchCandidate(NO_TVDB)).toBeNull();
  });

  it('candidats ajoutés : sans doublon, à la suite de ceux de l’aperçu, choix gardé', () => {
    const once = addManualCandidate(new Map(), 7, CANDIDATE);
    const twice = addManualCandidate(once, 7, CANDIDATE);
    expect(twice.get(7)).toHaveLength(1);
    // Candidat déjà proposé par l'aperçu (ligne 4) : pas ajouté une seconde fois.
    const known = addManualCandidate(twice, 4, { ...CANDIDATE, tvdbId: 91_005 });
    const merged = withManualCandidates(PREVIEW, known);
    expect(merged.rows.find((r) => r.anilistId === 7)?.candidates).toEqual([CANDIDATE]);
    expect(merged.rows.find((r) => r.anilistId === 4)?.candidates.map((c) => c.tvdbId)).toEqual([
      91_004, 91_005,
    ]);
    expect(withManualCandidates(PREVIEW, new Map())).toBe(PREVIEW);
    // La ligne 7 devient importable avec le candidat ajouté.
    const kept = carrySelection(merged, merged, new Set([7]), new Map([[7, 92_007]]));
    expect([...kept.selected]).toEqual([7]);
    expect([...kept.choices]).toEqual([[7, 92_007]]);
  });
});

const dialog = '[data-test="anime-season-manual-dialog"]';
const field = () => q(`${dialog} [data-test="anime-season-manual-query"] input`);
function type(value: string): void {
  const input = field();
  if (!(input instanceof HTMLInputElement)) throw new Error('champ absent');
  input.value = value;
  input.dispatchEvent(new Event('input'));
}
const submit = () => {
  q(`${dialog} form`)?.dispatchEvent(new Event('submit', { cancelable: true }));
};
const segment = (group: string, label: string) =>
  [...document.querySelectorAll(`${dialog} [data-test="${group}"] button`)].find(
    (button) => button.textContent.trim() === label,
  ) as HTMLButtonElement | undefined;
const matchCalls = (calls: { url: string }[]) =>
  calls.filter((call) => call.url.startsWith('/api/decouverte/animes/anime/match'));

describe('rapprochement manuel : écran', () => {
  it('ligne sans candidat : recherche Sonarr par titre, « Choisir » coche la ligne et l’importe', async () => {
    const { calls } = routes({
      'GET /api/decouverte/animes/anime/match': () => ({ body: { results: [RESULT] } }),
      'POST /api/decouverte/animes/anime/import': () => ({
        body: {
          results: [],
          counts: { added: 0, failed: 0, review: 0, existing: 0, sequel: 0, skipped: 0 },
        },
      }),
    });
    await open();
    const line = '[data-test="anime-season-row-7"]';
    expect(q(`${line} [data-test="anime-season-choice"]`)?.textContent).toContain(
      'The Sonarr search failed',
    );
    // Le bouton existe aussi sur une ligne qui a des candidats.
    expect(
      q('[data-test="anime-season-row-4"] [data-test="anime-season-manual-open"]'),
    ).not.toBeNull();

    click(`${line} [data-test="anime-season-manual-open"]`);
    await settle();
    expect(q(dialog)?.textContent).toContain('Manual match — Lost Lookup');
    expect((field() as HTMLInputElement).value).toBe('Lost Lookup');
    expect(matchCalls(calls).map((call) => call.url)).toEqual([
      '/api/decouverte/animes/anime/match?source=sonarr&q=Lost+Lookup',
    ]);
    // Aucune série proposée par Sonarr pour cette ligne.
    expect(
      q(
        `${dialog} [data-test="anime-season-manual-candidates"] [data-test="anime-season-manual-result"]`,
      ),
    ).toBeNull();
    const result = q(
      `${dialog} [data-test="anime-season-manual-results"] [data-test="anime-season-manual-result"]`,
    );
    expect(result?.textContent).toContain('Lost Lookup: The Series');
    expect(result?.textContent).toContain('ロスト・ルックアップ');
    expect(result?.textContent).toContain('TVDB 92007');

    click(`${dialog} [data-test="anime-season-manual-choose"]`);
    await settle();
    // Fenêtre ouverte : la série rejoint « Proposées par Sonarr », marquée choisie.
    const chosen = q(`${dialog} [data-test="anime-season-manual-candidates"]`);
    expect(chosen?.textContent).toContain('Lost Lookup: The Series');
    expect(chosen?.querySelector('[data-test="anime-season-manual-chosen"]')).not.toBeNull();
    expect(q(`${line} button[aria-pressed]`)?.getAttribute('aria-pressed')).toBe('true');
    expect(q(`${line} [data-test="anime-season-choice"]`)?.textContent).toContain(
      'Chosen series: Lost Lookup: The Series',
    );

    // « Retirer » annule le choix et décoche la ligne ; « Choisir » le rétablit.
    click(`${dialog} [data-test="anime-season-manual-clear"]`);
    await settle();
    expect(q(`${line} button[aria-pressed]`)?.getAttribute('aria-pressed')).toBe('false');
    click(
      `${dialog} [data-test="anime-season-manual-candidates"] [data-test="anime-season-manual-choose"]`,
    );
    await settle();
    click(`${dialog} [data-test="anime-season-manual-close"]`);
    await settle();

    click('[data-test="anime-season-import"]');
    await settle();
    const post = calls.find((call) => call.url === '/api/decouverte/animes/anime/import');
    expect((post?.body as { items: unknown[] }).items).toContainEqual({
      anilistId: 7,
      tvdbId: 92_007,
    });
  });

  it('TMDB par identifiant : saisie invalide signalée, série sans id TVDB non choisissable', async () => {
    const { calls } = routes({
      'GET /api/decouverte/animes/anime/match': () => ({ body: { results: [NO_TVDB] } }),
    });
    const { wrapper } = await open();
    click('[data-test="anime-season-row-7"] [data-test="anime-season-manual-open"]');
    await settle();
    segment('anime-season-manual-source', 'TMDB')?.click();
    segment('anime-season-manual-mode', 'Identifier')?.click();
    await settle();
    wrapper
      .findAllComponents(VSelect)
      .find((item) => item.attributes('data-test') === 'anime-season-manual-id-type')
      ?.vm.$emit('update:modelValue', 'tmdb');
    type('abc');
    submit();
    await settle();
    expect(q(dialog)?.textContent).toContain('The identifier must be a positive whole number.');
    const before = matchCalls(calls).length;

    type('77');
    submit();
    await settle();
    expect(
      matchCalls(calls)
        .slice(before)
        .map((call) => call.url),
    ).toEqual(['/api/decouverte/animes/anime/match?source=tmdb&tmdbId=77']);
    expect(q(`${dialog} [data-test="anime-season-manual-no-tvdb"]`)).not.toBeNull();
    expect(q(`${dialog} [data-test="anime-season-manual-choose"]`)?.hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('identifiant introuvable : message dédié ; TMDB non configuré : message traduit', async () => {
    let configured = true;
    routes({
      'GET /api/decouverte/animes/anime/match': () =>
        configured
          ? { body: { results: [] } }
          : { status: 409, body: { code: 'SERVICE_NOT_CONFIGURED', service: 'tmdb' } },
    });
    await open();
    click('[data-test="anime-season-row-7"] [data-test="anime-season-manual-open"]');
    await settle();
    segment('anime-season-manual-mode', 'Identifier')?.click();
    await settle();
    type('123');
    submit();
    await settle();
    expect(q(`${dialog} [data-test="anime-season-manual-empty"]`)?.textContent).toContain(
      'No series found with this identifier.',
    );
    configured = false;
    segment('anime-season-manual-source', 'TMDB')?.click();
    await settle();
    expect(q(`${dialog} [data-test="anime-season-manual-error"]`)?.textContent).toContain(
      'TMDB is not configured',
    );
  });

  it('TMDB non configuré : source désactivée, avec un message', async () => {
    routes({ 'GET /api/decouverte/animes/anime/match': () => ({ body: { results: [] } }) });
    const services = {
      ...SERVICES,
      states: { sonarr: { configured: true, disabled: false } },
    };
    const app = await mountApp(
      '/decouverte/animes?season=WINTER&year=2027',
      bootstrapOf({ user: ADMIN, services }),
    );
    mounted.push(app.wrapper);
    await settle();
    click('[data-test="anime-season-row-7"] [data-test="anime-season-manual-open"]');
    await settle();
    expect(segment('anime-season-manual-source', 'TMDB')?.disabled).toBe(true);
    expect(q(`${dialog} [data-test="anime-season-manual-tmdb-off"]`)).not.toBeNull();
  });

  it('lecture seule : pas de rapprochement manuel', async () => {
    routes();
    await open({ ...ADMIN, role: 'user', permissions: { 'sonarr:anime': 'read' } });
    expect(q('[data-test="anime-season-manual-open"]')).toBeNull();
  });
});
