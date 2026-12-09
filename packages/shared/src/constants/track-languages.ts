// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues des pistes audio et sous-titres d'un fichier (ticket #324) : filtre
// « Langue manquante » des bibliothèques de films et de séries.
//
// Radarr et Sonarr décrivent les pistes en codes ISO 639-2 séparés par « / »
// (`eng/fre`, `fra`, selon le fichier), Bazarr en ISO 639-1 (`fr`) et certaines
// versions en nom anglais (`French`). Tout est ramené au code ISO 639-1 de
// `TRACK_LANGUAGES` ; un code inconnu reste tel quel (langue connue, mais hors
// liste), et une langue non renseignée (`und`, vide…) disparaît.

/** Langues proposées dans le filtre (ISO 639-1), libellées par `Intl.DisplayNames`. */
export const TRACK_LANGUAGES = [
  'fr',
  'en',
  'de',
  'es',
  'it',
  'pt',
  'nl',
  'sv',
  'da',
  'no',
  'fi',
  'pl',
  'cs',
  'hu',
  'ro',
  'el',
  'tr',
  'ru',
  'uk',
  'ar',
  'he',
  'hi',
  'ja',
  'ko',
  'zh',
  'th',
  'vi',
  'id',
] as const;
export type TrackLanguage = (typeof TRACK_LANGUAGES)[number];

export function isTrackLanguage(value: string): value is TrackLanguage {
  return (TRACK_LANGUAGES as readonly string[]).includes(value);
}

/** Pistes recherchées : ni audio ni sous-titre (défaut), audio seul ou sous-titre seul. */
export const MISSING_TRACKS = ['both', 'audio', 'subtitle'] as const;
export type MissingTrack = (typeof MISSING_TRACKS)[number];
export const DEFAULT_MISSING_TRACK: MissingTrack = 'both';

/** Autres écritures de chaque langue : ISO 639-2 (B et T), variantes et nom anglais. */
const ALIASES: Record<TrackLanguage, readonly string[]> = {
  fr: ['fre', 'fra', 'french'],
  en: ['eng', 'english'],
  de: ['ger', 'deu', 'german'],
  es: ['spa', 'spanish'],
  it: ['ita', 'italian'],
  pt: ['por', 'pob', 'portuguese'],
  nl: ['dut', 'nld', 'dutch', 'flemish'],
  sv: ['swe', 'swedish'],
  da: ['dan', 'danish'],
  no: ['nor', 'nob', 'nno', 'nb', 'nn', 'norwegian'],
  fi: ['fin', 'finnish'],
  pl: ['pol', 'polish'],
  cs: ['cze', 'ces', 'czech'],
  hu: ['hun', 'hungarian'],
  ro: ['rum', 'ron', 'romanian'],
  el: ['gre', 'ell', 'greek'],
  tr: ['tur', 'turkish'],
  ru: ['rus', 'russian'],
  uk: ['ukr', 'ukrainian'],
  ar: ['ara', 'arabic'],
  he: ['heb', 'hebrew'],
  hi: ['hin', 'hindi'],
  ja: ['jpn', 'japanese'],
  ko: ['kor', 'korean'],
  zh: ['chi', 'zho', 'cmn', 'yue', 'chinese', 'mandarin', 'cantonese'],
  th: ['tha', 'thai'],
  vi: ['vie', 'vietnamese'],
  id: ['ind', 'indonesian'],
};

const CODE_OF = new Map<string, TrackLanguage>(
  TRACK_LANGUAGES.flatMap((code) => [
    [code, code] as const,
    ...ALIASES[code].map((alias) => [alias, code] as const),
  ]),
);

/** Langue non renseignée ou sans objet : la piste ne compte pas. */
const UNKNOWN = new Set(['', 'und', 'unk', 'unknown', 'mul', 'zxx', 'mis', 'qaa', '—', '-']);

/**
 * Code ISO 639-1 d'une écriture de langue (`fre`, `fra`, `FR`, `French`,
 * `fr-FR`, `French (Canada)`…) ; un code hors liste reste tel quel (minuscules),
 * une langue non renseignée donne `null`.
 */
export function trackLanguageCode(raw: string): string | null {
  const text = raw.trim().toLowerCase();
  if (UNKNOWN.has(text)) return null;
  const direct = CODE_OF.get(text);
  if (direct !== undefined) return direct;
  // `fr-FR`, `pt_BR`, `French (Canada)` : la langue de base.
  const base = text.split(/[-_ (]/)[0] ?? '';
  if (UNKNOWN.has(base)) return null;
  return CODE_OF.get(base) ?? text;
}

/**
 * Codes d'une liste de pistes (`eng/fre`, `French / English`, `fre, eng`),
 * sans doublon ni langue non renseignée ; `null` ou vide donne `[]`.
 */
export function parseTrackLanguages(text: string | null | undefined): string[] {
  if (text === null || text === undefined) return [];
  const codes = text
    .split(/[/,;|]/)
    .map(trackLanguageCode)
    .filter((code): code is string => code !== null);
  return [...new Set(codes)];
}

/** Pistes d'un fichier, en codes normalisés. */
export interface FileTracks {
  audio: readonly string[];
  subtitles: readonly string[];
}

/**
 * Le fichier manque-t-il la langue `lang` pour `track` ? `null` : fichier
 * écarté du filtre, faute de pouvoir trancher (aucune langue audio renseignée
 * alors que le critère porte sur l'audio).
 */
export function missesTrackLanguage(
  file: FileTracks,
  lang: string,
  track: MissingTrack,
): boolean | null {
  if (track !== 'subtitle' && file.audio.length === 0) return null;
  const noAudio = !file.audio.includes(lang);
  const noSubtitle = !file.subtitles.includes(lang);
  if (track === 'audio') return noAudio;
  if (track === 'subtitle') return noSubtitle;
  return noAudio && noSubtitle;
}
