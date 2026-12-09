<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mises à jour de l'instance (`radarr/updates.html.twig`) : version
// installée, mise à jour disponible ou « à jour », historique des versions
// (branche, date, statut, nouveautés et corrections) ; installation, sauf en
// conteneur (mise à jour par l'image, avertissement).
import StatusChip from '../../../components/ds/StatusChip.vue';
import { arrCommandStartedSchema, updatesPageSchema } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import AdminPage from '../AdminPage.vue';
import { useAdminPage } from '../admin-api';

const { t } = useI18n();
const format = useFormat();
const { ctx, query, feedback, error, title, run } = useAdminPage(
  'updates',
  '/mises-a-jour',
  updatesPageSchema,
);
const page = computed(() => query.data.value);
const available = computed(() => (page.value?.updates ?? []).some((update) => update.installable));

const installing = ref(false);
async function install(): Promise<void> {
  installing.value = true;
  await run(
    () => ctx.post('/mises-a-jour/installer', {}, arrCommandStartedSchema),
    ctx.key('install_error'),
    t(ctx.key('install_started')),
  );
  installing.value = false;
}
</script>

<template>
  <AdminPage
    v-model:feedback="feedback"
    :kind="ctx.kind.value"
    :slug="ctx.slug.value"
    :title="title"
    :count="page?.updates.length ?? null"
    :loading="query.isPending.value"
    :error="error"
  >
    <template v-if="page">
      <v-alert
        v-if="page.docker"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-3"
        data-test="updates-docker"
        >{{ t(ctx.kindKey('docker_warning')) }}</v-alert
      >
      <section v-if="page.version" class="hb-settings-card mb-4">
        <div class="d-flex flex-wrap align-center ga-4 pb-3">
          <div>
            <div class="text-body-small text-muted">{{ t(ctx.key('installed_version')) }}</div>
            <div class="text-headline-small num" data-test="updates-version">
              {{ page.version }}
            </div>
          </div>
          <v-spacer />
          <StatusChip
            :color="available ? 'warning' : 'success'"
            :label="t(ctx.key(available ? 'update_available' : 'up_to_date'))"
          />
        </div>
      </section>
      <h3 class="hb-section-title mb-2">{{ t(ctx.key('history_title')) }}</h3>
      <p v-if="page.updates.length === 0" class="hb-list-card hb-list-card__empty">
        {{ t(ctx.kindKey('empty')) }}
      </p>
      <ul v-else class="hb-list-card">
        <li
          v-for="update in page.updates"
          :key="update.version"
          class="hb-list-card__row hb-list-card__row--stacked"
          data-test="update-row"
        >
          <div class="d-flex flex-wrap align-center ga-2">
            <span class="font-weight-bold num">{{ update.version }}</span>
            <StatusChip v-if="update.latest" color="info" :label="t(ctx.key('latest'))" />
            <StatusChip v-if="update.branch" :label="update.branch" />
            <span class="text-body-small text-muted">{{
              update.releaseDate === null ? '—' : (format.date(update.releaseDate) ?? '—')
            }}</span>
            <v-spacer />
            <StatusChip v-if="update.installed" color="success" :label="t(ctx.key('installed'))" />
            <template v-else-if="update.installable">
              <StatusChip color="warning" :label="t(ctx.key('available'))" />
              <span v-if="page.docker" class="text-body-small text-muted font-italic">{{
                t(ctx.key('via_docker'))
              }}</span>
              <v-btn
                v-else
                size="small"
                color="service"
                :loading="installing"
                data-test="update-install"
                @click="install"
                >{{ t(ctx.key('install')) }}</v-btn
              >
            </template>
            <StatusChip v-else :label="t(ctx.key('old'))" />
          </div>
          <div v-if="update.changes.new.length > 0" class="mt-1">
            <div class="text-body-small text-success font-weight-medium">
              {{ t(ctx.key('changes_new')) }}
            </div>
            <ul class="update-changes">
              <li v-for="(change, index) in update.changes.new" :key="index">{{ change }}</li>
            </ul>
          </div>
          <div v-if="update.changes.fixed.length > 0" class="mt-1">
            <div class="text-body-small text-info font-weight-medium">
              {{ t(ctx.key('changes_fixed')) }}
            </div>
            <ul class="update-changes">
              <li v-for="(change, index) in update.changes.fixed" :key="index">{{ change }}</li>
            </ul>
          </div>
        </li>
      </ul>
    </template>
  </AdminPage>
</template>

<style scoped>
.update-changes {
  margin: 0;
  padding-inline-start: 1.2rem;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
</style>
