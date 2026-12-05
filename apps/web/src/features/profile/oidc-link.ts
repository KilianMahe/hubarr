// SPDX-License-Identifier: AGPL-3.0-or-later
// Liaison du compte connecté au fournisseur d'identité (#237) : départ vers le
// fournisseur depuis le profil, retour sur le profil (`profil?oidc=link`),
// puis `POST /api/profil/oidc/link/complete`.

import { oidcProfileLinkSchema, oidcStartResponseSchema } from '@hubarr/shared';
import { ApiError, api } from '../../app/api/client';
import { oidcLoginErrorKey } from '../auth/oidc-login';

export const OIDC_LINK_KEY = ['profile', 'oidc'] as const;

/** Valeur du paramètre `oidc` du profil au retour du fournisseur. */
export const OIDC_LINK_RETURN = 'link';

export const oidcLinkApi = {
  get: (signal?: AbortSignal) => api.get('/api/profil/oidc', oidcProfileLinkSchema, signal),
  start: () => api.post('/api/profil/oidc/link/start', undefined, oidcStartResponseSchema),
  complete: () => api.post('/api/profil/oidc/link/complete', undefined, oidcProfileLinkSchema),
};

/** Message d'un échec de la liaison. */
export function oidcLinkErrorKey(failure: unknown): string {
  if (failure instanceof ApiError && failure.code === 'OIDC_IDENTITY_TAKEN') {
    return 'profile.oidc.error.taken';
  }
  return oidcLoginErrorKey(failure);
}
