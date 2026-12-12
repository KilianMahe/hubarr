// SPDX-License-Identifier: AGPL-3.0-or-later
// Retour à la page demandée après la connexion (#488) : seuls les chemins
// internes sont suivis ; cible gardée pendant l'aller-retour OpenID Connect.

import { afterEach, describe, expect, it } from 'vitest';
import {
  afterLoginLocation,
  loginLocation,
  LOGIN_REDIRECT_STORAGE_KEY,
  safeRedirect,
  storeRedirect,
  takeStoredRedirect,
} from '../src/app/login-redirect';

afterEach(() => {
  sessionStorage.clear();
});

describe('safeRedirect', () => {
  it('garde un chemin interne, requête et ancre comprises', () => {
    expect(safeRedirect('/medias/series/series/4')).toBe('/medias/series/series/4');
    expect(safeRedirect('/telechargements?onglet=usenet#x')).toBe(
      '/telechargements?onglet=usenet#x',
    );
  });

  it('refuse une autre origine, l’accueil, la connexion et le reste', () => {
    for (const value of [
      undefined,
      null,
      42,
      ['/a'],
      '',
      'medias',
      '//evil.test',
      '/\\evil.test',
      'https://evil.test',
      'javascript:alert(1)',
      '/a\nb',
      '/',
      '/?x=1',
      '/login',
      '/login?redirect=/a',
      `/${'a'.repeat(2_000)}`,
    ]) {
      expect(safeRedirect(value)).toBeNull();
    }
  });
});

describe('emplacements', () => {
  it('connexion avec la page demandée, sauf l’accueil', () => {
    expect(loginLocation({ fullPath: '/livres/3' })).toEqual({
      name: 'login',
      query: { redirect: '/livres/3' },
    });
    expect(loginLocation({ fullPath: '/' })).toEqual({ name: 'login' });
    expect(loginLocation()).toEqual({ name: 'login' });
    expect(afterLoginLocation('/livres/3')).toBe('/livres/3');
    expect(afterLoginLocation(null)).toEqual({ name: 'home' });
  });
});

describe('aller-retour OpenID Connect', () => {
  it('gardée puis effacée à la relecture ; rien de sûr : rien', () => {
    storeRedirect('/a-propos');
    expect(sessionStorage.getItem(LOGIN_REDIRECT_STORAGE_KEY)).toBe('/a-propos');
    expect(takeStoredRedirect()).toBe('/a-propos');
    expect(takeStoredRedirect()).toBeNull();
    sessionStorage.setItem(LOGIN_REDIRECT_STORAGE_KEY, '//evil.test');
    expect(takeStoredRedirect()).toBeNull();
    storeRedirect('/a');
    storeRedirect(null);
    expect(sessionStorage.getItem(LOGIN_REDIRECT_STORAGE_KEY)).toBeNull();
  });
});
