// SPDX-License-Identifier: AGPL-3.0-or-later
// Taille d'un widget de l'accueil (lot 6) : case compacte (rendus compacts du
// lot 6B) et case d'une rangée (widgets de liste réduits à l'essentiel).

import { describe, expect, it } from 'vitest';
import {
  isCompact,
  isMobileSmall,
  isOneRow,
  type WidgetSize,
} from '../src/features/dashboard/widget-size';

const pc = (h: number): WidgetSize => ({ w: 6, h, m: 'l', mobile: false });
const mobile = (m: WidgetSize['m']): WidgetSize => ({ w: 6, h: 3, m, mobile: true });

describe('taille d’un widget', () => {
  it('compacte : une rangée sur PC, S sur mobile', () => {
    expect(isCompact(pc(1))).toBe(true);
    expect(isCompact(pc(2))).toBe(false);
    expect(isCompact(mobile('s'))).toBe(true);
    expect(isCompact(mobile('m'))).toBe(false);
    expect(isCompact(null)).toBe(false);
  });

  it('une rangée : une rangée sur PC, S ou M sur mobile', () => {
    expect(isOneRow(pc(1))).toBe(true);
    expect(isOneRow(pc(3))).toBe(false);
    expect(isOneRow(mobile('s'))).toBe(true);
    expect(isOneRow(mobile('m'))).toBe(true);
    expect(isOneRow(mobile('l'))).toBe(false);
    expect(isOneRow(null)).toBe(false);
  });

  it('S sur mobile seulement', () => {
    expect(isMobileSmall(mobile('s'))).toBe(true);
    expect(isMobileSmall(mobile('m'))).toBe(false);
    expect(isMobileSmall(pc(1))).toBe(false);
    expect(isMobileSmall(null)).toBe(false);
  });
});
