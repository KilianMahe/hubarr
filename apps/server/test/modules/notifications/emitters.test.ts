// SPDX-License-Identifier: AGPL-3.0-or-later
// Garde-fou (#356) : chaque type du catalogue `NOTIFICATION_EVENTS` a au moins
// un émetteur dans le serveur (`notifications.emit('<événement>'`). Un type
// ajouté sans émetteur ne serait jamais reçu par les canaux qui le cochent.

import { NOTIFICATION_EVENTS } from '@hubarr/shared';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '../../../src');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith('.ts') ? [readFileSync(path, 'utf8')] : [];
  });
}

describe('émetteurs des notifications', () => {
  it('chaque événement du catalogue est émis quelque part', () => {
    const emitted = new Set<string>();
    for (const text of sources(SRC)) {
      for (const match of text.matchAll(/notifications\.emit\(\s*'([a-z_]+)'/g)) {
        if (match[1] !== undefined) emitted.add(match[1]);
      }
    }
    expect(NOTIFICATION_EVENTS.filter((event) => !emitted.has(event))).toEqual([]);
  });
});
