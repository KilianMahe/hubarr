// SPDX-License-Identifier: AGPL-3.0-or-later
// Feuille du premier rendu (`GET /api/theme.css`), chargée de façon bloquante
// par `index.html` : fond, texte et schéma de couleurs de la variante choisie
// sont posés avant le premier rendu, sans script inline (CSP). Vuetify prend
// le relais au montage. Le thème est unique (`@hubarr/shared`, `theme/palette`) :
// seule la variante, choisie dans le navigateur, change.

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

/** Feuille minimale du premier rendu : fond, couleur du texte et `color-scheme`. */
export function bootCss(): string {
  return [
    '/* Hubarr : thème du premier rendu */',
    // Sombre par défaut (aucune variante enregistrée).
    `:root,:root[${THEME_MODE_ATTRIBUTE}="dark"]{${declarations(DARK_PALETTE)}}`,
    `:root[${THEME_MODE_ATTRIBUTE}="light"]{${declarations(LIGHT_PALETTE)}}`,
    'html,body{margin:0;background-color:var(--hubarr-boot-background);color:var(--hubarr-boot-text)}',
    '',
  ].join('\n');
}
