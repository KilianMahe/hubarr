<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne du gestionnaire de fichiers d'une série (`SeriesFileManager`) : case,
// chemin, saison, épisode, qualité, langues, groupe, type de release,
// drapeaux, taille, suppression. Composant à part pour que la saisie dans une
// ligne ne fasse rendre qu'elle : avec des centaines de fichiers (7 champs
// chacun), le rendu de tout le tableau à chaque frappe figeait la page. Les
// listes de choix arrivent déjà calculées (mêmes tableaux d'un rendu à
// l'autre) ; les modifications remontent par `patch`, appliqué par le parent.
// Champs montés à la demande : tant que la ligne n'a pas servi, chaque champ
// est un bouton léger qui a l'apparence du champ et affiche sa valeur ; un
// clic (ou le focus au clavier) monte les vrais champs de la ligne, puis
// place le focus dans celui choisi et ouvre sa liste. Monter 7 champs Vuetify
// par fichier bloquait la page plusieurs secondes sur une grosse série.
// En lecture seule (`readonly`, #415) : valeurs en texte, sans case ni
// suppression.
import type { ArrNamedItem } from '@hubarr/shared';
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { msDelete } from '../../components/symbols';
import { seriesSize } from './library';
import type { FileRow } from './series-detail';

interface Item<T> {
  value: T;
  title: string;
}

const props = defineProps<{
  row: FileRow;
  dirty: boolean;
  selected: boolean;
  /** Identifiants des langues de la ligne (tableau gardé tant qu'elles ne changent pas). */
  languageIds: number[];
  seasonItems: Item<number>[];
  episodeItems: Item<number | null>[];
  qualityItems: Item<number>[];
  languageItems: ArrNamedItem[];
  releaseTypeItems: Item<string>[];
  flagItems: Item<number>[];
  readonly?: boolean;
}>();
const emit = defineEmits<{
  patch: [changes: Partial<FileRow>];
  season: [season: number];
  languages: [ids: number[]];
  select: [selected: boolean];
  delete: [];
}>();
const { t } = useI18n();
const field = { density: 'compact', variant: 'outlined', hideDetails: true } as const;

type FieldKey = 'season' | 'episode' | 'quality' | 'languages' | 'group' | 'releaseType' | 'flags';
const rowEl = ref<HTMLTableRowElement | null>(null);
const active = ref(false);
/** Monte les champs de la ligne, puis donne le focus à `key` (et ouvre sa liste au clic). */
async function activate(key: FieldKey, open: boolean): Promise<void> {
  active.value = true;
  await nextTick();
  const cell = rowEl.value?.querySelector<HTMLElement>(`[data-field="${key}"]`);
  cell?.querySelector<HTMLInputElement>('input')?.focus();
  if (open && key !== 'group') {
    cell
      ?.querySelector('.v-field')
      ?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  }
}
const titleOf = <T,>(items: Item<T>[], value: T): string =>
  items.find((item) => item.value === value)?.title ?? '';
/** Valeurs affichées par les boutons tant que les champs ne sont pas montés. */
const labels = computed<Record<FieldKey, string>>(() => ({
  season: titleOf(props.seasonItems, props.row.seasonNumber),
  episode: titleOf(props.episodeItems, props.row.episodeNumber),
  quality: props.row.qualityId === null ? '' : titleOf(props.qualityItems, props.row.qualityId),
  languages: props.row.languages.map((language) => language.name).join(', '),
  group: props.row.releaseGroup,
  releaseType: titleOf(props.releaseTypeItems, props.row.releaseType),
  flags: titleOf(props.flagItems, props.row.indexerFlags),
}));
const FIELD_ORDER: FieldKey[] = [
  'season',
  'episode',
  'quality',
  'languages',
  'group',
  'releaseType',
  'flags',
];
const COLUMN_KEYS: Record<FieldKey, string> = {
  season: 'media.series.filemanager.col_season',
  episode: 'media.series.filemanager.col_episode',
  quality: 'media.series.filemanager.col_quality',
  languages: 'media.series.filemanager.col_languages',
  group: 'media.series.filemanager.col_group',
  releaseType: 'media.series.filemanager.col_version',
  flags: 'media.series.filemanager.col_flags',
};
const WIDTHS: Record<FieldKey, string> = {
  season: 'series-files__narrow',
  episode: 'series-files__wide',
  quality: 'series-files__wide',
  languages: 'series-files__wide',
  group: 'series-files__narrow',
  releaseType: 'series-files__wide',
  flags: 'series-files__wide',
};
</script>

<template>
  <tr ref="rowEl" :class="{ 'series-files__row--dirty': dirty }" data-test="series-file-row">
    <td v-if="!readonly" class="series-files__check">
      <v-checkbox-btn
        :model-value="selected"
        color="service"
        :aria-label="row.path"
        @update:model-value="(value: boolean | null) => emit('select', value === true)"
      />
    </td>
    <td class="series-files__path" :title="row.path">{{ row.path }}</td>
    <template v-if="readonly">
      <td
        v-for="key in FIELD_ORDER"
        :key="key"
        class="series-files__field"
        :data-label="t(COLUMN_KEYS[key])"
      >
        <span
          class="series-files__value"
          :class="WIDTHS[key]"
          :data-test="
            key === 'episode'
              ? 'series-file-episode'
              : key === 'quality'
                ? 'series-file-quality'
                : undefined
          "
          >{{ labels[key] || '—' }}</span
        >
      </td>
    </template>
    <template v-else-if="!active">
      <td
        v-for="key in FIELD_ORDER"
        :key="key"
        class="series-files__field"
        :data-label="t(COLUMN_KEYS[key])"
      >
        <button
          type="button"
          class="series-files__cell"
          :class="[WIDTHS[key], { 'series-files__cell--select': key !== 'group' }]"
          :aria-label="`${t(COLUMN_KEYS[key])} : ${labels[key] || '—'}`"
          :data-test="
            key === 'episode'
              ? 'series-file-episode'
              : key === 'quality'
                ? 'series-file-quality'
                : undefined
          "
          @mousedown.prevent="activate(key, true)"
          @focus="activate(key, false)"
        >
          <span class="series-files__cell-text">{{ labels[key] }}</span>
        </button>
      </td>
    </template>
    <template v-else>
      <td
        class="series-files__field"
        :data-label="t('media.series.filemanager.col_season')"
        data-field="season"
      >
        <v-select
          v-bind="field"
          :model-value="row.seasonNumber"
          :items="seasonItems"
          class="series-files__narrow"
          @update:model-value="(value: number) => emit('season', value)"
        />
      </td>
      <td
        class="series-files__field"
        :data-label="t('media.series.filemanager.col_episode')"
        data-field="episode"
      >
        <v-select
          v-bind="field"
          :model-value="row.episodeNumber"
          :items="episodeItems"
          class="series-files__wide"
          data-test="series-file-episode"
          @update:model-value="(value: number | null) => emit('patch', { episodeNumber: value })"
        />
      </td>
      <td
        class="series-files__field"
        :data-label="t('media.series.filemanager.col_quality')"
        data-field="quality"
      >
        <v-select
          v-bind="field"
          :model-value="row.qualityId"
          :items="qualityItems"
          class="series-files__wide"
          data-test="series-file-quality"
          @update:model-value="(value: number | null) => emit('patch', { qualityId: value })"
        />
      </td>
      <td
        class="series-files__field"
        :data-label="t('media.series.filemanager.col_languages')"
        data-field="languages"
      >
        <v-select
          v-bind="field"
          :model-value="languageIds"
          :items="languageItems"
          item-title="name"
          item-value="id"
          multiple
          chips
          class="series-files__wide"
          @update:model-value="(ids: number[]) => emit('languages', ids)"
        />
      </td>
      <td
        class="series-files__field"
        :data-label="t('media.series.filemanager.col_group')"
        data-field="group"
      >
        <v-text-field
          v-bind="field"
          :model-value="row.releaseGroup"
          class="series-files__narrow"
          @update:model-value="(value: string) => emit('patch', { releaseGroup: value })"
        />
      </td>
      <td
        class="series-files__field"
        :data-label="t('media.series.filemanager.col_version')"
        data-field="releaseType"
      >
        <v-select
          v-bind="field"
          :model-value="row.releaseType"
          :items="releaseTypeItems"
          class="series-files__wide"
          @update:model-value="(value: string) => emit('patch', { releaseType: value })"
        />
      </td>
      <td
        class="series-files__field"
        :data-label="t('media.series.filemanager.col_flags')"
        data-field="flags"
      >
        <v-select
          v-bind="field"
          :model-value="row.indexerFlags"
          :items="flagItems"
          class="series-files__wide"
          @update:model-value="(value: number) => emit('patch', { indexerFlags: value })"
        />
      </td>
    </template>
    <td
      class="series-files__size text-no-wrap text-muted"
      :data-label="t('media.series.filemanager.col_size')"
    >
      {{ seriesSize(t, row.size) }}
    </td>
    <td v-if="!readonly" class="series-files__delete">
      <v-btn
        :icon="msDelete"
        size="x-small"
        variant="text"
        color="error"
        :aria-label="t('media.series.detail.delete_file')"
        :title="t('media.series.detail.delete_file')"
        data-test="series-file-delete"
        @click="emit('delete')"
      />
    </td>
  </tr>
</template>

<style scoped>
/* Bouton qui tient la place d'un champ non monté : même cadre que les champs
   compacts du tableau (48 px, texte 16 px, retrait 16 px, contour `line`,
   rayon des champs, flèche des listes), pour que la ligne ne bouge pas quand
   ses vrais champs sont montés. */
.series-files__cell {
  display: flex;
  align-items: center;
  width: 100%;
  height: 48px;
  padding: 0 14px 0 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-field);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 1rem;
  text-align: start;
  cursor: pointer;
}
.series-files__cell:hover {
  border-color: rgb(var(--v-theme-on-surface));
}
.series-files__cell:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
.series-files__cell-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Valeur en lecture seule : texte sur une ligne, coupé s'il déborde. */
.series-files__value {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Flèche des listes, dessinée en CSS (pas de composant par cellule). */
.series-files__cell--select::after {
  content: '';
  flex: none;
  width: 0;
  height: 0;
  margin-inline-start: 8px;
  border-top: 5px solid currentColor;
  border-inline: 5px solid transparent;
  opacity: 0.7;
}
</style>
