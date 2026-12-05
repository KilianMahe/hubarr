// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification des utilisateurs des faux Emby et Jellyfin (lot 29) :
// `POST /Users/AuthenticateByName` (identifiant + mot de passe), fermeture de
// la session (`POST /Sessions/Logout`) et, pour Jellyfin, Quick Connect
// (`POST /QuickConnect/Initiate`, `GET /QuickConnect/Connect?Secret=`,
// `POST /Users/AuthenticateWithQuickConnect`). Ces routes n'attendent pas la
// clé d'API, seulement l'en-tête du client (`MediaBrowser Client=…`).
//
// Aide aux tests : `POST <préfixe>/__quick-connect/approve` `{ code, userId }`
// approuve une demande, comme le ferait une application Jellyfin connectée ;
// `GET <préfixe>/__auth/log` liste les connexions et fermetures reçues ;
// `POST <préfixe>/__reset` oublie les demandes et le journal.

import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';

export interface MockMediaUser {
  id: string;
  name: string;
  password: string;
  admin?: boolean;
  disabled?: boolean;
}

interface QuickConnectState {
  code: string;
  userId: string | null;
}

/** Chemins de l'authentification, servis sans clé d'API. */
const AUTH_PATHS = [
  '/Users/AuthenticateByName',
  '/Users/AuthenticateWithQuickConnect',
  '/Sessions/Logout',
  '/QuickConnect/Initiate',
  '/QuickConnect/Connect',
  '/__quick-connect/approve',
  '/__auth/log',
];

/** Requête d'authentification (servie sans clé d'API). */
export function isAuthRequest(url: string, base: string): boolean {
  const path = url.split('?')[0] ?? '';
  return AUTH_PATHS.some((suffix) => path.endsWith(`${base}${suffix}`));
}

/** Client annoncé dans l'en-tête d'autorisation (`MediaBrowser Client="…"`). */
function hasClientHeader(header: string | string[] | undefined): boolean {
  return typeof header === 'string' && /^MediaBrowser\s+.*Client="[^"]+"/i.test(header);
}

/**
 * Routes d'authentification sous `base` (`/emby` pour Emby, vide pour
 * Jellyfin) ; `header` : en-tête du client (`x-emby-authorization` ou
 * `authorization`).
 */
export function registerMediaAuth(
  app: FastifyInstance,
  options: { base: string; header: string; users: MockMediaUser[]; quickConnect: boolean },
): { reset: () => void } {
  const { base, header, users } = options;
  const requests = new Map<string, QuickConnectState>();
  const log: string[] = [];
  let issued = 0;

  const authResult = (user: MockMediaUser) => {
    const token = randomBytes(16).toString('hex');
    log.push(`login:${user.name}`);
    return {
      User: {
        Id: user.id,
        Name: user.name,
        Policy: { IsAdministrator: user.admin === true, IsDisabled: user.disabled === true },
      },
      AccessToken: token,
      ServerId: 'e2e',
    };
  };

  app.post<{ Body: { Username?: string; Pw?: string } }>(
    `${base}/Users/AuthenticateByName`,
    async (request, reply) => {
      if (!hasClientHeader(request.headers[header])) return reply.code(400).send('No client');
      const user = users.find(
        (candidate) => candidate.name.toLowerCase() === request.body.Username?.toLowerCase(),
      );
      if (user === undefined || user.disabled === true || user.password !== request.body.Pw)
        return reply.code(401).send('Invalid username or password entered.');
      return authResult(user);
    },
  );

  app.post(`${base}/Sessions/Logout`, async (_request, reply) => {
    log.push('logout');
    return reply.code(204).send();
  });

  app.get(`${base}/__auth/log`, async () => ({ log }));

  if (options.quickConnect) {
    app.post(`${base}/QuickConnect/Initiate`, async (request, reply) => {
      if (!hasClientHeader(request.headers[header])) return reply.code(400).send('No client');
      const secret = randomBytes(32).toString('hex');
      const code = String(314159 + issued);
      issued += 1;
      requests.set(secret, { code, userId: null });
      return { Secret: secret, Code: code, Authenticated: false, DateAdded: new Date() };
    });

    app.get<{ Querystring: { Secret?: string } }>(
      `${base}/QuickConnect/Connect`,
      async (request, reply) => {
        const state = requests.get(request.query.Secret ?? '');
        if (state === undefined) return reply.code(404).send('Unknown secret');
        return {
          Secret: request.query.Secret,
          Code: state.code,
          Authenticated: state.userId !== null,
        };
      },
    );

    app.post<{ Body: { Secret?: string } }>(
      `${base}/Users/AuthenticateWithQuickConnect`,
      async (request, reply) => {
        const secret = request.body.Secret ?? '';
        const state = requests.get(secret);
        const user = users.find((candidate) => candidate.id === state?.userId);
        if (state === undefined || user === undefined)
          return reply.code(400).send('Unknown quick connect secret');
        requests.delete(secret);
        return authResult(user);
      },
    );

    app.post<{ Body: { code?: string; userId?: string } }>(
      `${base}/__quick-connect/approve`,
      async (request, reply) => {
        const state = [...requests.values()].find((item) => item.code === request.body.code);
        if (state === undefined) return reply.code(404).send({ ok: false });
        state.userId = request.body.userId ?? null;
        return { ok: true };
      },
    );
  }

  return {
    reset: () => {
      requests.clear();
      log.length = 0;
    },
  };
}
