// SPDX-License-Identifier: AGPL-3.0-or-later
// Affichage optimiste des cases liées au serveur (#480) : valeur demandée
// affichée pendant la requête, état du serveur au retour, succès ou échec.

import { describe, expect, it } from 'vitest';
import { flushPromises } from '@vue/test-utils';

import { useOptimisticToggle } from '../src/app/optimistic-toggle';

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((ok, ko) => {
    resolve = ok;
    reject = ko;
  });
  return { promise, resolve, reject };
}

describe('useOptimisticToggle', () => {
  it('affiche la valeur du serveur sans requête en cours', () => {
    const toggle = useOptimisticToggle<string>();
    expect(toggle.value('a', true)).toBe(true);
    expect(toggle.value('a', false)).toBe(false);
    expect(toggle.isPending('a')).toBe(false);
  });

  it('affiche la valeur demandée dès le clic puis rend la main au serveur au succès', async () => {
    const toggle = useOptimisticToggle<string>();
    const request = deferred();
    toggle.run('a', true, () => request.promise);
    expect(toggle.value('a', false)).toBe(true);
    expect(toggle.isPending('a')).toBe(true);
    expect(toggle.value('b', false)).toBe(false);
    request.resolve();
    await flushPromises();
    expect(toggle.isPending('a')).toBe(false);
    expect(toggle.value('a', true)).toBe(true);
  });

  it("revient à l'état du serveur en cas d'échec, sans laisser filer l'erreur", async () => {
    const toggle = useOptimisticToggle<number>();
    const request = deferred();
    toggle.run(1, true, () => request.promise);
    request.reject(new Error('boom'));
    await flushPromises();
    expect(toggle.isPending(1)).toBe(false);
    expect(toggle.value(1, false)).toBe(false);
  });

  it('garde la dernière demande sur une même case jusqu’à son propre retour', async () => {
    const toggle = useOptimisticToggle<string>();
    const first = deferred();
    const second = deferred();
    toggle.run('a', true, () => first.promise);
    toggle.run('a', false, () => second.promise);
    first.resolve();
    await flushPromises();
    expect(toggle.value('a', true)).toBe(false);
    second.resolve();
    await flushPromises();
    expect(toggle.value('a', true)).toBe(true);
  });
});
