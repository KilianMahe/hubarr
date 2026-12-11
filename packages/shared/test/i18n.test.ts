// SPDX-License-Identifier: AGPL-3.0-or-later
// Intégrité des catalogues de traductions (parité stricte de chaque langue
// avec l'anglais, ICU, pluriels) et rendu ICU.
import { TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { IntlMessageFormat } from 'intl-messageformat';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  IcuMessageCache,
  LOCALE_INFO,
  SUPPORTED_LOCALES,
  matchLocale,
  parseAcceptLanguage,
  preferredLocale,
  flattenMessages,
  loadMessages,
  type Locale,
} from '../src';

/** Noms des arguments ICU d'un message (`{count}`, `{count, plural, …}`…), balises comprises. */
function argumentNames(message: string, locale: string): string[] {
  const names = new Set<string>();
  const visit = (elements: readonly MessageFormatElement[]): void => {
    for (const element of elements) {
      // Hors texte et `#` d'un pluriel, chaque élément porte un nom d'argument.
      if (element.type !== TYPE.literal && element.type !== TYPE.pound) {
        names.add(element.value);
      }
      if ('options' in element) {
        for (const option of Object.values(element.options)) visit(option.value);
      }
      if ('children' in element) visit(element.children);
    }
  };
  visit(new IntlMessageFormat(message, locale, undefined, { ignoreTag: true }).getAst());
  return [...names].sort();
}

/**
 * Catégories de pluriel inconnues de la langue (`few` en français…) ou
 * `other` absent, pour chaque `plural` / `selectordinal` d'un message.
 */
function pluralProblems(message: string, locale: string): string[] {
  const problems: string[] = [];
  const visit = (elements: readonly MessageFormatElement[]): void => {
    for (const element of elements) {
      if (element.type === TYPE.plural) {
        const allowed = new Intl.PluralRules(locale, {
          type: element.pluralType,
        }).resolvedOptions().pluralCategories as readonly string[];
        const keys = Object.keys(element.options);
        if (!keys.includes('other')) problems.push(`${element.value}: other absent`);
        for (const key of keys) {
          if (!key.startsWith('=') && !allowed.includes(key)) {
            problems.push(`${element.value}: ${key}`);
          }
        }
      }
      if ('options' in element) {
        for (const option of Object.values(element.options)) visit(option.value);
      }
      if ('children' in element) visit(element.children);
    }
  };
  visit(new IntlMessageFormat(message, locale, undefined, { ignoreTag: true }).getAst());
  return problems;
}

/** Langues comparées à l'anglais, la référence. */
const TRANSLATIONS = SUPPORTED_LOCALES.filter((locale) => locale !== 'en');

const catalogs = new Map<Locale, Map<string, string>>();

beforeAll(async () => {
  for (const locale of SUPPORTED_LOCALES) {
    catalogs.set(locale, flattenMessages(await loadMessages(locale)));
  }
});

function catalog(locale: Locale): Map<string, string> {
  const found = catalogs.get(locale);
  if (!found) throw new Error(`catalogue ${locale} absent`);
  return found;
}

describe('catalogues de traductions', () => {
  it('chaque langue a son entrée dans LOCALE_INFO, nom natif compris', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(LOCALE_INFO[locale].nativeName, locale).not.toBe('');
    }
    expect(Object.keys(LOCALE_INFO).sort()).toEqual([...SUPPORTED_LOCALES].sort());
  });

  it.each(TRANSLATIONS)(
    '%s : exactement les clés de l’anglais (aucune manquante ni en trop)',
    (locale) => {
      const en = [...catalog('en').keys()].sort();
      expect(en.length).toBeGreaterThan(0);
      const keys = new Set(catalog(locale).keys());
      expect(
        en.filter((key) => !keys.has(key)),
        'clés manquantes',
      ).toEqual([]);
      expect([...keys].filter((key) => !catalog('en').has(key)).sort(), 'clés en trop').toEqual([]);
    },
  );

  it.each(TRANSLATIONS)('%s : aucun message vide', (locale) => {
    const empty = [...catalog(locale)].filter(([, message]) => message.trim() === '');
    const emptyInEnglish = new Set(
      [...catalog('en')].filter(([, message]) => message.trim() === '').map(([key]) => key),
    );
    expect(empty.map(([key]) => key).filter((key) => !emptyInEnglish.has(key))).toEqual([]);
  });

  it('gardent `yes` et `no` comme clés (YAML 1.2, comme Symfony)', () => {
    expect(catalog('fr').get('common.status.yes')).toBe('Oui');
    expect(catalog('fr').get('common.status.no')).toBe('Non');
    expect(catalog('en').get('calendar.months.full.11')).toBe('December');
  });

  it.each(SUPPORTED_LOCALES)('%s : chaque message est un ICU valide', (locale) => {
    const invalid: string[] = [];
    for (const [key, message] of catalog(locale)) {
      try {
        new IntlMessageFormat(message, locale, undefined, { ignoreTag: true });
      } catch {
        invalid.push(key);
      }
    }
    expect(invalid).toEqual([]);
  });

  it.each(TRANSLATIONS)('%s : mêmes arguments ICU que l’anglais', (locale) => {
    const mismatches: string[] = [];
    for (const [key, en] of catalog('en')) {
      const translated = catalog(locale).get(key) ?? '';
      if (argumentNames(en, 'en').join() !== argumentNames(translated, locale).join()) {
        mismatches.push(key);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it.each(SUPPORTED_LOCALES)('%s : pluriels conformes aux règles de la langue', (locale) => {
    const invalid: string[] = [];
    for (const [key, message] of catalog(locale)) {
      for (const problem of pluralProblems(message, locale)) invalid.push(`${key} (${problem})`);
    }
    expect(invalid).toEqual([]);
  });

  it('ne nomment plus Prismarr, hors du lien de crédit de la page À propos', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const named = [...catalog(locale)].filter(
        ([key, message]) => message.includes('Prismarr') && key !== 'about.credits.intro',
      );
      expect(named).toEqual([]);
      expect(catalog(locale).get('app.name')).toBe('Hubarr');
    }
  });
});

describe('choix de la langue', () => {
  it('rapproche une balise BCP 47 d’une langue prise en charge', () => {
    expect(matchLocale('fr')).toBe('fr');
    expect(matchLocale('fr-CA')).toBe('fr');
    expect(matchLocale('FR_be')).toBe('fr');
    expect(matchLocale('en-GB')).toBe('en');
    expect(matchLocale('es-MX')).toBe('es');
    expect(matchLocale('pt-PT')).toBe('pt-PT');
    expect(matchLocale('pt-pt')).toBe('pt-PT');
    // Seul le portugais européen est traduit : le brésilien s'en rapproche.
    expect(matchLocale('pt')).toBe('pt-PT');
    expect(matchLocale('pt-BR')).toBe('pt-PT');
    expect(matchLocale('xx')).toBeNull();
    expect(matchLocale('')).toBeNull();
  });

  it('prend la première langue prise en charge des préférences', () => {
    expect(preferredLocale(['xx-YY', 'fr-FR', 'en'])).toBe('fr');
    expect(preferredLocale(['xx'])).toBeNull();
    expect(preferredLocale([])).toBeNull();
  });

  it('lit un en-tête Accept-Language par poids décroissant', () => {
    expect(parseAcceptLanguage('en;q=0.5, fr-CA, *;q=0.1, de;q=0')).toEqual(['fr-CA', 'en']);
    expect(parseAcceptLanguage('xx, fr;q=0.8, en;q=0.8')).toEqual(['xx', 'fr', 'en']);
    expect(parseAcceptLanguage(undefined)).toEqual([]);
    expect(parseAcceptLanguage('')).toEqual([]);
  });
});

describe('IcuMessageCache', () => {
  it('applique les règles de pluriel de chaque langue', () => {
    const icu = new IcuMessageCache();
    const message = '{count, plural, =0 {aucun} one {# élément} other {# éléments}}';
    expect(icu.format(message, 'fr', { count: 0 })).toBe('aucun');
    // En français, 0 et 1 sont au singulier (hors `=0`) ; en anglais, seul 1 l'est.
    expect(icu.format('{count, plural, one {#} other {# s}}', 'fr', { count: 1.5 })).toBe('1,5');
    expect(icu.format('{count, plural, one {#} other {# s}}', 'en', { count: 1.5 })).toBe('1.5 s');
    expect(icu.format(message, 'fr', { count: 1234 })).toBe('1\u202f234 éléments'); // espace fine insécable, comme ICU
  });

  it('rend un message du catalogue avec ses valeurs', () => {
    const icu = new IcuMessageCache();
    const message = catalog('fr').get('profile.stats.watchlist_label') ?? '';
    expect(icu.format(message, 'fr', { count: 0 })).toBe('Aucun film/série dans ma liste');
    expect(icu.format(message, 'fr', { count: 3 })).toBe('3 films/séries dans ma liste');
  });

  it('traite les apostrophes comme ICU', () => {
    const icu = new IcuMessageCache();
    expect(icu.format("Hubarr isn't reachable", 'en')).toBe("Hubarr isn't reachable");
    expect(icu.format("l''instance {name}", 'fr', { name: 'A' })).toBe("l'instance A");
    expect(icu.format("'{literal}' {name}", 'fr', { name: 'A' })).toBe('{literal} A');
  });

  it('laisse les balises HTML en texte, arguments compris', () => {
    const icu = new IcuMessageCache();
    expect(
      icu.format('Use <em>Test</em> on <a href="{url}">{name}</a>', 'en', {
        url: '/x',
        name: 'Radarr',
      }),
    ).toBe('Use <em>Test</em> on <a href="/x">Radarr</a>');
  });

  it('compile chaque message une seule fois par langue', () => {
    const icu = new IcuMessageCache();
    expect(icu.compile('{n} a', 'fr')).toBe(icu.compile('{n} a', 'fr'));
    icu.compile('{n} a', 'en');
    expect(icu.size).toBe(2);
  });

  it('rend le message tel quel et signale l’erreur : valeur manquante ou syntaxe invalide', () => {
    const errors: string[] = [];
    const icu = new IcuMessageCache((_error, message, locale) =>
      errors.push(`${locale}:${message}`),
    );
    expect(icu.format('{count} films', 'fr')).toBe('{count} films');
    expect(icu.format('{count, plural, one {x}', 'en', { count: 1 })).toBe(
      '{count, plural, one {x}',
    );
    expect(errors).toEqual(['fr:{count} films', 'en:{count, plural, one {x}']);
  });
});
