// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues de l'interface (`LocaleSubscriber::SUPPORTED` / `FALLBACK` d'origine).
//
// `SUPPORTED_LOCALES` est la seule liste à modifier pour ajouter une langue
// (avec son entrée dans `LOCALE_INFO`, son catalogue `i18n/<code>.json` et sa
// documentation `docs/<code>/`) : schémas, sélecteurs, chargeurs de catalogues
// et détection de la langue du navigateur en dérivent. Les codes sont des
// balises BCP 47 (`pt-PT`, pas `pt`) : elles servent telles quelles de locale
// `Intl` (dates, nombres, pluriels ICU).

export const SUPPORTED_LOCALES = ['en', 'fr', 'es', 'de', 'it', 'pt-PT'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Langue de repli quand ni la session, ni la préférence, ni le navigateur n'en donnent une. */
export const DEFAULT_LOCALE: Locale = 'en';

export interface LocaleInfo {
  /** Nom de la langue dans cette langue (sélecteurs de langue). */
  nativeName: string;
  /** Unités de taille : octets (`o`, `Ko`, `Mo`…) ou bytes (`B`, `KB`, `MB`…). */
  byteUnits: 'octet' | 'byte';
  /** Dossier de la documentation, relatif à `docs/` (vide : anglais, à la racine). */
  docsPath: string;
}

export const LOCALE_INFO: Record<Locale, LocaleInfo> = {
  en: { nativeName: 'English', byteUnits: 'byte', docsPath: '' },
  fr: { nativeName: 'Français', byteUnits: 'octet', docsPath: 'fr/' },
  es: { nativeName: 'Español', byteUnits: 'byte', docsPath: 'es/' },
  de: { nativeName: 'Deutsch', byteUnits: 'byte', docsPath: 'de/' },
  it: { nativeName: 'Italiano', byteUnits: 'byte', docsPath: 'it/' },
  'pt-PT': { nativeName: 'Português', byteUnits: 'byte', docsPath: 'pt/' },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Langue prise en charge la plus proche d'une balise BCP 47 (`fr-CA` → `fr`,
 * `pt-BR` → `pt-PT` à défaut de mieux), `null` si aucune ne convient.
 */
export function matchLocale(tag: string): Locale | null {
  const wanted = tag.trim().toLowerCase().replace(/_/g, '-');
  if (wanted === '') return null;
  const exact = SUPPORTED_LOCALES.find((code) => code.toLowerCase() === wanted);
  if (exact !== undefined) return exact;
  const base = wanted.split('-')[0];
  return SUPPORTED_LOCALES.find((code) => code.toLowerCase().split('-')[0] === base) ?? null;
}

/** Première langue prise en charge d'une liste de préférences (`navigator.languages`). */
export function preferredLocale(tags: readonly string[]): Locale | null {
  for (const tag of tags) {
    const found = matchLocale(tag);
    if (found !== null) return found;
  }
  return null;
}

/**
 * Langues d'un en-tête `Accept-Language`, par préférence décroissante
 * (`fr-CA,fr;q=0.9,en;q=0.8`) ; `*` et les poids nuls sont ignorés.
 */
export function parseAcceptLanguage(header: string | undefined): string[] {
  if (header === undefined) return [];
  return header
    .split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((param) => /^\s*q=([\d.]+)\s*$/.exec(param)?.[1]).find(Boolean);
      return { tag: tag.trim(), q: q === undefined ? 1 : Number(q), index };
    })
    .filter((entry) => entry.tag !== '' && entry.tag !== '*' && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
    .map((entry) => entry.tag);
}
