// SPDX-License-Identifier: AGPL-3.0-or-later
// Signal d'abandon d'une requête par le navigateur (#624).

import { EventEmitter } from 'node:events';
import type { FastifyReply } from 'fastify';
import { describe, expect, it } from 'vitest';
import { clientSignal } from '../../src/http/abort';

function fakeReply(): { reply: FastifyReply; raw: EventEmitter & { writableFinished: boolean } } {
  const raw = Object.assign(new EventEmitter(), { writableFinished: false });
  return { reply: { raw } as unknown as FastifyReply, raw };
}

describe('clientSignal', () => {
  it('connexion fermée avant la réponse : signal déclenché', () => {
    const { reply, raw } = fakeReply();
    const signal = clientSignal(reply);
    expect(signal.aborted).toBe(false);
    raw.emit('close');
    expect(signal.aborted).toBe(true);
  });

  it('réponse envoyée en entier : pas d’abandon à la fermeture', () => {
    const { reply, raw } = fakeReply();
    const signal = clientSignal(reply);
    raw.writableFinished = true;
    raw.emit('close');
    expect(signal.aborted).toBe(false);
  });
});
