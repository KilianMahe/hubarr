// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux plex.tv (`HUBARR_PLEX_TV_URL` pendant les E2E, lot 7) : propriétaire
// (jeton du faux serveur Plex), utilisateurs partagés (`/api/users` en XML),
// flux PIN autorisé aussitôt au nom du compte choisi par
// `POST /__login-as { id }` (Carol par défaut), serveurs joignables, page
// d'autorisation et avatars. Le propriétaire (`__login-as { id: 1 }`) possède
// le faux serveur Plex : configuration du service par le compte Plex (lot 7.4).
// Partages du faux serveur (`/api/servers/<id>/shared_servers`, XML) : jeton
// de chaque utilisateur partagé, pour le suivi de lecture (lot 8.2).

import type { FastifyPluginAsync } from 'fastify';
import { PLEX_MACHINE_ID, PLEX_TOKEN, plexShareToken } from '../activity/routes';

interface Account {
  id: number;
  username: string;
  title: string;
  email: string;
  thumb: string;
  /** A accès au faux serveur Plex. */
  shared: boolean;
}

const ACCOUNTS: Account[] = [
  {
    id: 1,
    username: 'e2e-owner',
    title: 'Propriétaire',
    email: 'owner@plex.test',
    thumb: '',
    shared: true,
  },
  {
    id: 101,
    username: 'carol',
    title: 'Carol',
    email: 'carol@plex.test',
    thumb: 'carol',
    shared: true,
  },
  { id: 102, username: 'dave', title: 'Dave', email: '', thumb: '', shared: true },
  { id: 103, username: 'erin', title: 'Erin', email: 'erin@plex.test', thumb: '', shared: false },
];
const OWNER_ID = 1;

/** PNG 1 × 1. */
const AVATAR = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export const plexTvMock: FastifyPluginAsync = async (app) => {
  let loginAs = 101;
  let pins = 0;

  const origin = (host: string | undefined) => `http://${host ?? 'e2e-mocks:7171'}/plextv`;
  const accountJson = (account: Account, host: string | undefined) => ({
    id: account.id,
    uuid: `uuid-${String(account.id)}`,
    username: account.username,
    title: account.title,
    email: account.email,
    thumb: account.thumb === '' ? '' : `${origin(host)}/users/${account.thumb}/avatar`,
  });
  const byToken = (token: unknown): Account | undefined => {
    if (token === PLEX_TOKEN) return ACCOUNTS.find((a) => a.id === OWNER_ID);
    const match = typeof token === 'string' ? /^user-(\d+)$/.exec(token) : null;
    return match ? ACCOUNTS.find((a) => a.id === Number(match[1])) : undefined;
  };

  app.post('/__reset', async () => {
    loginAs = 101;
    return { ok: true };
  });
  app.post<{ Body: { id: number } }>('/__login-as', async (request) => {
    loginAs = request.body.id;
    return { ok: true };
  });

  app.post('/api/v2/pins', async () => {
    pins += 1;
    return { id: pins, code: `E2E${String(pins)}`, expiresIn: 900 };
  });
  // Autorisé aussitôt : la page d'autorisation n'a rien à faire.
  app.get<{ Params: { id: string } }>('/api/v2/pins/:id', async (request) => ({
    id: Number(request.params.id),
    authToken: `user-${String(loginAs)}`,
  }));
  app.get('/api/v2/user', async (request, reply) => {
    const account = byToken(request.headers['x-plex-token']);
    if (account === undefined) return reply.code(401).send({ error: 'Unauthorized' });
    return accountJson(account, request.headers.host);
  });
  app.get('/api/v2/resources', async (request, reply) => {
    const account = byToken(request.headers['x-plex-token']);
    if (account === undefined) return reply.code(401).send({ error: 'Unauthorized' });
    // Le propriétaire possède le faux serveur Plex (jeton et adresses, lot 7.4)
    // et voit en plus un serveur seulement partagé avec lui.
    const owned = account.id === OWNER_ID;
    const plexUrl = `http://${request.headers.host ?? 'e2e-mocks:7171'}/plex`;
    return [
      { name: 'Téléphone', clientIdentifier: 'player-e2e', provides: 'client,player' },
      ...(account.shared
        ? [
            {
              name: 'Plex E2E',
              clientIdentifier: PLEX_MACHINE_ID,
              provides: 'server',
              owned,
              ...(owned
                ? {
                    accessToken: PLEX_TOKEN,
                    connections: [
                      { uri: 'https://e2e-relay.plex.direct:8443', local: false, relay: true },
                      { uri: plexUrl, local: true, relay: false },
                    ],
                  }
                : {}),
            },
          ]
        : []),
      ...(owned
        ? [
            {
              name: 'Serveur d’un ami',
              clientIdentifier: 'friend-e2e',
              provides: 'server',
              owned: false,
              accessToken: 'shared-e2e',
              connections: [],
            },
          ]
        : []),
    ];
  });
  app.get('/api/users', async (request, reply) => {
    if (request.headers['x-plex-token'] !== PLEX_TOKEN) return reply.code(401).send('Unauthorized');
    const users = ACCOUNTS.filter((a) => a.id !== OWNER_ID).map((account) => {
      const json = accountJson(account, request.headers.host);
      const machine = account.shared ? PLEX_MACHINE_ID : 'autre-serveur';
      return `<User id="${String(json.id)}" title="${escape(json.title)}" username="${escape(json.username)}" email="${escape(json.email)}" thumb="${escape(json.thumb)}"><Server machineIdentifier="${machine}" name="Serveur"/></User>`;
    });
    return reply
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?><MediaContainer size="${String(users.length)}">${users.join('')}</MediaContainer>`,
      );
  });
  app.get<{ Params: { machine: string } }>(
    '/api/servers/:machine/shared_servers',
    async (request, reply) => {
      if (request.headers['x-plex-token'] !== PLEX_TOKEN)
        return reply.code(401).send('Unauthorized');
      const shared =
        request.params.machine === PLEX_MACHINE_ID
          ? ACCOUNTS.filter((a) => a.id !== OWNER_ID && a.shared)
          : [];
      const rows = shared.map(
        (account) =>
          `<SharedServer id="${String(account.id)}" username="${escape(account.username)}" email="${escape(account.email)}" userID="${String(account.id)}" accessToken="${plexShareToken(account.id)}" name="Plex E2E" owned="0"/>`,
      );
      return reply
        .type('application/xml')
        .send(
          `<?xml version="1.0" encoding="UTF-8"?><MediaContainer machineIdentifier="${PLEX_MACHINE_ID}" size="${String(rows.length)}">${rows.join('')}</MediaContainer>`,
        );
    },
  );
  app.get('/auth', async (_request, reply) =>
    reply.type('text/html').send('<!doctype html><title>Plex</title><p>Plex E2E</p>'),
  );
  app.get('/users/:name/avatar', async (_request, reply) => reply.type('image/png').send(AVATAR));
};
