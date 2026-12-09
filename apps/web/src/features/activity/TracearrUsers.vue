<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Utilisateurs Tracearr (P5d.7, V33), dans l'onglet « Utilisateurs » de la
// page Activité : une carte par utilisateur (lectures, dernière activité,
// score de confiance), les plus récemment actifs d'abord, recherche par nom
// au-delà de six ; chaque carte ouvre la fiche de l'utilisateur (V23).
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import EmptyState from '../../components/EmptyState.vue';
import UserCard from '../../components/ds/UserCard.vue';
import { msGroup, msSearch } from '../../components/symbols';
import { tracearrApi } from './activity-api';
import { TRACEARR_USER_ROUTE } from './activity-nav';

const { t } = useI18n();
const format = useFormat();
const users = useQuery({
  queryKey: ['tracearr', 'users'],
  queryFn: ({ signal }) => tracearrApi.users(signal),
  retry: false,
});
const search = ref<string | null>('');
const sorted = computed(() => {
  const needle = (search.value ?? '').trim().toLocaleLowerCase();
  return [...(users.data.value ?? [])]
    .filter(
      (user) => needle === '' || (user.displayName ?? '').toLocaleLowerCase().includes(needle),
    )
    .sort((a, b) => b.lastSeen - a.lastSeen);
});
const trustColor = (score: number) => (score >= 80 ? 'success' : score >= 50 ? 'warning' : 'error');
</script>

<template>
  <section class="mb-6" data-test="tracearr-users">
    <div class="activity-section-head">
      <div class="activity-section-head__text d-flex align-center ga-2">
        <h2 class="hb-section-title">{{ t('activity.hub.users_tracearr') }}</h2>
        <v-chip size="small" variant="tonal">{{ (users.data.value ?? []).length }}</v-chip>
      </div>
      <v-filter-field
        v-if="(users.data.value ?? []).length > 6"
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('tracearr.users.search')"
        :aria-label="t('tracearr.users.search')"
        density="compact"
        clearable
        class="tracearr-users__search"
        data-test="tracearr-users-search"
      />
    </div>
    <v-progress-linear v-if="users.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="(users.data.value ?? []).length === 0"
      :icon="msGroup"
      :title="t('tracearr.users.empty')"
      inline
    />
    <div v-else class="tracearr-users__grid">
      <UserCard
        v-for="(user, i) in sorted"
        :key="user.key ?? i"
        :name="user.displayName"
        :subtitle="user.serverName"
        :to="
          user.key !== null
            ? { name: TRACEARR_USER_ROUTE.name, params: { key: user.key } }
            : undefined
        "
        :label="t('tracearr.user.open', { name: user.displayName ?? '—' })"
        :stats="[
          { label: t('tracearr.users.col.plays'), value: String(user.plays) },
          {
            label: t('tracearr.users.col.last_seen'),
            value: user.lastSeen > 0 ? (format.date(user.lastSeen * 1000) ?? '—') : '—',
          },
        ]"
        data-test="tracearr-user-card"
      >
        <div v-if="user.trustScore !== null" class="mt-3">
          <div class="d-flex text-body-small mb-1">
            <span class="text-muted">{{ t('tracearr.users.col.trust') }}</span>
            <v-spacer />
            <span>{{ user.trustScore }}</span>
          </div>
          <v-progress-linear
            :model-value="user.trustScore"
            :color="trustColor(user.trustScore)"
            bg-color="track"
            bg-opacity="1"
            height="6"
            rounded
          />
        </div>
      </UserCard>
    </div>
    <p v-if="sorted.length === 0 && (users.data.value ?? []).length > 0" class="text-muted mt-2">
      {{ t('tracearr.users.no_match') }}
    </p>
  </section>
</template>

<style scoped>
.tracearr-users__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.tracearr-users__search {
  max-width: 260px;
}
</style>
