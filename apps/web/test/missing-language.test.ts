// SPDX-License-Identifier: AGPL-3.0-or-later
// Filtre « Langue manquante » (#324) : choix des langues nommés dans la langue
// de l'interface, choix des pistes et puce du filtre actif.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  missingLanguageChip,
  missingLanguageItems,
  missingTrackItems,
} from '../src/app/missing-language';
import { i18n, setLocale } from '../src/app/plugins/i18n';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('fr');
});

describe('langue manquante', () => {
  it('« Aucune », la langue de l’interface, puis les autres nommées en français et triées', () => {
    const items = missingLanguageItems(t, 'fr');
    expect(items.slice(0, 2)).toEqual([
      { value: '', title: 'Aucune' },
      { value: 'fr', title: 'Français' },
    ]);
    const titles = items.slice(2).map((item) => item.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, 'fr')));
  });

  it('noms et langue en tête suivent l’interface', () => {
    const items = missingLanguageItems(t, 'en');
    expect(items[1]).toEqual({ value: 'en', title: 'English' });
    expect(items).toContainEqual({ value: 'fr', title: 'French' });
  });

  it('pistes : ni audio ni sous-titre, audio, sous-titre', () => {
    expect(missingTrackItems(t).map((item) => item.title)).toEqual([
      'Ni audio ni sous-titre',
      'Audio',
      'Sous-titre',
    ]);
  });

  it('puce du filtre actif, aucune sans langue', () => {
    expect(missingLanguageChip({ missingLang: 'fr', missingTrack: 'both' }, t, 'fr')).toEqual({
      key: 'missingLang',
      label: 'Langue manquante : Français (ni audio ni sous-titre)',
    });
    expect(missingLanguageChip({ missingLang: 'fr', missingTrack: 'audio' }, t, 'fr')?.label).toBe(
      'Langue manquante : Français (audio)',
    );
    expect(missingLanguageChip({ missingLang: '', missingTrack: 'both' }, t, 'fr')).toBeNull();
  });

  it('nombre d’épisodes concernés', () => {
    expect(t('media.library.missing_language.episodes', { count: 1 })).toBe('1 épisode concerné');
    expect(t('media.library.missing_language.episodes', { count: 3 })).toBe('3 épisodes concernés');
  });
});
