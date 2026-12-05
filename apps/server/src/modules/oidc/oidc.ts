// SPDX-License-Identifier: AGPL-3.0-or-later
// Authentification unique OpenID Connect (lot 40) : réglage, compte du
// fournisseur et demandes en attente de validation.
//
// Compte qui se connecte, dans l'ordre :
// 1. compte relié à cet émetteur et à ce `sub` ;
// 2. sinon compte dont l'adresse est celle du fournisseur, **vérifiée**
//    (`email_verified`), qui n'est pas déjà relié à un autre `sub` du même
//    émetteur : il est relié s'il n'est pas admin et n'a pas de mot de passe
//    local ; sinon la personne doit d'abord le relier depuis son profil
//    (PT-GRIS-03, #237 : un fournisseur qui affirme une adresse ne prend pas
//    un compte protégé par mot de passe) ;
// 3. sinon une demande attend la validation d'un admin (notification
//    `oidc_pending` à la première tentative) ; aucun compte n'existe avant.
// Une demande validée devient un compte sans mot de passe local, avec le rôle
// et les droits choisis ; refusée, elle est supprimée (une nouvelle tentative
// recrée une demande).

import {
  OIDC_DEFAULT_PROVIDER_NAME,
  type oidcSettingsSaveSchema,
  type OidcRequest,
  type OidcSettings,
  type UserPermissions,
  type UserRole,
} from '@hubarr/shared';
import { and, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db, DbExecutor } from '../../db/client';
import { oidcRequests, users } from '../../db/schema';
import type { OidcIdentity } from '../../integrations/oidc/client';
import { SETTING_KEYS, getSetting, setSetting } from '../settings/settings';
import { findUserByEmail, normalizeEmail, saveUserPermissions, type UserRow } from '../users/users';

/** Réglage enregistré, secret du client compris (jamais renvoyé au navigateur). */
export interface StoredOidcSettings {
  enabled: boolean;
  providerName: string;
  issuerUrl: string;
  clientId: string;
  clientSecret: string;
}

const storedSchema = z.object({
  enabled: z.boolean().catch(false),
  providerName: z.string().catch(''),
  issuerUrl: z.string().catch(''),
  clientId: z.string().catch(''),
  clientSecret: z.string().catch(''),
});

export const DEFAULT_OIDC_SETTINGS: StoredOidcSettings = {
  enabled: false,
  providerName: '',
  issuerUrl: '',
  clientId: '',
  clientSecret: '',
};

/** Page des paramètres où l'admin valide les demandes (lien des notifications). */
export const OIDC_REQUESTS_PATH = '/admin/settings/users';

export function readOidcSettings(db: DbExecutor): StoredOidcSettings {
  const parsed = storedSchema.safeParse(getSetting(db, SETTING_KEYS.oidc));
  return parsed.success ? parsed.data : { ...DEFAULT_OIDC_SETTINGS };
}

/** Nom affiché sur le bouton (« SSO » à défaut). */
export function providerNameOf(settings: StoredOidcSettings): string {
  return settings.providerName.trim() === '' ? OIDC_DEFAULT_PROVIDER_NAME : settings.providerName;
}

/** Réglage tel que l'API le renvoie. */
export function oidcSettingsView(settings: StoredOidcSettings, redirectUri: string): OidcSettings {
  return {
    enabled: settings.enabled,
    providerName: settings.providerName,
    issuerUrl: settings.issuerUrl,
    clientId: settings.clientId,
    hasClientSecret: settings.clientSecret !== '',
    redirectUri,
  };
}

/** Réglage après enregistrement : secret vide ou absent conservé, sauf effacement. */
export function mergeOidcSettings(
  current: StoredOidcSettings,
  save: z.output<typeof oidcSettingsSaveSchema>,
): StoredOidcSettings {
  const secret = save.clientSecret ?? '';
  return {
    enabled: save.enabled,
    providerName: save.providerName,
    issuerUrl: save.issuerUrl.replace(/\/+$/, ''),
    clientId: save.clientId,
    clientSecret:
      save.clearClientSecret === true ? '' : secret === '' ? current.clientSecret : secret,
  };
}

export function saveOidcSettings(db: DbExecutor, settings: StoredOidcSettings): void {
  setSetting(db, SETTING_KEYS.oidc, settings);
}

/** Connexion proposée : activée et réglage complet. */
export function isOidcLoginEnabled(settings: StoredOidcSettings): boolean {
  return settings.enabled && settings.issuerUrl !== '' && settings.clientId !== '';
}

/** Nom du bouton de l'écran de connexion, ou `null` si la connexion est désactivée. */
export function oidcLoginName(db: DbExecutor): string | null {
  const settings = readOidcSettings(db);
  return isOidcLoginEnabled(settings) ? providerNameOf(settings) : null;
}

/** Issue de la connexion d'une identité du fournisseur. */
export type OidcAccountResult =
  | { status: 'user'; user: UserRow; linked: boolean }
  | { status: 'pending'; request: typeof oidcRequests.$inferSelect; created: boolean }
  /** Compte admin ou avec mot de passe : liaison depuis le profil seulement. */
  | { status: 'link_required' };

/** Compte relié d'office par une adresse vérifiée : ni admin, ni mot de passe local. */
export function canAutoLinkByEmail(user: UserRow): boolean {
  return user.role !== 'admin' && user.passwordHash === '';
}

/** Compte de l'identité, relié au besoin, sinon demande en attente. */
export function resolveOidcAccount(db: Db, identity: OidcIdentity, now: Date): OidcAccountResult {
  const bySubject = db
    .select()
    .from(users)
    .where(and(eq(users.oidcIssuer, identity.issuer), eq(users.oidcSubject, identity.subject)))
    .get();
  if (bySubject !== undefined) return { status: 'user', user: bySubject, linked: false };

  if (identity.email !== null && identity.emailVerified) {
    const byEmail = findUserByEmail(db, identity.email);
    // Déjà relié à un autre compte de ce fournisseur : pas de reprise par l'adresse.
    if (
      byEmail !== undefined &&
      (byEmail.oidcSubject === null || byEmail.oidcIssuer !== identity.issuer)
    ) {
      if (!canAutoLinkByEmail(byEmail)) return { status: 'link_required' };
      const [linked] = db
        .update(users)
        .set({ oidcIssuer: identity.issuer, oidcSubject: identity.subject })
        .where(eq(users.id, byEmail.id))
        .returning()
        .all();
      // Une demande en attente pour ce `sub` n'a plus d'objet.
      deleteRequestOf(db, identity);
      return { status: 'user', user: linked ?? byEmail, linked: true };
    }
  }

  const values = {
    name: displayNameOf(identity),
    email: identity.email === null ? null : normalizeEmail(identity.email),
    emailVerified: identity.emailVerified,
    username: identity.username,
    lastAttemptAt: now,
  };
  const existing = db
    .select()
    .from(oidcRequests)
    .where(
      and(eq(oidcRequests.issuer, identity.issuer), eq(oidcRequests.subject, identity.subject)),
    )
    .get();
  if (existing !== undefined) {
    const [updated] = db
      .update(oidcRequests)
      .set(values)
      .where(eq(oidcRequests.id, existing.id))
      .returning()
      .all();
    return { status: 'pending', request: updated ?? existing, created: false };
  }
  const [created] = db
    .insert(oidcRequests)
    .values({ ...values, issuer: identity.issuer, subject: identity.subject, createdAt: now })
    .returning()
    .all();
  if (created === undefined) throw new Error('demande OIDC non enregistrée');
  return { status: 'pending', request: created, created: true };
}

/** Issue de la liaison d'une identité au compte connecté. */
export type OidcLinkResult = { status: 'linked'; user: UserRow } | { status: 'taken' };

/**
 * Relie l'identité au compte connecté (profil). Refusé si ce `sub` est déjà
 * relié à un autre compte ; remplace une liaison précédente du compte.
 */
export function linkOidcIdentity(db: Db, userId: number, identity: OidcIdentity): OidcLinkResult {
  return db.transaction((tx) => {
    const holder = tx
      .select()
      .from(users)
      .where(and(eq(users.oidcIssuer, identity.issuer), eq(users.oidcSubject, identity.subject)))
      .get();
    if (holder !== undefined && holder.id !== userId) return { status: 'taken' as const };
    const [linked] = tx
      .update(users)
      .set({ oidcIssuer: identity.issuer, oidcSubject: identity.subject })
      .where(eq(users.id, userId))
      .returning()
      .all();
    if (linked === undefined) throw new Error('compte introuvable');
    deleteRequestOf(tx, identity);
    return { status: 'linked' as const, user: linked };
  });
}

function deleteRequestOf(db: DbExecutor, identity: OidcIdentity): void {
  db.delete(oidcRequests)
    .where(
      and(eq(oidcRequests.issuer, identity.issuer), eq(oidcRequests.subject, identity.subject)),
    )
    .run();
}

/** Nom affiché d'une identité : `name`, `preferred_username`, adresse, sinon `sub`. */
export function displayNameOf(identity: OidcIdentity): string {
  return (identity.name ?? identity.username ?? identity.email ?? identity.subject).slice(0, 120);
}

function toRequest(row: typeof oidcRequests.$inferSelect): OidcRequest {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: row.emailVerified,
    username: row.username,
    createdAt: row.createdAt.toISOString(),
    lastAttemptAt: row.lastAttemptAt.toISOString(),
  };
}

/** Demandes en attente, les plus récentes d'abord. */
export function listOidcRequests(db: DbExecutor): OidcRequest[] {
  return db
    .select()
    .from(oidcRequests)
    .orderBy(desc(oidcRequests.lastAttemptAt), desc(oidcRequests.id))
    .all()
    .map(toRequest);
}

export function findOidcRequest(
  db: DbExecutor,
  id: number,
): typeof oidcRequests.$inferSelect | undefined {
  return db.select().from(oidcRequests).where(eq(oidcRequests.id, id)).get();
}

export function deleteOidcRequest(db: DbExecutor, id: number): boolean {
  return db.delete(oidcRequests).where(eq(oidcRequests.id, id)).run().changes > 0;
}

/** Adresse réservée d'un compte validé sans adresse libre. */
export function reservedOidcEmail(id: number): string {
  return `oidc-${String(id)}@oidc.invalid`;
}

/**
 * Valide une demande : compte créé sans mot de passe local, relié au `sub`,
 * avec l'adresse du fournisseur si elle est libre (sinon une adresse réservée).
 */
export function approveOidcRequest(
  app: FastifyInstance,
  request: typeof oidcRequests.$inferSelect,
  grant: { role: UserRole; permissions: UserPermissions },
): UserRow {
  return app.db.transaction((tx) => {
    const email =
      request.email !== null && findUserByEmail(tx, request.email) === undefined
        ? request.email
        : reservedOidcEmail(request.id);
    const [created] = tx
      .insert(users)
      .values({
        email,
        passwordHash: '',
        role: grant.role,
        displayName: request.name,
        oidcIssuer: request.issuer,
        oidcSubject: request.subject,
      })
      .returning()
      .all();
    if (created === undefined) throw new Error('compte non créé');
    if (grant.role !== 'admin') saveUserPermissions(tx, created.id, grant.permissions);
    tx.delete(oidcRequests).where(eq(oidcRequests.id, request.id)).run();
    return created;
  });
}
