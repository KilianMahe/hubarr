<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bloc « À faire » de l'accueil (design/cinema/DESIGN.md §4, widget « À faire ») : ce
// qui demande une intervention, avant les statistiques. Une ligne par
// problème : icône dans un carré teinté de l'état, titre, détail, action.
// Sources : imports bloqués et erreurs des files d'attente, demandes Seerr en
// attente, services injoignables (données déjà lues par l'accueil), puis
// manquants surveillés par instance et indexeurs en erreur (`widget/attention`,
// plan des écarts B1) et téléchargements bloqués au-delà du seuil (lot 4 :
// menu Relancer, Supprimer + liste noire + rechercher, Ignorer, selon les
// droits ; relu toutes les 2 min). Un élément de file déjà signalé comme
// bloqué n'est pas répété en ligne « import ». Chaque ligne mène à son action
// par un chevron (libellé de l'action en nom accessible et en infobulle) ; la
// liste défile dans la case du widget.
import {
  SERVICE_SETTINGS,
  stalledActionResponseSchema,
  type StalledAction,
  type StalledDownload,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RouteLocationRaw } from 'vue-router';
import { api } from '../../app/api/client';
import { notifyError } from '../../app/api/error-toast';
import { relativeTime } from '../../app/format';
import { healthRows, useServicesHealth } from '../../app/health';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import { SETTINGS_SERVICES_LOCATION } from '../../app/service-admin';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import {
  msChevronRight,
  msDelete,
  msError,
  msHourglassTop,
  msInbox,
  msMoreVert,
  msRefresh,
  msSearch,
  msVisibilityOff,
  msWarning,
} from '../../components/symbols';
import { dashboardApi } from './dashboard-api';
import { vFit } from '../../app/fit';
import { useDashboardQueue } from './use-dashboard-queue';

const MAX_IMPORTS = 3;

const { t, locale } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const session = useSessionStore();
const queue = useDashboardQueue();
const health = useServicesHealth();
// Même clé que la carte « Demandes en attente ».
const seerr = computed(() => isConfigured(session.services, 'seerr'));
const requests = useQuery({
  queryKey: ['dashboard', 'requests'],
  queryFn: ({ signal }) => dashboardApi.requests(signal),
  enabled: seerr,
  retry: false,
});

// Manquants surveillés et indexeurs en erreur (lecture partagée 5 min côté serveur).
const extra = useQuery({
  queryKey: ['dashboard', 'attention'],
  queryFn: ({ signal }) => dashboardApi.attention(signal),
  // Téléchargements bloqués : le sondeur du serveur passe toutes les 2 min.
  refetchInterval: 2 * 60_000,
  retry: false,
});

interface Row {
  key: string;
  tone: 'warning' | 'error' | 'accent';
  icon: string;
  title: string;
  detail: string | null;
  action: string | null;
  to: RouteLocationRaw | null;
  /** Téléchargement bloqué : menu d'actions à la place du bouton. */
  stalled?: StalledDownload;
}

const stalled = computed(() => extra.data.value?.stalled ?? []);
// Éléments de file déjà présents comme téléchargements bloqués.
const stalledIds = computed(
  () => new Set(stalled.value.flatMap((row) => (row.downloadId ? [row.downloadId] : []))),
);
const problems = computed(() =>
  queue.problems.value.filter(
    (row) => !stalledIds.value.has(row.item.downloadId?.toLowerCase() ?? ''),
  ),
);

function stalledDetail(row: StalledDownload): string {
  const source = row.client ? SERVICE_SETTINGS[row.client].label : (row.arr?.instance ?? null);
  return [
    row.progress === null ? null : `${String(Math.floor(row.progress))} %`,
    source,
    t('dashboard.attention.stalled_since', {
      since: relativeTime(Date.parse(row.since), Date.now(), locale.value),
    }),
    row.message,
  ]
    .filter(Boolean)
    .join(' · ');
}

const rows = computed<Row[]>(() => {
  const list: Row[] = [];
  for (const row of stalled.value) {
    list.push({
      key: `stalled-${row.key}`,
      tone: 'warning',
      icon: msHourglassTop,
      title: t('dashboard.attention.stalled', { name: row.name }),
      detail: stalledDetail(row),
      action: null,
      to: null,
      stalled: row,
    });
  }
  for (const row of problems.value.slice(0, MAX_IMPORTS)) {
    list.push({
      key: `queue-${row.key}`,
      tone: row.state === 'error' ? 'error' : 'warning',
      icon: row.state === 'error' ? msError : msWarning,
      title: t('dashboard.attention.import', { state: row.state, title: row.title }),
      detail: [row.detail, row.instance].filter(Boolean).join(' · ') || null,
      action: t('dashboard.attention.import_action'),
      to: {
        name: row.service === 'radarr' ? 'radarr-queue' : 'sonarr-queue',
        params: { slug: row.slug },
      },
    });
  }
  const pending = requests.data.value?.available ? requests.data.value.total : 0;
  if (pending > 0)
    list.push({
      key: 'requests',
      tone: 'accent',
      icon: msInbox,
      title: t('dashboard.attention.requests', { count: pending }),
      detail: 'Seerr',
      action: t('dashboard.attention.requests_action'),
      to: session.can('seerr', null, 'read') ? { name: 'seerr' } : null,
    });
  for (const row of extra.data.value?.missing ?? []) {
    list.push({
      key: `missing-${row.service}-${row.slug}`,
      tone: 'warning',
      icon: msSearch,
      title: t(
        row.service === 'radarr'
          ? 'dashboard.attention.missing_movies'
          : 'dashboard.attention.missing_episodes',
        { count: row.count },
      ),
      detail: row.name,
      action: t('dashboard.attention.missing_action'),
      to: {
        name: row.service === 'radarr' ? 'radarr-missing' : 'sonarr-missing',
        params: { slug: row.slug },
      },
    });
  }
  const indexers = extra.data.value?.indexers;
  if (indexers && indexers.failing > 0)
    list.push({
      key: 'indexers',
      tone: 'error',
      icon: msError,
      title: t('dashboard.attention.indexers', { count: indexers.failing }),
      detail: indexers.names.join(', ') || null,
      action: t('dashboard.attention.indexers_action'),
      to: { name: 'prowlarr' },
    });
  for (const row of health.data.value ? healthRows(health.data.value) : []) {
    if (row.state) continue;
    list.push({
      key: `down-${row.key}`,
      tone: 'error',
      icon: msError,
      title: t('sidebar.health.incident', { name: row.name }),
      detail: t('dashboard.attention.down_detail'),
      action: session.isAdmin ? t('dashboard.attention.down_action') : null,
      to: session.isAdmin ? SETTINGS_SERVICES_LOCATION : null,
    });
  }
  return list;
});
const total = computed(
  () => rows.value.length - Math.min(problems.value.length, MAX_IMPORTS) + problems.value.length,
);

// Actions sur un téléchargement bloqué.
const act = useMutation({
  mutationFn: ({ action, row }: { action: StalledAction; row: StalledDownload }) =>
    api.post(
      `/api/tableau-de-bord/stalled/${action}`,
      { key: row.key },
      stalledActionResponseSchema,
    ),
  onSuccess: (_data, { action }) => {
    notify.success(`dashboard.attention.stalled_done.${action}`);
    void queryClient.invalidateQueries({ queryKey: ['dashboard', 'attention'] });
  },
  onError: (error, variables) => {
    notifyError(notify, error, t, 'error.generic.message', () => {
      act.mutate(variables);
    });
  },
});
// La cible reste connue après la fermeture : la fenêtre se ferme avant d'émettre `confirm`.
const removing = ref<StalledDownload | null>(null);
const confirmOpen = ref(false);
function askRemove(row: StalledDownload): void {
  removing.value = row;
  confirmOpen.value = true;
}
function confirmRemove(): void {
  const row = removing.value;
  if (row !== null) act.mutate({ action: 'remove', row });
}
</script>

<template>
  <section class="attention" aria-labelledby="attention-title" data-test="attention-card">
    <div class="attention__head">
      <h2 id="attention-title" class="attention__title">{{ t('dashboard.attention.title') }}</h2>
      <span v-if="total > 0" class="attention__count num" data-test="attention-count">{{
        total
      }}</span>
    </div>
    <p v-if="rows.length === 0" class="text-body-medium text-muted" data-test="attention-empty">
      {{ t('dashboard.attention.empty') }}
    </p>
    <ul v-else v-fit.floor class="attention__list">
      <li
        v-for="row in rows"
        :key="row.key"
        class="attention__row"
        :data-test="`attention-${row.key}`"
      >
        <span class="attention__icon" :class="`attention__icon--${row.tone}`" aria-hidden="true">
          <v-icon :icon="row.icon" size="18" />
        </span>
        <span class="attention__text">
          <span class="attention__row-title">{{ row.title }}</span>
          <span v-if="row.detail" class="attention__detail text-muted">{{ row.detail }}</span>
        </span>
        <v-menu v-if="row.stalled" location="bottom end">
          <template #activator="{ props: menu }">
            <v-btn
              v-bind="menu"
              :icon="msMoreVert"
              variant="text"
              size="small"
              :loading="act.isPending.value && act.variables.value?.row.key === row.stalled.key"
              :disabled="
                !row.stalled.actions.retry &&
                !row.stalled.actions.remove &&
                !row.stalled.actions.ignore
              "
              :aria-label="t('dashboard.attention.stalled_menu', { name: row.stalled.name })"
              class="attention__go"
              data-test="stalled-menu"
            />
          </template>
          <v-list density="compact">
            <v-list-item
              v-if="row.stalled.actions.retry"
              :prepend-icon="msRefresh"
              :title="t('dashboard.attention.stalled_retry')"
              data-test="stalled-retry"
              @click="act.mutate({ action: 'retry', row: row.stalled })"
            />
            <v-list-item
              v-if="row.stalled.actions.remove"
              :prepend-icon="msDelete"
              :title="t('dashboard.attention.stalled_remove')"
              base-color="error"
              data-test="stalled-remove"
              @click="askRemove(row.stalled)"
            />
            <v-list-item
              v-if="row.stalled.actions.ignore"
              :prepend-icon="msVisibilityOff"
              :title="t('dashboard.attention.stalled_ignore')"
              data-test="stalled-ignore"
              @click="act.mutate({ action: 'ignore', row: row.stalled })"
            />
          </v-list>
        </v-menu>
        <v-btn
          v-else-if="row.to && row.action"
          :to="row.to"
          :icon="msChevronRight"
          variant="text"
          size="small"
          :aria-label="row.action"
          :title="row.action"
          class="attention__go"
        />
      </li>
    </ul>
    <ConfirmDialog
      v-model="confirmOpen"
      :message="
        t('dashboard.attention.stalled_remove_confirm', {
          name: removing?.name ?? '',
          instance: removing?.arr?.instance ?? '',
        })
      "
      :confirm-label="t('dashboard.attention.stalled_remove')"
      danger
      focus-cancel
      @confirm="confirmRemove"
    />
  </section>
</template>

<style scoped>
.attention {
  /* Remplit la case de la grille de l'accueil ; la liste s'y ajuste (`v-fit`). */
  display: flex;
  box-sizing: border-box;
  flex-direction: column;
  height: 100%;
  padding: 12px 12px 8px 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.attention__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  margin-bottom: 4px;
}
.attention__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 16px;
  font-weight: 600;
}
.attention__count {
  display: grid;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  place-items: center;
  border-radius: 999px;
  background: rgb(var(--v-theme-warning-soft));
  color: rgb(var(--v-theme-warning));
  font-size: 12px;
  font-weight: 700;
}
.attention__list {
  flex: 1 1 auto;
  margin: 0;
  padding: 0;
  list-style: none;
}
.attention__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 6px 0;
  border-top: 1px solid rgb(var(--v-theme-divider));
}
.attention__row:first-child {
  border-top: 0;
}
.attention__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
}
.attention__icon--warning {
  background: rgb(var(--v-theme-warning-soft));
  color: rgb(var(--v-theme-warning));
}
.attention__icon--error {
  background: rgb(var(--v-theme-error-soft));
  color: rgb(var(--v-theme-error));
}
.attention__icon--accent {
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
.attention__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.attention__row-title {
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.attention__detail {
  overflow: hidden;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.attention__go {
  flex: none;
}
</style>
