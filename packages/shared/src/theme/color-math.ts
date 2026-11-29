// SPDX-License-Identifier: AGPL-3.0-or-later
// Contraste des couleurs (WCAG 2.x), pur et sans dépendance : vérifie la
// palette (test du paquet) et choisit le texte posé sur une couleur de service.

/** Luminance relative WCAG 2.x d'une couleur `#rrggbb` (0 : noir, 1 : blanc). */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = [0, 1, 2].map((i) => {
    const value = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG entre deux couleurs `#rrggbb` (de 1 à 21). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

/** Texte lisible sur `background` : quasi-noir ou blanc, le plus contrasté des deux. */
export function readableOn(background: string): string {
  return contrastRatio('#141414', background) >= contrastRatio('#ffffff', background)
    ? '#141414'
    : '#ffffff';
}
