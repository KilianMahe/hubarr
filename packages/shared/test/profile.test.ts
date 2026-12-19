// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  DEFAULT_USER_PREFERENCES,
  dockSchema,
  parseUserPreferences,
  sidebarLayoutSchema,
  profileUpdateRequestSchema,
  userPreferencesRequestSchema,
} from '../src';

function messages(input: unknown): string[] {
  const result = profileUpdateRequestSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.message).sort();
}

describe('contrats du profil', () => {
  it('reprend les limites d’avatar de l’original', () => {
    expect(AVATAR_MAX_BYTES).toBe(2_000_000);
    expect(AVATAR_MIME_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  });

  it('accepte un nom seul, sans changement de mot de passe', () => {
    expect(profileUpdateRequestSchema.parse({ displayName: '  Joshua  ' })).toEqual({
      displayName: 'Joshua',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    expect(profileUpdateRequestSchema.parse({})).toMatchObject({ displayName: '' });
  });

  it('exige le mot de passe actuel dès qu’un champ de mot de passe est rempli', () => {
    expect(messages({ newPassword: 'new-password', confirmPassword: 'new-password' })).toEqual([
      'flash.password.current_wrong',
    ]);
  });

  it('signale ensemble longueur et confirmation', () => {
    expect(
      messages({ currentPassword: 'x', newPassword: 'short', confirmPassword: 'other' }),
    ).toEqual(['flash.password.mismatch', 'flash.password.too_short']);
  });

  it('refuse un nom de plus de 100 caractères', () => {
    expect(profileUpdateRequestSchema.safeParse({ displayName: 'a'.repeat(101) }).success).toBe(
      false,
    );
  });
});

describe('dock du compte (lot 4B)', () => {
  it('par défaut : le dock d’avant le réglage', () => {
    expect(DEFAULT_USER_PREFERENCES.dock).toEqual(['home', 'films', 'series', 'calendar']);
    expect(parseUserPreferences(null).dock).toEqual(['home', 'films', 'series', 'calendar']);
  });

  it('au plus quatre entrées connues, sans doublon ; vide permis (Plus seul)', () => {
    expect(dockSchema.safeParse([]).success).toBe(true);
    expect(dockSchema.safeParse(['downloads', 'home', 'activity', 'requests']).success).toBe(true);
    expect(dockSchema.safeParse(['home', 'films', 'series', 'calendar', 'discover']).success).toBe(
      false,
    );
    expect(dockSchema.safeParse(['home', 'home']).success).toBe(false);
    expect(dockSchema.safeParse(['more']).success).toBe(false);
  });

  it('lecture tolérante : entrées inconnues et doublons écartés, quatre gardées', () => {
    const read = (dock: unknown) => parseUserPreferences({ dock }).dock;
    expect(read(['downloads', 'jukebox', 'downloads', 'home'])).toEqual(['downloads', 'home']);
    expect(read(['home', 'films', 'series', 'calendar', 'discover'])).toEqual([
      'home',
      'films',
      'series',
      'calendar',
    ]);
    expect(read([])).toEqual([]);
    expect(read('home')).toEqual(DEFAULT_USER_PREFERENCES.dock);
  });

  it('enregistrement : le dock est facultatif', () => {
    const { dock: _dock, ...rest } = DEFAULT_USER_PREFERENCES;
    expect(userPreferencesRequestSchema.safeParse(rest).success).toBe(true);
  });
});

describe('sorties de « Cette semaine » (#381)', () => {
  it('toutes par défaut, valeur inconnue ramenée au défaut', () => {
    expect(DEFAULT_USER_PREFERENCES.upcomingScope).toBe('all');
    expect(parseUserPreferences({ upcomingScope: 'mine' }).upcomingScope).toBe('mine');
    expect(parseUserPreferences({ upcomingScope: 'friends' }).upcomingScope).toBe('all');
  });

  it('enregistrement : facultatif (onglet d’une version antérieure)', () => {
    const { upcomingScope: _scope, ...rest } = DEFAULT_USER_PREFERENCES;
    expect(userPreferencesRequestSchema.safeParse(rest).success).toBe(true);
  });
});

describe('modes des bibliothèques de livres (#558)', () => {
  it('auto par défaut ; étagère ou valeur inconnue ramenée au défaut', () => {
    expect(DEFAULT_USER_PREFERENCES.chaptarrView).toBe('auto');
    expect(DEFAULT_USER_PREFERENCES.bookorbitView).toBe('auto');
    expect(DEFAULT_USER_PREFERENCES.audiobookshelfView).toBe('auto');
    expect(DEFAULT_USER_PREFERENCES.audibleView).toBe('auto');
    const prefs = parseUserPreferences({
      chaptarrView: 'wall',
      bookorbitView: 'shelf',
      audiobookshelfView: 'extended',
      audibleView: 'table',
    });
    expect(prefs).toMatchObject({
      chaptarrView: 'wall',
      bookorbitView: 'auto',
      audiobookshelfView: 'extended',
      audibleView: 'table',
    });
  });

  it('enregistrement : facultatifs (onglet d’une version antérieure)', () => {
    const {
      chaptarrView: _chaptarr,
      bookorbitView: _bookorbit,
      audiobookshelfView: _audiobookshelf,
      audibleView: _audible,
      ...rest
    } = DEFAULT_USER_PREFERENCES;
    expect(userPreferencesRequestSchema.safeParse(rest).success).toBe(true);
  });
});

describe('menu PC du compte (#408)', () => {
  it('par défaut : listes vides (ordre par défaut, tout visible)', () => {
    expect(DEFAULT_USER_PREFERENCES.sidebar).toEqual({
      sectionOrder: [],
      hiddenSections: [],
      itemOrder: [],
      hiddenItems: [],
    });
  });

  it('lecture tolérante : valeurs invalides et doublons écartés, liste par liste', () => {
    const parsed = parseUserPreferences({
      sidebar: {
        sectionOrder: ['pipeline', 'explore', 'pipeline', 'library'],
        hiddenSections: 'library',
        itemOrder: ['radarr', 'Radarr!', 42, 'radarr', 'sidebar.nav.home'],
        hiddenItems: ['radarr:films-4k'],
      },
    }).sidebar;
    expect(parsed).toEqual({
      sectionOrder: ['pipeline', 'library'],
      hiddenSections: [],
      itemOrder: ['radarr', 'sidebar.nav.home'],
      hiddenItems: ['radarr:films-4k'],
    });
    expect(parseUserPreferences({ sidebar: 'x' }).sidebar).toEqual(
      DEFAULT_USER_PREFERENCES.sidebar,
    );
  });

  it('enregistrement : facultatif ; section inconnue ou doublon refusés', () => {
    const { sidebar: _sidebar, ...rest } = DEFAULT_USER_PREFERENCES;
    expect(userPreferencesRequestSchema.safeParse(rest).success).toBe(true);
    const base = DEFAULT_USER_PREFERENCES.sidebar;
    expect(sidebarLayoutSchema.safeParse({ ...base, sectionOrder: ['head'] }).success).toBe(false);
    expect(sidebarLayoutSchema.safeParse({ ...base, hiddenItems: ['a', 'a'] }).success).toBe(false);
    expect(sidebarLayoutSchema.safeParse({ ...base, itemOrder: ['<b>'] }).success).toBe(false);
  });
});
