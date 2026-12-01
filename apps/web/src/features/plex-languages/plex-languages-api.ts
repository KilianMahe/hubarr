// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues automatiques de Plex (lot 17) : réglages admin (utilisateurs,
// historique) et réglage du compte connecté (profil).

import {
  plexLanguageProfileSchema,
  plexLanguageResponseSchema,
  type PlexLanguageChange,
  type PlexLanguageSettingsSave,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import type { Ref } from 'vue';
import { api } from '../../app/api/client';

export const PLEX_LANGUAGES_KEY = ['admin', 'settings', 'plex-languages'] as const;
export const PLEX_LANGUAGES_PROFILE_KEY = ['profile', 'plex-languages'] as const;
const ADMIN_URL = '/api/admin/settings/plex-languages';
const PROFILE_URL = '/api/profil/plex-languages';

export function usePlexLanguages() {
  return useQuery({
    queryKey: PLEX_LANGUAGES_KEY,
    queryFn: ({ signal }) => api.get(ADMIN_URL, plexLanguageResponseSchema, signal),
  });
}

export function usePlexLanguagesSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: PlexLanguageSettingsSave) =>
      api.post(ADMIN_URL, body, plexLanguageResponseSchema),
    onSuccess: (data) => {
      client.setQueryData(PLEX_LANGUAGES_KEY, data);
      void client.invalidateQueries({ queryKey: PLEX_LANGUAGES_PROFILE_KEY });
    },
  });
}

export function usePlexLanguagesProfile(enabled: Ref<boolean>) {
  return useQuery({
    queryKey: PLEX_LANGUAGES_PROFILE_KEY,
    queryFn: ({ signal }) => api.get(PROFILE_URL, plexLanguageProfileSchema, signal),
    enabled,
  });
}

export function usePlexLanguagesProfileSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) => api.post(PROFILE_URL, { enabled }, plexLanguageProfileSchema),
    onSuccess: (data) => {
      client.setQueryData(PLEX_LANGUAGES_PROFILE_KEY, data);
      void client.invalidateQueries({ queryKey: PLEX_LANGUAGES_KEY });
    },
  });
}

/** Libellé d'une piste : titre de Plex, sinon code de langue. */
export function trackText(track: PlexLanguageChange['audio']): string {
  return track?.label ?? track?.language ?? '?';
}
