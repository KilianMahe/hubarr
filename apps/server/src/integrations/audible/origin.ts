// SPDX-License-Identifier: AGPL-3.0-or-later
// Adresses du catalogue d'Audible (#459). En production : l'API publique de
// chaque marché (`https://api.audible.<domaine>`) et le CDN des couvertures
// (`https://m.media-amazon.com`). `HUBARR_AUDIBLE_API_URL` remplace les deux
// pour les tests de bout en bout, qui servent un faux catalogue (le conteneur
// E2E n'a pas accès à Internet) : `<url>/<marché>` pour l'API, `<url>/images`
// pour les couvertures.

import { AUDIBLE_MARKET_DOMAINS, type AudibleMarket } from '@hubarr/shared';

export const AUDIBLE_IMAGE_ORIGIN = 'https://m.media-amazon.com';

let override: string | null = null;

/** Adresse de l'API du marché (sans `/1.0`). */
export function audibleApiBase(market: AudibleMarket): string {
  if (override !== null) return `${override}/${market}`;
  return `https://api.audible.${AUDIBLE_MARKET_DOMAINS[market]}`;
}

/** Adresse des couvertures (`<base>/images/I/<fichier>`). */
export function audibleImageBase(): string {
  return override ?? AUDIBLE_IMAGE_ORIGIN;
}

/** Remplace les adresses (démarrage du serveur) ; `undefined` rétablit celles de production. */
export function setAudibleApiOrigin(url: string | undefined): void {
  override = url === undefined ? null : url.replace(/\/+$/, '');
}
