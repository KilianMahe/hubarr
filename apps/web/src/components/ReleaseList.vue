<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script
  setup
  lang="ts"
  generic="R extends { guid: string; title: string; infoUrl?: string | null }"
>
// Releases d'une recherche interactive, communes à Radarr, Sonarr
// (`ArrReleaseList`) et aux livres audio (#628) : tableau triable sur desktop,
// cartes sur mobile. Le nom de la release ouvre le tableau ; l'appelant
// définit les autres colonnes (`columns`, cellules par les slots
// `cell-<id>`) et la ligne de la carte mobile (slot `meta`). L'ordre par
// défaut est celui reçu (pertinence) ; un en-tête trie la colonne, un
// troisième clic revient à la pertinence. Une release refusée montre ses
// motifs ; « Télécharger » se masque ligne par ligne (`canGrab`), sinon quand
// la page est en lecture seule.
import {
  msArrowDropDown,
  msArrowDropUp,
  msCheck,
  msClose,
  msDownload,
  msErrorFill,
} from './symbols';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { sortReleasesBy, type GrabState, type ReleaseColumn } from './release-sort';
import { vWrite } from '../app/access';

const props = withDefaults(
  defineProps<{
    releases: R[];
    columns: ReleaseColumn<R>[];
    /** État du grab de chaque release (clé : guid). */
    grabs: Record<string, GrabState>;
    /** Release acceptée (sinon : icône d'erreur et motifs). */
    approved: (release: R) => boolean;
    /** Motifs de refus, traduits. */
    rejections: (release: R) => string[];
    /** « Télécharger » proposé ; absent : selon les droits de la page. */
    canGrab?: ((release: R) => boolean) | undefined;
    /** Clés i18n de l'en-tête du nom et du nombre de releases (`{count}`). */
    titleLabel?: string;
    countLabel?: string;
  }>(),
  {
    canGrab: undefined,
    titleLabel: 'media.films.detail.release_col',
    countLabel: 'media.films.detail.releases_count',
  },
);
const emit = defineEmits<{ grab: [release: R] }>();
defineSlots<
  Partial<Record<`cell-${string}`, (scope: { release: R }) => unknown>> & {
    /** Étiquette près du nom (saison, épisodes…). */
    label?: (scope: { release: R }) => unknown;
    /** Ligne de la carte mobile, sous le nom. */
    meta?: (scope: { release: R }) => unknown;
  }
>();
const { t } = useI18n();
const { mdAndUp } = useDisplay();

const TITLE_COLUMN: ReleaseColumn<R> = {
  id: 'title',
  label: '',
  sort: (release) => release.title.toLowerCase(),
};
const sortColumn = ref<ReleaseColumn<R> | null>(null);
const ascending = ref(true);
function sortBy(column: ReleaseColumn<R>): void {
  const firstAscending = column.descendingFirst !== true;
  if (sortColumn.value?.id !== column.id) {
    sortColumn.value = column;
    ascending.value = firstAscending;
  } else if (ascending.value === firstAscending) ascending.value = !firstAscending;
  else sortColumn.value = null;
}
const sorted = computed(() => {
  const valueOf = sortColumn.value?.sort;
  return valueOf === undefined
    ? props.releases
    : sortReleasesBy(props.releases, valueOf, ascending.value);
});
const allColumns = computed(() => [{ ...TITLE_COLUMN, label: props.titleLabel }, ...props.columns]);
function ariaSort(column: ReleaseColumn<R>): 'ascending' | 'descending' | undefined {
  if (column.sort === undefined || sortColumn.value?.id !== column.id) return undefined;
  return ascending.value ? 'ascending' : 'descending';
}

const GRAB_ICONS: Record<GrabState | 'idle', string> = {
  idle: msDownload,
  pending: msDownload,
  done: msCheck,
  failed: msClose,
};
const GRAB_COLORS: Record<GrabState | 'idle', string> = {
  idle: 'primary',
  pending: 'primary',
  done: 'success',
  failed: 'error',
};
function grabLabel(release: R): string {
  return `${t('common.action.download')} — ${release.title}`;
}
function grabState(release: R): GrabState | 'idle' {
  return props.grabs[release.guid] ?? 'idle';
}
/** Valeur de `v-write` : `undefined` laisse décider les droits de la page. */
function grabAllowed(release: R): boolean | undefined {
  return props.canGrab?.(release);
}
</script>

<template>
  <div class="release-list" data-test="release-list">
    <div
      v-if="mdAndUp"
      class="d-flex align-center ga-2 mb-1 text-body-small text-muted"
      data-test="release-toolbar"
    >
      <span>{{ t(countLabel, { count: releases.length }) }}</span>
      <v-spacer />
      <span v-if="sortColumn === null">{{ t('media.films.detail.sorted_by_relevance') }}</span>
      <v-btn
        v-else
        size="small"
        variant="outlined"
        data-test="release-sort-relevance"
        @click="sortColumn = null"
        >{{ t('media.films.detail.sort_by_relevance') }}</v-btn
      >
    </div>
    <v-table v-if="mdAndUp" density="compact" fixed-header class="release-list__table">
      <thead>
        <tr>
          <th
            v-for="column in allColumns"
            :key="column.id"
            :class="{ 'text-end': column.end, 'release-list__sortable': column.sort }"
            :aria-sort="ariaSort(column)"
            :data-test="`release-col-${column.id}`"
            @click="column.sort && sortBy(column)"
          >
            {{ t(column.label) }}
            <v-icon
              v-if="ariaSort(column)"
              :icon="ascending ? msArrowDropUp : msArrowDropDown"
              size="16"
            />
          </th>
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="release in sorted" :key="release.guid" data-test="release-row">
          <td class="release-list__title" :title="release.title">
            <v-icon
              v-if="!approved(release)"
              :icon="msErrorFill"
              color="error"
              size="14"
              class="mr-1"
              :title="rejections(release).join('\n')"
              data-test="release-rejected"
            />
            <a
              v-if="release.infoUrl"
              :href="release.infoUrl"
              target="_blank"
              rel="noopener noreferrer"
              >{{ release.title }}</a
            >
            <template v-else>{{ release.title }}</template>
            <slot name="label" :release="release" />
          </td>
          <td
            v-for="column in columns"
            :key="column.id"
            :class="{ 'text-end': column.end }"
            class="text-no-wrap"
          >
            <slot :name="`cell-${column.id}`" :release="release" />
          </td>
          <td>
            <v-btn
              v-write="grabAllowed(release)"
              :icon="GRAB_ICONS[grabState(release)]"
              :color="
                approved(release) || grabState(release) !== 'idle'
                  ? GRAB_COLORS[grabState(release)]
                  : undefined
              "
              :variant="approved(release) ? 'flat' : 'tonal'"
              size="x-small"
              :loading="grabState(release) === 'pending'"
              :disabled="grabState(release) === 'done'"
              :aria-label="grabLabel(release)"
              data-test="release-grab"
              @click="emit('grab', release)"
            />
          </td>
        </tr>
      </tbody>
    </v-table>
    <v-list v-else density="compact" class="py-0">
      <v-list-item
        v-for="release in sorted"
        :key="release.guid"
        data-test="release-row"
        class="px-0"
      >
        <div class="d-flex align-start ga-2">
          <div class="flex-grow-1 release-list__mobile-body">
            <div class="text-body-small font-weight-medium release-list__wrap">
              <v-icon
                v-if="!approved(release)"
                :icon="msErrorFill"
                color="error"
                size="14"
                :title="rejections(release).join('\n')"
                data-test="release-rejected"
              />
              {{ release.title }}
            </div>
            <div class="d-flex flex-wrap ga-1 align-center mt-1 text-body-small text-muted">
              <slot name="meta" :release="release" />
            </div>
            <div
              v-if="!approved(release) && rejections(release).length > 0"
              class="text-label-small text-error mt-1"
              data-test="release-rejections"
            >
              {{ rejections(release).join(' · ') }}
            </div>
          </div>
          <v-btn
            v-write="grabAllowed(release)"
            :icon="GRAB_ICONS[grabState(release)]"
            :color="GRAB_COLORS[grabState(release)]"
            :variant="approved(release) ? 'flat' : 'tonal'"
            size="small"
            :loading="grabState(release) === 'pending'"
            :disabled="grabState(release) === 'done'"
            :aria-label="grabLabel(release)"
            data-test="release-grab"
            @click="emit('grab', release)"
          />
        </div>
      </v-list-item>
    </v-list>
  </div>
</template>

<style scoped>
/* Chiffres tabulaires (taille, âge, sources, score : design/cinema/DESIGN.md §1.6). */
.release-list {
  font-variant-numeric: tabular-nums;
}
.release-list__table {
  font-size: 0.8rem;
}
/* Hauteur suivant la fenêtre : titre, barre et actions du dialogue déduits. */
.release-list__table :deep(.v-table__wrapper) {
  max-height: max(320px, calc(100dvh - 300px));
}
.release-list__sortable {
  cursor: pointer;
  user-select: none;
}
.release-list__title {
  max-width: 380px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.release-list__title a {
  color: inherit;
}
.release-list__mobile-body {
  min-width: 0;
}
.release-list__wrap {
  overflow-wrap: anywhere;
}
</style>
