// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux serveur ntfy : publication JSON (`POST /` avec le topic dans le corps),
// jeton `Bearer` exigé ; les messages reçus se relisent sur `GET /__messages`.

import type { FastifyPluginAsync } from 'fastify';

export const NTFY_TOKEN = 'tk_e2e_ntfy';

export interface NtfyReceived {
  topic: string;
  title?: string;
  message?: string;
  priority?: number;
  tags?: string[];
  click?: string;
}

export const ntfyMock: FastifyPluginAsync = async (app) => {
  let received: NtfyReceived[] = [];

  app.post('/__reset', async () => {
    received = [];
    return { ok: true };
  });
  app.get('/__messages', async () => received);

  app.post('/', async (request, reply) => {
    if (request.headers.authorization !== `Bearer ${NTFY_TOKEN}`) {
      return reply.code(401).send({ code: 40101, http: 401, error: 'unauthorized' });
    }
    const body = request.body as Partial<NtfyReceived> | null;
    if (typeof body?.topic !== 'string' || body.topic === '') {
      return reply.code(400).send({ code: 40001, http: 400, error: 'invalid request' });
    }
    received.push({ ...body, topic: body.topic });
    return { id: `m${received.length}`, time: Math.floor(Date.now() / 1000), event: 'message' };
  });
};
