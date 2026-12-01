// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux canaux de notification (lot 14) :
// - Discord : webhook `POST /discord/api/webhooks/:id/:token`, jeton exigé,
//   répond 204 comme Discord ;
// - Pushover : `POST /pushover/1/messages.json`, jeton d'application et clé
//   utilisateur exigés (400 `{"token":"invalid"}` sinon, comme Pushover) ;
// - webhook générique : `POST /webhook/in`, corps brut et en-têtes gardés (la
//   signature se vérifie dans le test, qui lit le secret dans l'interface).
// Les messages reçus se relisent sur `GET /<canal>/__messages`.

import type { FastifyPluginAsync } from 'fastify';

export const DISCORD_WEBHOOK_PATH = '/api/webhooks/42/e2e-discord-token';
export const PUSHOVER_APP_TOKEN = 'azGDORePK8gMaC0QOYAMyEEuzJnyUi';
export const PUSHOVER_USER_KEY = 'uQiRzpo4DXghDmr9QzzfQu27cmVRsG';

export interface WebhookReceived {
  headers: Record<string, string>;
  raw: string;
}

/** Relecture et remise à zéro des messages reçus. */
function inbox<T>(app: Parameters<FastifyPluginAsync>[0]): T[] {
  const received: T[] = [];
  app.post('/__reset', async () => {
    received.length = 0;
    return { ok: true };
  });
  app.get('/__messages', async () => received);
  return received;
}

export const discordMock: FastifyPluginAsync = async (app) => {
  const received = inbox<unknown>(app);
  app.post<{ Params: { id: string; token: string } }>(
    '/api/webhooks/:id/:token',
    async (request, reply) => {
      if (`/api/webhooks/${request.params.id}/${request.params.token}` !== DISCORD_WEBHOOK_PATH) {
        return reply.code(401).send({ message: 'Invalid Webhook Token', code: 50027 });
      }
      received.push(request.body);
      return reply.code(204).send();
    },
  );
};

export const pushoverMock: FastifyPluginAsync = async (app) => {
  const received = inbox<Record<string, unknown>>(app);
  app.post('/1/messages.json', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (body.token !== PUSHOVER_APP_TOKEN) {
      return reply
        .code(400)
        .send({ token: 'invalid', errors: ['application token is invalid'], status: 0 });
    }
    if (body.user !== PUSHOVER_USER_KEY) {
      return reply
        .code(400)
        .send({ user: 'invalid', errors: ['user identifier is not valid'], status: 0 });
    }
    received.push(body);
    return { status: 1, request: `r${received.length}` };
  });
};

export const webhookMock: FastifyPluginAsync = async (app) => {
  const received = inbox<WebhookReceived>(app);
  // Corps brut : la signature porte sur les octets reçus, pas sur un JSON relu.
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_request, body, done) => {
    done(null, body);
  });
  app.post('/in', async (request) => {
    received.push({
      headers: request.headers as Record<string, string>,
      raw: typeof request.body === 'string' ? request.body : '',
    });
    return { ok: true };
  });
};

export interface WebPushReceived {
  /** Identifiant de l'abonnement (dernier segment de l'adresse de push). */
  id: string;
  headers: Record<string, string>;
  /** Taille du corps chiffré, en octets. */
  size: number;
}

/**
 * Faux service de push (lot 14.2) : `POST /webpush/:id` reçoit un message
 * chiffré (`aes128gcm`) avec un jeton VAPID ; l'abonnement `expired` répond
 * 410 comme un navigateur désabonné. Le contenu reste chiffré : le test vérifie
 * la réception, le déchiffrement est couvert par les tests du serveur.
 */
export const webPushMock: FastifyPluginAsync = async (app) => {
  const received = inbox<WebPushReceived>(app);
  app.addContentTypeParser(
    'application/octet-stream',
    { parseAs: 'buffer' },
    (_request, body, done) => {
      done(null, body);
    },
  );
  app.post<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const headers = request.headers as Record<string, string>;
    if (
      !headers.authorization?.startsWith('vapid t=') ||
      headers['content-encoding'] !== 'aes128gcm'
    ) {
      return reply.code(400).send();
    }
    if (request.params.id === 'expired') return reply.code(410).send();
    received.push({
      id: request.params.id,
      headers,
      size: Buffer.isBuffer(request.body) ? request.body.length : 0,
    });
    return reply.code(201).send();
  });
};
