<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Assistant de premier démarrage (`setup/_layout.html.twig` d'origine, revu
// au ticket #331) : écran hors session (`AuthScreen` : dégradé, logo, bascule
// de thème, pied), étapes sur le dégradé, carte de l'étape. Cinq étapes :
// Bienvenue et Compte (publiques, tant qu'aucun admin n'existe), puis
// Services, Préférences et Terminé (admin connecté, API des paramètres).
//
// À l'arrivée sur une étape publique, `GET /api/setup` dit où en est
// l'installation : une installation à moitié faite (admin créé sans fin
// d'assistant) y est close, et le visiteur repart vers la connexion.
import { setupStateResponseSchema } from '@hubarr/shared';
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../app/api/client';
import { useSessionStore } from '../app/stores/session';
import AuthScreen from '../components/AuthScreen.vue';
import { SETUP_STEPS, setupStepIndex } from '../features/setup/setup-steps';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const session = useSessionStore();

/** Rang de l'étape affichée (1 à 5). */
const active = computed(() => setupStepIndex(route.name) + 1);
/** La liste des services demande une carte plus large. */
const size = computed(() => (route.name === 'setup-services' ? 'xl' : 'wide'));

onMounted(async () => {
  if (route.meta.setup !== true) return;
  const state = await api.get('/api/setup', setupStateResponseSchema).catch(() => null);
  if (state !== null && state.next !== 'welcome') {
    session.setupRequired = false;
    await router.replace({ name: session.authenticated ? 'home' : 'login' });
  }
});
</script>

<template>
  <AuthScreen :size="size">
    <template #above>
      <ol class="hb-setup-steps" :aria-label="t('setup.layout.title')">
        <template v-for="(step, index) in SETUP_STEPS" :key="step.key">
          <li
            class="hb-setup-steps__step"
            :class="{ 'hb-setup-steps__step--done': index + 1 <= active }"
            :aria-current="index + 1 === active ? 'step' : undefined"
          >
            <span class="hb-setup-steps__number num">{{ index + 1 }}</span>
            <!-- Cinq étapes : sur petit écran, seul le nom de l'étape en cours. -->
            <span :class="index + 1 === active ? undefined : 'd-none d-md-inline'">{{
              t(step.label)
            }}</span>
          </li>
          <li
            v-if="index < SETUP_STEPS.length - 1"
            class="hb-setup-steps__line"
            aria-hidden="true"
          />
        </template>
      </ol>
    </template>
    <router-view />
  </AuthScreen>
</template>

<style scoped>
/* Étapes posées sur le dégradé : texte blanc, pastille blanche pour les
   étapes atteintes, voile translucide pour les suivantes. */
.hb-setup-steps {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin: 0 0 16px;
  padding: 0;
  list-style: none;
}
.hb-setup-steps__step {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--hb-hero-text-soft);
  font-size: 0.875rem;
  font-weight: 700;
}
.hb-setup-steps__step--done {
  color: var(--hb-hero-text);
}
.hb-setup-steps__number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--hb-hero-veil);
}
.hb-setup-steps__step--done .hb-setup-steps__number {
  background: var(--hb-hero-badge);
  color: var(--hb-hero-on-badge);
}
.hb-setup-steps__line {
  flex: 1 1 auto;
  height: 1px;
  background: var(--hb-hero-veil-hover);
}
</style>
