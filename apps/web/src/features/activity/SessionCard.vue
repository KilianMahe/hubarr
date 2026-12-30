<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'une lecture en cours (refonte Cinéma, design/cinema/DESIGN.md §4
// Activité ; rayon 24, affiche 46 × 69, pastille de 24 px, rail de 5 px),
// commune à toutes les sources : affiche (proxy de Hubarr),
// titre, utilisateur · lecteur · serveur ; mode de lecture en pastille teintée
// (Direct play vert, Direct stream bleu, Transcodage orange) puis détails
// techniques en chiffres tabulaires (codecs, qualité, débit, LAN/WAN) ; progression en
// accent avec les minutes (« 42 / 112 min ») ou le pourcentage, pause signalée. Un clic ouvre le détail.
import type { ActivitySession } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { msPauseFill } from '../../components/symbols';
import { progressLabel, sessionDecision, sessionTech } from './activity-api';

const props = defineProps<{ session: ActivitySession }>();
const emit = defineEmits<{ open: [session: ActivitySession] }>();
const { t } = useI18n();

const decision = computed(() => sessionDecision(props.session));
const tech = computed(() => sessionTech(props.session, t('dashboard.plex.mbps')));
const who = computed(() =>
  [
    props.session.userDisplayName,
    props.session.player ?? props.session.product,
    props.session.serverName,
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(' · '),
);
const paused = computed(() => props.session.state === 'paused');
const progress = computed(() =>
  progressLabel(props.session, (position, duration) =>
    t('activity.progress_minutes', { position, duration }),
  ),
);
</script>

<template>
  <button
    type="button"
    class="session-card"
    data-test="session-card"
    @click="emit('open', session)"
  >
    <div class="session-card__poster">
      <img v-if="session.poster" :src="session.poster" alt="" loading="lazy" />
    </div>
    <div class="session-card__body">
      <div class="session-card__title text-truncate" :title="session.title ?? ''">
        {{ session.title ?? t('dashboard.plex.unknown_title') }}
        <span v-if="session.year" class="session-card__year">({{ session.year }})</span>
      </div>
      <div v-if="who" class="session-card__who text-truncate">{{ who }}</div>
      <div class="session-card__tech">
        <span
          v-if="decision"
          class="session-card__mode"
          :class="`session-card__mode--${decision.tone}`"
          data-test="session-mode"
          >{{ t(decision.key) }}</span
        >
        <span v-if="paused" class="session-card__mode session-card__mode--neutral">
          <v-icon :icon="msPauseFill" size="12" />{{ t('dashboard.plex.state.paused') }}
        </span>
        <span v-if="tech" class="session-card__specs num text-truncate">{{ tech }}</span>
      </div>
      <div class="session-card__progress">
        <div class="session-card__bar" aria-hidden="true">
          <span :style="{ width: `${Math.min(100, Math.max(0, session.progressPercent))}%` }" />
        </div>
        <span class="num" data-test="session-progress">{{ progress }}</span>
      </div>
    </div>
  </button>
</template>

<style scoped>
.session-card {
  display: flex;
  gap: 16px;
  width: 100%;
  height: 100%;
  padding: 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 24px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-align: start;
  cursor: pointer;
}
.session-card:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.session-card:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.session-card__poster {
  flex: none;
  width: 46px;
  height: 69px;
  align-self: flex-start;
  overflow: hidden;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface-alt));
}
.session-card__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.session-card__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.session-card__title {
  font-size: 0.9375rem;
  font-weight: 600;
}
.session-card__year {
  font-weight: 600;
}
.session-card__who {
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
.session-card__tech {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.session-card__mode {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 10px;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 24px;
}
.session-card__mode--success {
  background: rgb(var(--v-theme-success-soft));
  color: rgb(var(--v-theme-success));
}
.session-card__mode--warning {
  background: rgb(var(--v-theme-warning-soft));
  color: rgb(var(--v-theme-warning));
}
.session-card__mode--info {
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
}
.session-card__mode--neutral {
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-muted));
}
.session-card__specs {
  min-width: 0;
  color: rgb(var(--v-theme-subtle));
  font-size: 0.75rem;
}
.session-card__progress {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.session-card__bar {
  flex: 1 1 auto;
  height: 5px;
  overflow: hidden;
  border-radius: 3px;
  background: rgb(var(--v-theme-track));
}
.session-card__bar span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: rgb(var(--v-theme-primary));
}
</style>
