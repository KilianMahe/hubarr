// SPDX-License-Identifier: AGPL-3.0-or-later
// Compteurs de navigation (`app/nav-badges.ts`, design/cinema/DESIGN.md §3) :
// pilules de la barre latérale et de la page Plus, titre de section
// « Bibliothèque(s) » selon le nombre d'entrées.
import { beforeAll, describe, expect, it } from 'vitest';
import { speedParts } from '../src/app/download-speed';
import { cappedCount } from '../src/app/nav-badges';
import { i18n, setLocale } from '../src/app/plugins/i18n';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('fr');
});

describe('compteurs de navigation', () => {
  it('compteur plafonné à 99+', () => {
    expect(cappedCount(0)).toBe('0');
    expect(cappedCount(99)).toBe('99');
    expect(cappedCount(100)).toBe('99+');
  });

  it('débit en Mo/s : une décimale sous 10, aucune au-delà', () => {
    const badge = (bytes: number) => {
      const parts = speedParts(bytes);
      return t('sidebar.speed_badge', {
        value: parts.value.toLocaleString('fr', {
          minimumFractionDigits: parts.digits,
          maximumFractionDigits: parts.digits,
        }),
        unit: parts.unit || 'none',
      });
    };
    expect(badge(21.8 * 1024 ** 2)).toBe('↓ 22 Mo/s');
    expect(badge(4 * 1024 ** 2)).toBe('↓ 4,0 Mo/s');
    expect(badge(512 * 1024)).toBe('↓ 512 Ko/s');
    expect(badge(900)).toBe('↓ 900 o/s');
  });

  it('titre de section : Bibliothèque, ou Bibliothèques pour plusieurs entrées', () => {
    expect(t('sidebar.section.library', { count: 1 })).toBe('Bibliothèque');
    expect(t('sidebar.section.library', { count: 3 })).toBe('Bibliothèques');
  });
});
