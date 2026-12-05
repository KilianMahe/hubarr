// SPDX-License-Identifier: AGPL-3.0-or-later
// Journal d'activité (lot 11) : enregistrement centralisé des mutations.
//
// Chaque requête `POST`/`PUT`/`PATCH`/`DELETE` d'un compte connecté laisse une
// entrée une fois la réponse envoyée, réussie ou non. La route décrit son
// action par `config.audit` :
// - `{ action, fields?, target? }` : action du catalogue (`AUDIT_ACTIONS`),
//   champs du corps consignés (liste blanche : jamais le corps brut, donc jamais
//   un mot de passe ou une clé), cible tirée de la requête validée ;
// - `false` : rien à consigner (disposition de l'accueil, test de connexion…) ;
// - absent : action `other`, avec la méthode et le chemin déclaré de la route.
// Un gestionnaire peut préciser la cible (`auditTarget`, titre lu chez le
// service), l'auteur (`auditActor`, connexion réussie) ou des détails.
//
// Les paramètres du chemin (sauf le slug, déjà rendu par l'instance) sont
// consignés tels quels. Les tentatives anonymes ne sont consignées que pour les
// actions `auth.*` (échecs de connexion) ; une route inconnue (404) jamais.

import type { AuditAction, AuditActorRole } from '@hubarr/shared';
import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { toApiError } from '../http/errors';
import { AuditLog, clip } from '../modules/audit/log';

export interface AuditTarget {
  id?: string | number | null;
  label?: string | null;
  /** Service et instance (nom affiché) quand la route n'en déclare pas. */
  service?: string | null;
  instance?: string | null;
}

export interface AuditSpec {
  action: AuditAction;
  /** Champs du corps consignés (premier niveau). */
  fields?: readonly string[];
  /** Cible tirée de la requête (corps et paramètres validés). */
  target?: (request: FastifyRequest) => AuditTarget | null;
}

interface AuditActor {
  userId: number | null;
  actor: string;
  role: AuditActorRole;
}

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Action consignée au journal d'activité (voir `plugins/audit.ts`). */
    audit?: AuditSpec | false;
  }
  interface FastifyInstance {
    /** Journal d'activité (Paramètres › Journal d'activité). */
    audit: AuditLog;
  }
}

const MUTATIONS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
/** Connexions journalisées même sans acteur (échec d'identification). */
const LOGIN_ACTIONS = new Set<AuditAction>([
  'auth.login',
  'auth.plex_login',
  'auth.emby_login',
  'auth.jellyfin_login',
  'auth.oidc_login',
]);
/** Paramètres du chemin désignant la cible, par ordre de préférence. */
const TARGET_PARAMS = ['id', 'hash', 'queueId', 'fileId', 'seriesId', 'radarrId', 'service'];
const MAX_ARRAY = 20;

interface State {
  action?: AuditAction;
  skip?: boolean;
  actor?: AuditActor | null;
  target?: AuditTarget;
  details?: Record<string, unknown>;
  errorCode?: string;
}
const states = new WeakMap<FastifyRequest, State>();

function stateOf(request: FastifyRequest): State {
  let state = states.get(request);
  if (state === undefined) {
    state = {};
    states.set(request, state);
  }
  return state;
}

/**
 * Action par défaut des mutations d'un module (enregistrées après l'appel), selon
 * le chemin déclaré : `undefined` laisse `other`. Une route qui déclare sa
 * propre action la garde.
 */
export function auditModule(
  instance: FastifyInstance,
  decide: (url: string) => AuditSpec | false | undefined,
): void {
  instance.addHook('onRoute', (route) => {
    if (route.config?.audit !== undefined) return;
    const methods = [route.method].flat();
    if (!methods.some((method) => MUTATIONS.has(method))) return;
    const spec = decide(route.url);
    if (spec !== undefined) route.config = { ...route.config, audit: spec };
  });
}

/** Précise la cible de l'entrée (titre lu chez le service, nom d'un compte…). */
export function auditTarget(request: FastifyRequest, target: AuditTarget): void {
  const state = stateOf(request);
  state.target = { ...state.target, ...target };
}

/** Auteur de l'action quand la requête n'en a pas encore (connexion réussie). */
export function auditActor(
  request: FastifyRequest,
  user: { id: number; displayName: string; role: 'admin' | 'user' },
): void {
  stateOf(request).actor = { userId: user.id, actor: user.displayName, role: user.role };
}

/** Remplace l'action déclarée par la route (changement de mot de passe du profil). */
export function auditAction(request: FastifyRequest, action: AuditAction): void {
  stateOf(request).action = action;
}

/** N'enregistre pas cette requête (sondage sans résultat, par exemple). */
export function auditSkip(request: FastifyRequest): void {
  stateOf(request).skip = true;
}

/** Détails supplémentaires (valeurs simples, jamais un secret). */
export function auditDetails(request: FastifyRequest, details: Record<string, unknown>): void {
  const state = stateOf(request);
  state.details = { ...state.details, ...details };
}

/** Valeur consignable : texte tronqué, nombre, booléen ou liste courte de ceux-ci. */
function loggable(value: unknown): unknown {
  if (typeof value === 'string') return clip(value);
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value;
  if (Array.isArray(value)) {
    const items = value
      .filter((item) => ['string', 'number', 'boolean'].includes(typeof item))
      .slice(0, MAX_ARRAY)
      .map(loggable);
    return value.length > MAX_ARRAY ? [...items, `… (${value.length})`] : items;
  }
  return undefined;
}

function pick(source: unknown, keys: readonly string[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (typeof source !== 'object' || source === null) return result;
  for (const key of keys) {
    const value = loggable((source as Record<string, unknown>)[key]);
    if (value !== undefined) result[key] = value;
  }
  return result;
}

function paramsOf(request: FastifyRequest): Record<string, string> {
  const params = request.params;
  if (typeof params !== 'object' || params === null) return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (key === 'slug' || key === '*') continue;
    if (typeof value === 'string' || typeof value === 'number') result[key] = String(value);
  }
  return result;
}

function actorOf(request: FastifyRequest): AuditActor | null {
  const user = request.user;
  return user === null ? null : { userId: user.id, actor: user.displayName, role: user.role };
}

const auditPlugin: FastifyPluginAsync<{ now?: () => number }> = async (app, options) => {
  app.decorate(
    'audit',
    new AuditLog({
      db: app.db,
      ...(options.now ? { now: options.now } : {}),
      onError: (error) => {
        app.log.error({ err: error }, "journal d'activité : écriture impossible");
      },
    }),
  );

  // Purge selon la rétention, au démarrage puis chaque jour.
  let stopPurge: () => void = () => undefined;
  app.addHook('onReady', async () => {
    stopPurge = app.audit.start();
  });
  app.addHook('onClose', async () => {
    stopPurge();
  });

  // L'auteur est lu avant le gestionnaire (la déconnexion supprime la session)
  // et avant le contrôle d'accès, pour consigner aussi les refus (403).
  app.addHook('onRequest', async (request) => {
    if (!MUTATIONS.has(request.method) || request.routeOptions.config.audit === false) return;
    const state = stateOf(request);
    if (state.actor === undefined) state.actor = actorOf(request);
  });

  app.addHook('onError', async (request, _reply, error) => {
    stateOf(request).errorCode = toApiError(error).body.code;
  });

  app.addHook('onResponse', async (request, reply) => {
    if (!MUTATIONS.has(request.method) || request.is404) return;
    const spec = request.routeOptions.config.audit;
    if (spec === false) return;
    const state = states.get(request) ?? {};
    if (state.skip === true) return;
    const action = state.action ?? spec?.action ?? 'other';
    const actor = state.actor ?? null;
    if (actor === null && !LOGIN_ACTIONS.has(action)) return;

    const params = paramsOf(request);
    let target: AuditTarget | null;
    try {
      target = spec?.target?.(request) ?? null;
    } catch {
      target = null;
    }
    target = { ...target, ...state.target };
    const paramId = TARGET_PARAMS.map((key) => params[key]).find((value) => value !== undefined);
    const targetId = target.id ?? paramId ?? null;

    const details = {
      ...(Object.keys(params).length > 0 ? { params } : {}),
      ...pick(request.body, spec?.fields ?? []),
      ...state.details,
    };
    const success = reply.statusCode < 400;
    app.audit.record({
      userId: actor?.userId ?? null,
      actor: actor?.actor ?? '',
      role: actor?.role ?? 'anonymous',
      action,
      service: target.service ?? request.routeOptions.config.service ?? null,
      instance: target.instance ?? request.instance?.name ?? null,
      targetId: targetId === null ? null : String(targetId),
      targetLabel: target.label ?? null,
      success,
      errorCode: success ? null : (state.errorCode ?? `HTTP_${reply.statusCode}`),
      route: `${request.method} ${request.routeOptions.url ?? request.url}`,
      ip: request.ip,
      details,
    });
  });
};

export default fp(auditPlugin, { name: 'hubarr-audit', dependencies: ['hubarr-sessions'] });
