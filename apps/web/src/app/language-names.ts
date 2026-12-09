// SPDX-License-Identifier: AGPL-3.0-or-later
// Noms de langue dans la langue de l'interface. Radarr et Sonarr nomment
// leurs langues en anglais (« French », « Portuguese (Brazil) ») ; Prowlarr,
// Seerr et Hubarr les désignent par un code (`fr`, `pt-BR`). Tout passe par
// `Intl.DisplayNames` pour qu'une même liste ne mélange pas « Français » et
// « French ». Un nom inconnu reste tel que le service l'envoie.

/** Langues de Radarr et Sonarr (`/api/v3/language`) → code BCP 47. */
const ARR_LANGUAGE_CODES: Record<string, string> = {
  English: 'en',
  French: 'fr',
  Spanish: 'es',
  German: 'de',
  Italian: 'it',
  Danish: 'da',
  Dutch: 'nl',
  Japanese: 'ja',
  Icelandic: 'is',
  Chinese: 'zh',
  Russian: 'ru',
  Polish: 'pl',
  Vietnamese: 'vi',
  Swedish: 'sv',
  Norwegian: 'no',
  Finnish: 'fi',
  Turkish: 'tr',
  Portuguese: 'pt',
  Flemish: 'nl-BE',
  Greek: 'el',
  Korean: 'ko',
  Hungarian: 'hu',
  Hebrew: 'he',
  Lithuanian: 'lt',
  Czech: 'cs',
  Hindi: 'hi',
  Romanian: 'ro',
  Thai: 'th',
  Bulgarian: 'bg',
  'Portuguese (Brazil)': 'pt-BR',
  Arabic: 'ar',
  Ukrainian: 'uk',
  Persian: 'fa',
  Bengali: 'bn',
  Slovak: 'sk',
  Latvian: 'lv',
  'Spanish (Latino)': 'es-419',
  Catalan: 'ca',
  Croatian: 'hr',
  Serbian: 'sr',
  Bosnian: 'bs',
  Estonian: 'et',
  Tamil: 'ta',
  Indonesian: 'id',
  Telugu: 'te',
  Macedonian: 'mk',
  Slovenian: 'sl',
  Malayalam: 'ml',
  Kannada: 'kn',
  Albanian: 'sq',
  Afrikaans: 'af',
  Marathi: 'mr',
  Tagalog: 'tl',
  Urdu: 'ur',
  Romansh: 'rm',
  Mongolian: 'mn',
  Georgian: 'ka',
  Malay: 'ms',
  Kazakh: 'kk',
  Uzbek: 'uz',
  Belarusian: 'be',
  Azerbaijani: 'az',
  Armenian: 'hy',
  Swahili: 'sw',
  Welsh: 'cy',
  Irish: 'ga',
  Basque: 'eu',
  Galician: 'gl',
  Latin: 'la',
};

/** Valeurs spéciales de Radarr et Sonarr, traduites par une clé i18n. */
export const ARR_SPECIAL_LANGUAGES: Record<string, string> = {
  Any: 'admin.languages.special.any',
  Original: 'admin.languages.special.original',
  Unknown: 'admin.languages.special.unknown',
};

const displayNames = new Map<string, Intl.DisplayNames>();
function namesFor(locale: string): Intl.DisplayNames {
  let names = displayNames.get(locale);
  if (names === undefined) {
    names = new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' });
    displayNames.set(locale, names);
  }
  return names;
}

/** Nom d'une langue d'après son code, dans `locale`, avec une majuscule initiale. */
export function languageNameFromCode(code: string, locale: string): string | null {
  let name: string | undefined;
  try {
    name = namesFor(locale).of(code);
  } catch {
    return null;
  }
  if (name === undefined || name === '') return null;
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

/**
 * Nom d'une langue de Radarr ou Sonarr dans `locale` ; `translate` traduit
 * les valeurs spéciales (« Any », « Original »). Nom inconnu : inchangé.
 */
export function arrLanguageName(
  name: string,
  locale: string,
  translate: (key: string) => string,
): string {
  const special = ARR_SPECIAL_LANGUAGES[name];
  if (special !== undefined) return translate(special);
  const code = ARR_LANGUAGE_CODES[name];
  return (code === undefined ? null : languageNameFromCode(code, locale)) ?? name;
}
