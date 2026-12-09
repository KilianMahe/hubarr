// SPDX-License-Identifier: AGPL-3.0-or-later
// Filtre « Langue manquante » des bibliothèques Films et Séries (#324) : choix
// des langues (noms dans la langue de l'interface, triés) et des pistes, et
// libellé de la puce du filtre actif.

import { MISSING_TRACKS, TRACK_LANGUAGES, type MissingTrack } from '@hubarr/shared';
import { languageNameFromCode } from './language-names';

type Translate = (key: string, values?: Record<string, unknown>) => string;

/** Nom d'une langue du filtre (code ISO 639-1) ; le code s'il est inconnu. */
export function missingLanguageName(code: string, locale: string): string {
  return languageNameFromCode(code, locale) ?? code;
}

/**
 * Langues proposées : « Aucune » (pas de filtre), puis la langue de
 * l'interface (le cas le plus courant), puis les autres par nom.
 */
export function missingLanguageItems(t: Translate, locale: string) {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  const own = locale.split('-')[0] ?? locale;
  const languages = TRACK_LANGUAGES.map((code) => ({
    value: code,
    title: missingLanguageName(code, locale),
  })).sort(
    (a, b) =>
      Number(b.value === own) - Number(a.value === own) || collator.compare(a.title, b.title),
  );
  return [{ value: '', title: t('media.library.missing_language.none') }, ...languages];
}

export function missingTrackItems(t: Translate) {
  return MISSING_TRACKS.map((value) => ({
    value,
    title: t(`media.library.missing_language.track.${value}`),
  }));
}

/** Puce du filtre actif (« Langue manquante : Français (ni audio ni sous-titre) »). */
export function missingLanguageChip(
  query: { missingLang: string; missingTrack: MissingTrack },
  t: Translate,
  locale: string,
): { key: 'missingLang'; label: string } | null {
  if (query.missingLang === '') return null;
  return {
    key: 'missingLang',
    label: `${t('media.library.missing_language.label')} : ${t(
      'media.library.missing_language.chip',
      {
        lang: missingLanguageName(query.missingLang, locale),
        track: t(`media.library.missing_language.track_short.${query.missingTrack}`),
      },
    )}`,
  };
}
