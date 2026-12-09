<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Éditeur des droits d'un compte : une ligne par service configuré (une par
// instance pour Radarr/Sonarr), regroupées par famille, niveau aucun, lecture
// ou écriture, et demande pour Seerr ; « Tout » applique aucun, lecture ou
// écriture à toutes les lignes. Partagé par la fenêtre d'un compte et
// l'import depuis Plex.
import {
  accessLevelsFor,
  type AccessLevel,
  type ServiceId,
  type UserPermissions,
} from '@hubarr/shared';
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSessionStore } from '../../app/stores/session';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { permissionGroups } from './users-api';

const permissions = defineModel<UserPermissions>({ required: true });

const { t } = useI18n();
const session = useSessionStore();

type Choice = AccessLevel | 'none';
/** Niveaux de « Tout » : communs à tous les services. */
const choices: Choice[] = ['none', 'read', 'write'];
const choicesFor = (service: ServiceId): Choice[] => ['none', ...accessLevelsFor(service)];
const groups = computed(() => permissionGroups(session.services, permissions.value));

// Le modèle n'est relu qu'au rendu suivant du parent : la dernière valeur
// émise sert de base aux modifications faites d'ici là.
let draft: UserPermissions | null = null;
watch(permissions, () => {
  draft = null;
});

function levelOf(key: string): Choice {
  return permissions.value[key] ?? 'none';
}

function withLevel(base: UserPermissions, key: string, choice: Choice): UserPermissions {
  const rest = Object.entries(base).filter(([granted]) => granted !== key);
  return Object.fromEntries(choice === 'none' ? rest : [...rest, [key, choice]]);
}

function emit(next: UserPermissions): void {
  draft = next;
  permissions.value = next;
}

function setLevel(key: string, choice: Choice): void {
  emit(withLevel(draft ?? permissions.value, key, choice));
}

/** Même niveau sur toutes les lignes affichées. */
function setAll(choice: Choice): void {
  let next = draft ?? permissions.value;
  for (const group of groups.value)
    for (const row of group.rows) next = withLevel(next, row.key, choice);
  emit(next);
}
</script>

<template>
  <div data-test="user-permissions">
    <div class="d-flex flex-wrap align-center ga-2 mb-2">
      <h3 class="permission-title flex-grow-1">{{ t('users.permissions.title') }}</h3>
      <span class="text-label-medium text-muted">{{ t('users.permissions.set_all') }}</span>
      <v-btn
        v-for="choice in choices"
        :key="choice"
        size="small"
        variant="text"
        :data-test="`user-permissions-all-${choice}`"
        @click="setAll(choice)"
        >{{ t(`users.level.${choice}`) }}</v-btn
      >
    </div>
    <p class="permission-hint">{{ t('users.permissions.hint') }}</p>
    <p v-if="groups.length === 0" class="text-body-medium text-muted">
      {{ t('users.permissions.no_service') }}
    </p>
    <div v-for="group in groups" :key="group.family" class="mb-3">
      <h4 class="hb-micro-label mb-1">{{ t(`sidebar.family.${group.family}`) }}</h4>
      <div
        v-for="row in group.rows"
        :key="row.key"
        class="permission-row"
        :data-test="`permission-${row.key}`"
      >
        <span class="permission-row__label text-truncate">{{ row.label }}</span>
        <SegmentedControl
          :model-value="levelOf(row.key)"
          :options="
            choicesFor(row.service).map((choice) => ({
              value: choice,
              label: t(`users.level.${choice}`),
              dataTest: `permission-${row.key}-${choice}`,
            }))
          "
          :aria-label="row.label"
          @update:model-value="(value: Choice) => setLevel(row.key, value)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Titre en Sora 15, familles en micro-libellés, une ligne par service
   (libellé à gauche, segmenté à droite) séparée par `line`. */
.permission-title {
  font-family: var(--hb-font-heading);
  font-size: 15px;
  font-weight: 700;
}
.permission-hint {
  margin: 0 0 12px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
.permission-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.permission-row__label {
  min-width: 0;
  flex: 1 1 160px;
  font-size: 0.875rem;
  font-weight: 600;
}
</style>
