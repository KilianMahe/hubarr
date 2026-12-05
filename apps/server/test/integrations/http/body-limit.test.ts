// SPDX-License-Identifier: AGPL-3.0-or-later
// Lecture plafonnée des réponses des services (#250).

import { describe, expect, it } from 'vitest';
import {
  BodyTooLargeError,
  readCapped,
  readCappedText,
  type ReadableBody,
} from '../../../src/integrations/http/body-limit';

/** Flux découpé sans fin (`Transfer-Encoding: chunked`) : compte ce qui a été lu. */
function endless(chunkSize: number): ReadableBody & { read: number; destroyed: boolean } {
  const state = {
    read: 0,
    destroyed: false,
    destroy() {
      state.destroyed = true;
    },
    async *[Symbol.asyncIterator]() {
      while (!state.destroyed) {
        state.read += chunkSize;
        yield new Uint8Array(chunkSize);
        await Promise.resolve();
      }
    },
  };
  return state;
}

describe('readCapped', () => {
  it('réponse découpée au-delà du plafond : arrêtée sans tout lire', async () => {
    const body = endless(1024);
    await expect(readCapped(body, 10 * 1024)).rejects.toBeInstanceOf(BodyTooLargeError);
    expect(body.destroyed).toBe(true);
    expect(body.read).toBeLessThanOrEqual(11 * 1024);
  });

  it('content-length annoncé trop grand : refusé avant lecture', async () => {
    const body = endless(1024);
    await expect(readCapped(body, 1024, '999999999')).rejects.toBeInstanceOf(BodyTooLargeError);
    expect(body.read).toBe(0);
  });

  it('corps sous le plafond : lu en entier', async () => {
    async function* parts() {
      yield 'héllo ';
      yield new TextEncoder().encode('monde');
    }
    expect(await readCappedText(parts(), 64)).toBe('héllo monde');
  });
});
