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
// bloqué n'est pas répété en ligne « import ». Ticket #413 : le bloc ne
// propose que ce que le compte peut traiter (droit d'écriture sur le service,
// services injoignables pour les admins ; le serveur filtre déjà manquants,
// indexeurs et téléchargements bloqués), et toute la ligne est l'action :
// lien ou bouton de menu, un seul élément focalisable, chevron décoratif
// (libellé de l'action lu après le contenu et en infobulle). La liste
// s'ajuste à la case du widget.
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
import AttentionRowLine from './AttentionRowLine.vue';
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
// Imports à traiter : seulement sur les instances que le compte peut modifier.
const problems = computed(() =>
  queue.problems.value.filter(
    (row) =>
      session.can(row.service, row.slug, 'write') &&
      !stalledIds.value.has(row.item.downloadId?.toLowerCase() ?? ''),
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
  // Demandes : les examiner (approuver, refuser) demande l'écriture sur Seerr.
  const pending = requests.data.value?.available ? requests.data.value.total : 0;
  if (pending > 0 && session.can('seerr', null, 'write'))
    list.push({
      key: 'requests',
      tone: 'accent',
      icon: msInbox,
      title: t('dashboard.attention.requests', { count: pending }),
      detail: 'Seerr',
      action: t('dashboard.attention.requests_action'),
      to: { name: 'seerr' },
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
      // Films : la page s'ouvre sur le filtre « Sorti », même règle que le compte (#564).
      to:
        row.service === 'radarr'
          ? { name: 'radarr-missing', params: { slug: row.slug }, query: { status: 'released' } }
          : { name: 'sonarr-missing', params: { slug: row.slug } },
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
  // Services injoignables : seul un admin peut les vérifier (réglages).
  const down = session.isAdmin && health.data.value ? healthRows(health.data.value) : [];
  for (const row of down) {
    if (row.state) continue;
    list.push({
      key: `down-${row.key}`,
      tone: 'error',
      icon: msError,
      title: t('sidebar.health.incident', { name: row.name }),
      detail: t('dashboard.attention.down_detail'),
      action: t('dashboard.attention.down_action'),
      to: SETTINGS_SERVICES_LOCATION,
    });
  }
  return list;
});
/** Téléchargement bloqué avec au moins une action pour le compte. */
const actionable = (row: StalledDownload) =>
  row.actions.retry || row.actions.remove || row.actions.ignore;

/** Action en cours sur ce téléchargement bloqué. */
const busy = (row: StalledDownload) =>
  act.isPending.value && act.variables.value?.row.key === row.key;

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
        <v-menu v-if="row.stalled && actionable(row.stalled)" location="bottom end">
          <template #activator="{ props: menu }">
            <button
              v-bind="menu"
              type="button"
              class="attention__main"
              :aria-busy="busy(row.stalled) || undefined"
              :title="t('dashboard.attention.stalled_menu', { name: row.stalled.name })"
              data-test="stalled-menu"
            >
              <AttentionRowLine
                :tone="row.tone"
                :icon="row.icon"
                :title="row.title"
                :detail="row.detail"
                :trailing="msMoreVert"
                :busy="busy(row.stalled)"
                :action="t('dashboard.attention.stalled_menu', { name: row.stalled.name })"
              />
            </button>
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
        <router-link
          v-else-if="row.to && row.action"
          :to="row.to"
          class="attention__main"
          :title="row.action"
          data-test="attention-open"
        >
          <AttentionRowLine
            :tone="row.tone"
            :icon="row.icon"
            :title="row.title"
            :detail="row.detail"
            :trailing="msChevronRight"
            :action="row.action"
          />
        </router-link>
        <div v-else class="attention__main attention__main--static">
          <AttentionRowLine
            :tone="row.tone"
            :icon="row.icon"
            :title="row.title"
            :detail="row.detail"
          />
        </div>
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
  border-top: 1px solid rgb(var(--v-theme-divider));
}
.attention__row:first-child {
  border-top: 0;
}
/* Toute la ligne est l'action (#413) : lien ou bouton de menu. Positionnée :
   le libellé d'action `d-sr-only` (absolu) reste dans la ligne, sans déborder
   de la case quand `v-fit` masque la ligne. */
.attention__main {
  position: relative;
  display: flex;
  box-sizing: border-box;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 6px 0 6px 4px;
  border: 0;
  border-radius: var(--hb-radius-control);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
}
.attention__main:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.attention__main:focus-visible {
  outline-offset: -2px;
}
.attention__main--static {
  cursor: default;
}
.attention__main--static:hover {
  background: transparent;
}
</style>
