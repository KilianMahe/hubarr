// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux gpu-dashboard (Vikunja #308) : API REST v1, formes relevées sur la
// version 0.2.1. Une carte NVIDIA en plein transcodage, dont la consommation
// n'est pas remontée (`null`, comme une GTX 1050 Ti). Clé exigée en
// `X-Api-Key` ; `/healthz` est public.
// `POST /gpu/__reset` remet l'état à zéro (aucun état modifiable).

import type { FastifyPluginAsync } from 'fastify';

export const GPU_KEY = 'e2e-gpu-dashboard-key-000';

const card = {
  id: '0000:09:00.0',
  vendor: 'nvidia',
  name: 'NVIDIA GeForce GTX 1050 Ti',
  driver: '550.127.05',
  utilization: 38,
  encoder: 24,
  decoder: 11,
  video: null,
  memory_used: 1_288_490_189,
  memory_total: 4_294_967_296,
  temperature: 57,
  power: null,
  power_limit: 75.0,
  fan_percent: 45,
  fan_rpm: null,
  clock_core: 1721,
  clock_memory: 3504,
};

export const gpuMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', () => ({ ok: true }));
  app.get('/healthz', () => ({ status: 'ok' }));
  await app.register(async (api) => {
    api.addHook('onRequest', async (request, reply) => {
      if (request.headers['x-api-key'] !== GPU_KEY)
        return reply.code(401).send({ detail: 'Session or API key (X-Api-Key header) required' });
    });
    api.get('/api/v1/version', () => ({ version: '0.2.1' }));
    api.get('/api/v1/gpus', () => ({ timestamp: Date.now() / 1000, gpus: [card], warnings: [] }));
  });
};
