<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Authentification unique » du profil (#237) : relie le compte connecté
// à son identité chez le fournisseur. Un compte admin ou avec mot de passe
// n'est jamais relié d'office par son adresse : c'est ici qu'il se relie.
// Masquée si l'authentification unique est désactivée.
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useNotifyStore } from '../../app/stores/notify';
import { msCheckCircle, msLink } from '../../components/symbols';
import { oidcNavigation } from '../auth/oidc-login';
import { OIDC_LINK_KEY, OIDC_LINK_RETURN, oidcLinkApi, oidcLinkErrorKey } from './oidc-link';

const { t } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const route = useRoute();
const router = useRouter();

const link = useQuery({
  queryKey: OIDC_LINK_KEY,
  queryFn: ({ signal }) => oidcLinkApi.get(signal),
});

/** Départ vers le fournisseur : le bouton reste en attente jusqu'à la navigation. */
const redirecting = ref(false);
const start = useMutation({
  mutationFn: () => oidcLinkApi.start(),
  onMutate: () => {
    redirecting.value = true;
  },
  onSuccess: ({ authUrl }) => {
    oidcNavigation.assign(authUrl);
  },
  onError: (failure) => {
    redirecting.value = false;
    notify.error(oidcLinkErrorKey(failure), { provider: link.data.value?.provider ?? '' });
  },
});

const complete = useMutation({
  mutationFn: () => oidcLinkApi.complete(),
  onSuccess: (next) => {
    queryClient.setQueryData(OIDC_LINK_KEY, next);
    notify.success('profile.oidc.linked', { provider: next.provider ?? '' });
  },
  onError: (failure) => {
    notify.error(oidcLinkErrorKey(failure), { provider: link.data.value?.provider ?? '' });
  },
});

// Retour du fournisseur : liaison terminée, puis paramètre retiré de l'URL.
onMounted(() => {
  if (route.query.oidc !== OIDC_LINK_RETURN) return;
  const query = { ...route.query };
  delete query.oidc;
  void router.replace({ query });
  complete.mutate();
});
</script>

<template>
  <v-card v-if="link.data.value?.provider" rounded="xl" class="pa-2" data-test="profile-oidc">
    <v-card-title class="text-title-medium">{{ t('profile.oidc.section') }}</v-card-title>
    <v-card-text>
      <p class="text-body-small text-muted mb-4">
        {{ t('profile.oidc.hint', { provider: link.data.value.provider }) }}
      </p>
      <div
        v-if="link.data.value.linked"
        class="d-flex align-center ga-2 text-body-medium"
        data-test="profile-oidc-linked"
      >
        <v-icon :icon="msCheckCircle" color="success" size="20" />
        <span>{{ t('profile.oidc.linked_state', { provider: link.data.value.provider }) }}</span>
      </div>
    </v-card-text>
    <v-card-actions class="justify-end px-4 pb-4">
      <v-btn
        :prepend-icon="msLink"
        :loading="redirecting || complete.isPending.value"
        color="service-text"
        variant="tonal"
        data-test="profile-oidc-link"
        @click="start.mutate()"
        >{{
          t(link.data.value.linked ? 'profile.oidc.relink' : 'profile.oidc.link', {
            provider: link.data.value.provider,
          })
        }}</v-btn
      >
    </v-card-actions>
  </v-card>
</template>
