// SPDX-License-Identifier: AGPL-3.0-or-later
// Noms de langue dans la langue de l'interface (section Langues des paramètres).

import { describe, expect, it } from 'vitest';
import { arrLanguageName, languageNameFromCode } from '../src/app/language-names';

const translate = (key: string) => `«${key}»`;

describe('noms de langue', () => {
  it('code → nom dans la langue de l’interface, majuscule initiale', () => {
    expect(languageNameFromCode('fr', 'fr')).toBe('Français');
    expect(languageNameFromCode('fr', 'en')).toBe('French');
    expect(languageNameFromCode('en', 'fr')).toBe('Anglais');
    expect(languageNameFromCode('pt-BR', 'fr')).toMatch(/^Portugais/);
    expect(languageNameFromCode('xx-invalid-!!', 'fr')).toBeNull();
  });

  it('noms anglais de Radarr et Sonarr traduits, spéciaux et inconnus', () => {
    expect(arrLanguageName('French', 'fr', translate)).toBe('Français');
    expect(arrLanguageName('English', 'fr', translate)).toBe('Anglais');
    expect(arrLanguageName('French', 'en', translate)).toBe('French');
    expect(arrLanguageName('Spanish (Latino)', 'fr', translate)).toMatch(/^Espagnol/);
    expect(arrLanguageName('Original', 'fr', translate)).toBe('«admin.languages.special.original»');
    expect(arrLanguageName('Klingon', 'fr', translate)).toBe('Klingon');
  });
});
