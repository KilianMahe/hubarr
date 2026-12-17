// SPDX-License-Identifier: AGPL-3.0-or-later
// Fiche d'un tome Audible (#532) : résumé HTML → texte brut, lecture de la
// fiche du catalogue (durée, langue, éditeur, version), route
// `GET /api/audible/:id/livres/:asin` (tome du suivi du compte, cache, droits).

import { audibleBookDetailsSchema, audibleFollowsResponseSchema } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import {
  parseAudibleDetails,
  parseAudibleProduct,
  plainSummary,
} from '../../../src/integrations/audible/client';
import { TestBrowser, createUser, grantPermissions } from '../../helpers';
import { SERIES, audibleEnv, product, type Env } from './audible-env';

describe('résumé et fiche du catalogue', () => {
  it('résumé : balises retirées, paragraphes gardés, entités décodées', () => {
    expect(
      plainSummary(
        '<p>Le phare de l&rsquo;île&nbsp;: &laquo;&nbsp;Garde&nbsp;&raquo; &amp; <b>veille</b>.</p>' +
          '<p>Suite&hellip;<br/>Fin &#8212; &#x2014; &#99999999;</p>',
      ),
    ).toBe('Le phare de l’île : « Garde » & veille.\n\nSuite…\nFin — — &#99999999;');
    expect(plainSummary('<p> </p>')).toBeNull();
    expect(plainSummary(null)).toBeNull();
  });

  it('fiche : durée, langue, éditeur, version ; valeurs inconnues écartées', () => {
    const raw = product('B0PHARE101', 'La Lanterne', {
      narrators: [{ name: 'Jeanne Roux' }],
      merchandising_summary: '<p>Accroche</p>',
      runtime_length_min: 612,
      language: 'French',
      publisher_name: 'Éditions du Large',
      format_type: 'Unabridged',
    });
    const parsed = parseAudibleProduct(raw, 'fr');
    if (parsed === null) throw new Error('fiche illisible');
    expect(parseAudibleDetails(raw, parsed)).toEqual({
      asin: 'B0PHARE101',
      summary: 'Accroche',
      authors: 'Maëlle Kerbrat',
      narrators: 'Jeanne Roux',
      runtimeMinutes: 612,
      language: 'french',
      publisher: 'Éditions du Large',
      format: 'unabridged',
      series: [],
    });
    const odd = { ...raw, runtime_length_min: 0, format_type: 'original_recording' };
    expect(parseAudibleDetails(odd, parsed)).toMatchObject({ runtimeMinutes: null, format: null });
  });
});

describe('API de la fiche d’un tome', () => {
  let env: Env;
  afterEach(async () => {
    await env.close();
  });

  it('tome du suivi du compte, gardé en cache ; 404 hors suivi ; 403 sans droit', async () => {
    env = await audibleEnv();
    let calls = 0;
    env.up.on('GET /fr/1.0/catalog/products/B0PHARE101', () => {
      calls += 1;
      return {
        body: {
          product: product('B0PHARE101', 'La Lanterne', {
            publisher_summary: '<p>Au bout du monde&hellip;</p>',
            runtime_length_min: 612,
            language: 'french',
            format_type: 'unabridged',
          }),
        },
      };
    });
    const added = await env.browser.post('/api/audible/add', {
      kind: 'series',
      asin: SERIES,
      market: 'fr',
    });
    const follow = audibleFollowsResponseSchema.parse(added.json()).follows[0];
    const path = `/api/audible/${String(follow?.id)}/livres/B0PHARE101`;

    const response = await env.browser.get(path);
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(audibleBookDetailsSchema.parse(response.json())).toMatchObject({
      asin: 'B0PHARE101',
      summary: 'Au bout du monde…',
      runtimeMinutes: 612,
      language: 'french',
      format: 'unabridged',
    });
    // Deuxième lecture : depuis le cache, sans appel au catalogue.
    expect((await env.browser.get(path)).statusCode).toBe(200);
    expect(calls).toBe(1);

    // Tome absent du suivi, suivi inconnu : 404.
    expect(
      (await env.browser.get(`/api/audible/${String(follow?.id)}/livres/B0AUTRE001`)).statusCode,
    ).toBe(404);
    expect((await env.browser.get('/api/audible/999/livres/B0PHARE101')).statusCode).toBe(404);

    // Un autre compte avec accès ne lit pas le suivi d'un autre : 404.
    const other = await createUser(env.database, {
      email: 'o@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, other, { audible: 'read' });
    const otherBrowser = new TestBrowser(() => env.app);
    await otherBrowser.login({ email: 'o@test', password: 'password-123' });
    expect((await otherBrowser.get(path)).statusCode).toBe(404);
    // Sans droit sur Audible : 403 ; anonyme : 401.
    await createUser(env.database, { email: 'n@test', password: 'password-123', role: 'user' });
    const none = new TestBrowser(() => env.app);
    await none.login({ email: 'n@test', password: 'password-123' });
    expect((await none.get(path)).statusCode).toBe(403);
    expect((await new TestBrowser(() => env.app).get(path)).statusCode).toBe(401);
  });
});
