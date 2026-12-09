// SPDX-License-Identifier: AGPL-3.0-or-later
// Feuille du premier rendu (`GET /api/theme.css`), chargée de façon bloquante
// par `index.html` : fond, texte et schéma de couleurs de la variante choisie
// sont posés avant le premier rendu, sans script inline (CSP), ainsi que
// l'ordre des couches CSS de Vuetify. Vuetify prend le relais au montage. Le
// thème est unique (`@hubarr/shared`, `theme/palette`) : seule la variante,
// choisie dans le navigateur, change.

import { DARK_PALETTE, LIGHT_PALETTE, type ThemePalette } from '@hubarr/shared';

/** Attribut posé sur `<html>` par `theme-init.js` (variante choisie). */
export const THEME_MODE_ATTRIBUTE = 'data-theme-mode';

function declarations(palette: ThemePalette): string {
  return [
    `color-scheme:${palette.dark ? 'dark' : 'light'}`,
    `--hubarr-boot-background:${palette.background}`,
    `--hubarr-boot-text:${palette.text}`,
  ].join(';');
}

/**
 * Ordre des couches CSS de Vuetify 4 (`vuetify/lib/styles/core.css`), déclaré
 * dans la première feuille de la page : le navigateur classe les couches dans
 * l'ordre où il les rencontre, et les feuilles des composants découpées par
 * Vite (`VBtn-*.css`…) passent avant la feuille principale. Sans cette
 * déclaration, `vuetify-core` (reset : `button { font: inherit }`) arrivait
 * après `vuetify-components` et `vuetify-overrides` et annulait les mesures du
 * thème sur tout `<button>`.
 */
export const VUETIFY_LAYER_ORDER = [
  'vuetify-core.reset',
  'vuetify-core.base',
  'vuetify-components',
  'vuetify-overrides',
  'vuetify-utilities.theme-base',
  'vuetify-utilities.typography',
  'vuetify-utilities.helpers',
  'vuetify-utilities.theme-background',
  'vuetify-utilities.theme-foreground',
  'vuetify-final.transitions',
  'vuetify-final.trumps',
] as const;

/**
 * Feuille minimale du premier rendu : ordre des couches CSS, fond, couleur du
 * texte et `color-scheme`.
 */
export function bootCss(): string {
  return [
    '/* Hubarr : thème du premier rendu */',
    `@layer ${VUETIFY_LAYER_ORDER.join(',')};`,
    // Sombre par défaut (aucune variante enregistrée).
    `:root,:root[${THEME_MODE_ATTRIBUTE}="dark"]{${declarations(DARK_PALETTE)}}`,
    `:root[${THEME_MODE_ATTRIBUTE}="light"]{${declarations(LIGHT_PALETTE)}}`,
    'html,body{margin:0;background-color:var(--hubarr-boot-background);color:var(--hubarr-boot-text)}',
    '',
  ].join('\n');
}
