// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues des pistes (#324) : écritures de Radarr, Sonarr et Bazarr ramenées à
// l'ISO 639-1, et règle « langue manquante ».
import { describe, expect, it } from 'vitest';
import {
  missesTrackLanguage,
  parseMovieLibraryQuery,
  parseSeriesLibraryQuery,
  parseTrackLanguages,
  movieLibraryQueryParams,
  seriesLibraryQueryParams,
  trackLanguageCode,
} from '../src';

describe('codes de langue', () => {
  it('ISO 639-2 B et T, ISO 639-1, nom anglais et variantes régionales', () => {
    for (const raw of ['fre', 'fra', 'FR', 'French', 'fr-FR', 'French (Canada)', ' fre ']) {
      expect(trackLanguageCode(raw)).toBe('fr');
    }
    expect(trackLanguageCode('ger')).toBe('de');
    expect(trackLanguageCode('pt_BR')).toBe('pt');
    expect(trackLanguageCode('nob')).toBe('no');
  });

  it('langue non renseignée écartée, code hors liste conservé', () => {
    expect(trackLanguageCode('und')).toBeNull();
    expect(trackLanguageCode('')).toBeNull();
    expect(trackLanguageCode('swa')).toBe('swa');
  });

  it('listes de pistes de Radarr, Sonarr et des anciennes versions', () => {
    expect(parseTrackLanguages('eng/fre')).toEqual(['en', 'fr']);
    expect(parseTrackLanguages('French / English')).toEqual(['fr', 'en']);
    expect(parseTrackLanguages('eng/eng/und')).toEqual(['en']);
    expect(parseTrackLanguages(null)).toEqual([]);
    expect(parseTrackLanguages('')).toEqual([]);
  });
});

describe('langue manquante', () => {
  const file = (audio: string[], subtitles: string[]) => ({ audio, subtitles });

  it('ni audio ni sous-titre : les deux doivent manquer', () => {
    expect(missesTrackLanguage(file(['en'], ['en']), 'fr', 'both')).toBe(true);
    expect(missesTrackLanguage(file(['en'], ['fr']), 'fr', 'both')).toBe(false);
    expect(missesTrackLanguage(file(['fr'], []), 'fr', 'both')).toBe(false);
  });

  it('audio seul, sous-titre seul', () => {
    expect(missesTrackLanguage(file(['en'], ['fr']), 'fr', 'audio')).toBe(true);
    expect(missesTrackLanguage(file(['fr'], []), 'fr', 'subtitle')).toBe(true);
  });

  it('audio non renseigné : écarté, sauf pour un critère sur les sous-titres', () => {
    expect(missesTrackLanguage(file([], []), 'fr', 'both')).toBeNull();
    expect(missesTrackLanguage(file([], []), 'fr', 'audio')).toBeNull();
    expect(missesTrackLanguage(file([], ['en']), 'fr', 'subtitle')).toBe(true);
  });
});

describe('critères d’URL', () => {
  it('langue hors liste ignorée, piste inconnue ramenée à « les deux »', () => {
    expect(parseMovieLibraryQuery({ missing_lang: 'xx' }).missingLang).toBe('');
    const query = parseMovieLibraryQuery({ missing_lang: 'FR', missing_track: 'nope' });
    expect([query.missingLang, query.missingTrack]).toEqual(['fr', 'both']);
  });

  it('aller-retour sans valeur par défaut, films et séries', () => {
    const movies = parseMovieLibraryQuery({ missing_lang: 'fr', missing_track: 'subtitle' });
    expect(movieLibraryQueryParams(movies)).toEqual({
      missing_lang: 'fr',
      missing_track: 'subtitle',
    });
    const series = parseSeriesLibraryQuery({ missing_lang: 'fr' });
    expect(seriesLibraryQueryParams(series)).toEqual({ missing_lang: 'fr' });
    // Sans langue, le critère de piste n'apparaît pas.
    expect(movieLibraryQueryParams(parseMovieLibraryQuery({ missing_track: 'audio' }))).toEqual({});
  });
});
