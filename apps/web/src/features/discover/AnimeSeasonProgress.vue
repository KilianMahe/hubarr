<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Chargement d'une saison d'animés : étapes (AniList, bibliothèque Sonarr,
// table de correspondance, rapprochement) et nombre d'animés déjà rapprochés,
// d'après l'avancement poussé par le flux temps réel. Sans lui (`null`) :
// message d'attente et barre indéterminée. `compact` : une barre et une ligne,
// au-dessus d'un aperçu déjà affiché qui se recharge.
import type { AnimeSeasonProgress } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { VCard } from 'vuetify/components';
import { msCheckCircle, msPending, msRadioButtonUnchecked } from '../../components/symbols';
import { progressPhase, progressSteps } from './anime-season';

const props = defineProps<{ progress: AnimeSeasonProgress | null; compact?: boolean }>();
const { t } = useI18n();

const ICONS = { done: msCheckCircle, running: msPending, waiting: msRadioButtonUnchecked };
const steps = computed(() => (props.progress === null ? [] : progressSteps(props.progress)));
const total = computed(() => props.progress?.total ?? null);
const percent = computed(() =>
  total.value === null || total.value === 0
    ? 0
    : ((props.progress?.matched ?? 0) / total.value) * 100,
);
const phase = computed(() =>
  t(`decouverte.anime_season.progress.${progressPhase(props.progress)}`),
);
const count = computed(() =>
  total.value === null
    ? null
    : t('decouverte.anime_season.progress.count', {
        matched: props.progress?.matched ?? 0,
        total: total.value,
      }),
);
</script>

<template>
  <component
    :is="compact ? 'div' : VCard"
    :variant="compact ? undefined : 'flat'"
    class="anime-progress"
    :class="{ 'anime-progress--card': !compact }"
    data-test="anime-season-loading"
  >
    <div class="anime-progress__head">
      <component
        :is="compact ? 'p' : 'h2'"
        :class="compact ? 'text-body-small text-muted' : 'hb-section-title'"
        class="anime-progress__phase"
        role="status"
        data-test="anime-season-phase"
      >
        {{ phase }}
      </component>
      <span v-if="count" class="text-body-small text-muted num" data-test="anime-season-count">{{
        count
      }}</span>
    </div>
    <v-progress-linear
      :indeterminate="total === null"
      :model-value="percent"
      :aria-label="phase"
      color="primary"
      rounded
    />
    <template v-if="!compact">
      <p
        v-if="progress?.title && total !== null"
        class="text-body-small text-muted text-truncate mb-0"
        data-test="anime-season-current"
      >
        {{ t('decouverte.anime_season.progress.current', { title: progress.title }) }}
      </p>
      <ul v-if="steps.length > 0" class="anime-progress__steps">
        <li
          v-for="step in steps"
          :key="step.name"
          :class="{ 'text-muted': step.state === 'waiting' }"
          :data-test="`anime-season-step-${step.name}`"
          :data-state="step.state"
        >
          <v-icon
            :icon="ICONS[step.state]"
            size="20"
            :color="
              step.state === 'done' ? 'success' : step.state === 'running' ? 'primary' : undefined
            "
            :aria-label="t(`decouverte.anime_season.progress.state.${step.state}`)"
            role="img"
          />
          <span>{{ t(`decouverte.anime_season.progress.${step.name}`) }}</span>
        </li>
      </ul>
      <p class="text-body-small text-muted mb-0">
        {{ t('decouverte.anime_season.progress.hint') }}
      </p>
    </template>
  </component>
</template>

<style scoped>
.anime-progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}
.anime-progress--card {
  gap: 14px;
  padding: 20px;
}
.anime-progress__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.anime-progress__phase {
  margin: 0;
  min-width: 0;
}
.anime-progress__head .num {
  flex: none;
}
.anime-progress__steps {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.anime-progress__steps li {
  display: flex;
  align-items: center;
  gap: 10px;
}
</style>
