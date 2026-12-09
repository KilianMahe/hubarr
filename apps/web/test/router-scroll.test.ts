// SPDX-License-Identifier: AGPL-3.0-or-later
// Défilement après une navigation : en haut d'une nouvelle page, rien au
// retour arrière ni quand seule l'adresse de la page change.

import { describe, expect, it } from 'vitest';
import { shouldScrollTop } from '../src/app/router/scroll';

describe('défilement après navigation', () => {
  it('nouvelle page en haut, même page ou précédent du navigateur sans bouger', () => {
    expect(shouldScrollTop({ path: '/films' }, { path: '/decouverte' }, false)).toBe(true);
    expect(shouldScrollTop({ path: '/decouverte' }, { path: '/decouverte' }, false)).toBe(false);
    expect(shouldScrollTop({ path: '/decouverte' }, { path: '/films' }, true)).toBe(false);
  });
});
