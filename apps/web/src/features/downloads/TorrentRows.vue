<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Lignes de la liste des torrents (`createRow`/`updateRow` de l'original ;
// design/cinema/DESIGN.md §4 Téléchargements, `PC-Telechargements`,
// `B2-Telechargements`) en trois vues :
// - tableau : carte sans padding, en-tête de 44 px, lignes de 60 px, colonnes
//   triables (nom et badge de catégorie, taille, rail de progression, débits,
//   seeds, ratio, ajout), pause et suppression en boutons de 44 px ;
// - liste : une carte au rayon 24 par torrent (nom et catégorie, ligne de
//   méta, rail de 8 px et pourcentage, pause et suppression en ronds de 44 px
//   en contour) ;
// - compacte : une ligne par torrent dans une carte (nom, rail, actions).
// Sélection par case (toujours visible sur PC, en sélection sur mobile),
// Maj+clic = plage ; clic sur la ligne = fiche ; badge de catégorie
// Radarr/Sonarr cliquable (résolution) ; page de la release sur l'indexeur
// (#428) en tête des actions, en lecture seule aussi. Mobile (P5b.4, E3) : appui long =
// sélection ; pendant une sélection, un appui court ajoute ou retire la ligne
// au lieu d'ouvrir la fiche.
import {
  torrentPipelineOf,
  type Torrent,
  type TorrentClientId,
  type TorrentSort,
} from '@hubarr/shared';
import { msDelete, msPauseFill, msPlayArrowFill } from '../../components/symbols';
import { computed } from 'vue';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import { vLongPress } from '../../app/long-press';
import ReleasePageButton from '../../components/ReleasePageButton.vue';
import DownloadRail from './DownloadRail.vue';
import { type TorrentView } from './torrents';
import { torrentTone } from './unified';
import { useTorrentI18n } from './use-torrent-i18n';
import { vWrite } from '../../app/access';

const props = defineProps<{
  client: TorrentClientId;
  torrents: Torrent[];
  view: TorrentView;
  selected: ReadonlySet<string>;
  /** Sélection en cours (mode sélection ou au moins un torrent choisi). */
  selecting: boolean;
  sort: TorrentSort;
  desc: boolean;
  resolving: string | null;
  /** Page de la release sur l'indexeur, par empreinte (#428). */
  infoUrls: Record<string, string>;
}>();
const emit = defineEmits<{
  open: [hash: string];
  toggle: [hash: string, range: boolean];
  action: [hash: string, action: 'pause' | 'resume' | 'delete'];
  resolve: [torrent: Torrent];
  sort: [sort: TorrentSort];
}>();
const format = useFormat();
const { smAndDown } = useDisplay();
const { tk, tl, duration, age } = useTorrentI18n(() => props.client);

const ALL_COLUMNS: { key: TorrentSort; label: string; mobile?: true; num?: true }[] = [
  { key: 'name', label: 'table.name', mobile: true },
  { key: 'size', label: 'table.size', num: true },
  { key: 'progress', label: 'table.progress', mobile: true },
  { key: 'dlspeed', label: 'table.dl_speed', num: true },
  { key: 'upspeed', label: 'table.up_speed', num: true },
  { key: 'seeds', label: 'table.seeds', num: true },
  { key: 'ratio', label: 'table.ratio', num: true },
  { key: 'added', label: 'table.added', num: true },
];
// Mobile (P5d.6, V31) : nom (taille et débits en dessous), progression et
// actions ; les autres colonnes sont dans la fiche du torrent.
const columns = computed(() =>
  smAndDown.value ? ALL_COLUMNS.filter((col) => col.mobile) : ALL_COLUMNS,
);
/** Cases : toujours sur PC, seulement pendant une sélection sur mobile. */
const showCheck = computed(() => !smAndDown.value || props.selecting);

/** Badge de catégorie : Radarr (warning) ou Sonarr (info), cliquable pour ouvrir la fiche. */
function categoryTone(category: string): string {
  const pipeline = torrentPipelineOf(category);
  return pipeline === 'radarr' ? 'warning' : pipeline === 'sonarr' ? 'info' : 'neutral';
}
function categoryTitle(category: string): string | undefined {
  const pipeline = torrentPipelineOf(category);
  if (pipeline === 'radarr') return tk('row.title_radarr');
  if (pipeline === 'sonarr') return tk('row.title_sonarr');
  return undefined;
}
const speed = (value: number) => (value > 0 ? format.speed(value) : '—');
/** Ligne de méta d'une carte : taille, puis débit, fin estimée ou état. */
function meta(t: Torrent): string[] {
  const parts = [format.bytes(t.size)];
  if (t.state === 'downloading') {
    if (t.dlSpeed > 0) parts.push(`↓ ${format.speed(t.dlSpeed)}`);
    if (t.eta !== null) parts.push(duration(t.eta));
  } else if (t.state === 'seeding' && t.upSpeed > 0) parts.push(`↑ ${format.speed(t.upSpeed)}`);
  else parts.push(tk(`state.${t.state}`));
  return parts;
}
/** Détail de la vue liste sur grand écran : seeds, ratio, ancienneté. */
function details(t: Torrent): string[] {
  const parts = [
    `${tk('table.seeds')} ${t.seeds}/${t.leechs}`,
    `${tk('table.ratio')} ${t.ratio.toFixed(2)}`,
  ];
  if (t.addedOn !== null) parts.push(age(t.addedOn));
  return parts;
}
const toggleLabel = (t: Torrent) =>
  tk(t.state === 'paused' ? 'row.resume_title' : 'row.pause_title');

function onRowClick(event: Event, hash: string): void {
  const target = event.target as HTMLElement | null;
  if (target?.closest('[data-row-stop]')) return;
  if (smAndDown.value && props.selecting) emit('toggle', hash, false);
  else emit('open', hash);
}
function onCategory(t: Torrent): void {
  if (torrentPipelineOf(t.category) !== null) emit('resolve', t);
}
</script>

<template>
  <div :data-view="view" class="torrent-rows" data-test="torrent-rows">
    <!-- Tableau -->
    <div v-if="view === 'table'" class="torrent-rows__card">
      <v-table hover class="torrent-table" :class="{ 'torrent-table--mobile': smAndDown }">
        <thead>
          <tr>
            <th v-if="showCheck" class="torrent-table__check" />
            <th
              v-for="col in columns"
              :key="col.label"
              :class="[`torrent-table__col-${col.key}`, { 'text-end': col.num }]"
              :aria-sort="sort === col.key ? (desc ? 'descending' : 'ascending') : undefined"
            >
              <button
                type="button"
                class="th-sort text-no-wrap"
                :class="{ 'th-sort--active': sort === col.key }"
                @click="emit('sort', col.key)"
              >
                {{ tk(col.label) }}<span v-if="sort === col.key">{{ desc ? ' ↓' : ' ↑' }}</span>
              </button>
            </th>
            <th class="torrent-table__actions text-end">
              <span class="d-sr-only">{{ tk('table.actions') }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="t in torrents"
            :key="t.hash"
            v-long-press="() => !selected.has(t.hash) && emit('toggle', t.hash, false)"
            class="cursor-pointer"
            :class="{ 'torrent-table__row--selected': selected.has(t.hash) }"
            data-test="torrent-row"
            :data-hash="t.hash"
            @click="onRowClick($event, t.hash)"
          >
            <td v-if="showCheck" data-row-stop>
              <v-checkbox-btn
                v-write
                :model-value="selected.has(t.hash)"
                :aria-label="t.name"
                density="compact"
                @click.stop="emit('toggle', t.hash, ($event as MouseEvent).shiftKey)"
              />
            </td>
            <td class="torrent-table__name" :title="t.name">
              <div class="torrent-name">
                <span class="torrent-name__text text-truncate">{{ t.name }}</span>
                <button
                  v-if="t.category"
                  type="button"
                  class="torrent-cat"
                  :class="`torrent-cat--${categoryTone(t.category)}`"
                  :title="categoryTitle(t.category)"
                  :disabled="torrentPipelineOf(t.category) === null"
                  data-row-stop
                  data-test="torrent-category"
                  @click.stop="onCategory(t)"
                >
                  <v-progress-circular
                    v-if="resolving === t.hash"
                    indeterminate
                    size="10"
                    width="2"
                  />
                  {{ resolving === t.hash ? tk('toast.cat_resolve_search') : t.category }}
                </button>
              </div>
              <div
                v-if="smAndDown"
                class="torrent-meta text-truncate num"
                data-test="torrent-row-meta"
              >
                {{ meta(t).join(' · ') }}
              </div>
            </td>
            <td v-if="!smAndDown" class="num text-end">{{ format.bytes(t.size) }}</td>
            <td class="torrent-table__progress">
              <DownloadRail :value="t.progress" :tone="torrentTone(t)" :label="t.name" />
            </td>
            <template v-if="!smAndDown">
              <td class="num text-end">{{ speed(t.dlSpeed) }}</td>
              <td class="num text-end">{{ speed(t.upSpeed) }}</td>
              <td class="num text-end">{{ t.seeds }}</td>
              <td class="num text-end">{{ t.ratio.toFixed(2) }}</td>
              <td
                class="num text-end"
                :title="
                  t.addedOn === null
                    ? undefined
                    : tl('row.title_added_tpl', { DATE: format.dateTime(t.addedOn * 1000) ?? '' })
                "
              >
                {{ t.addedOn === null ? '—' : format.date(t.addedOn * 1000) }}
              </td>
            </template>
            <td class="text-end text-no-wrap" data-row-stop>
              <ReleasePageButton
                v-if="infoUrls[t.hash]"
                :url="infoUrls[t.hash] ?? ''"
                :name="t.name"
                size="default"
                data-test="torrent-release-page"
              />
              <v-btn
                v-write
                :icon="t.state === 'paused' ? msPlayArrowFill : msPauseFill"
                variant="text"
                :aria-label="toggleLabel(t)"
                :title="toggleLabel(t)"
                data-test="torrent-toggle"
                @click="emit('action', t.hash, t.state === 'paused' ? 'resume' : 'pause')"
              />
              <v-btn
                v-write
                :icon="msDelete"
                variant="text"
                color="error"
                :aria-label="tk('row.delete_title')"
                :title="tk('row.delete_title')"
                data-test="torrent-delete"
                @click="emit('action', t.hash, 'delete')"
              />
            </td>
          </tr>
        </tbody>
      </v-table>
    </div>

    <!-- Liste (cartes) et vue compacte (lignes d'une carte) -->
    <div
      v-else
      class="torrent-cards"
      :class="{ 'torrent-cards--compact torrent-rows__card': view === 'compact' }"
    >
      <article
        v-for="t in torrents"
        :key="t.hash"
        v-long-press="() => !selected.has(t.hash) && emit('toggle', t.hash, false)"
        class="torrent-card"
        :class="{ 'torrent-card--selected': selected.has(t.hash) }"
        data-test="torrent-row"
        :data-hash="t.hash"
        @click="onRowClick($event, t.hash)"
      >
        <div class="torrent-card__head">
          <div v-if="showCheck" class="torrent-card__check" data-row-stop>
            <v-checkbox-btn
              v-write
              :model-value="selected.has(t.hash)"
              :aria-label="t.name"
              density="compact"
              @click.stop="emit('toggle', t.hash, ($event as MouseEvent).shiftKey)"
            />
          </div>
          <div class="torrent-card__title">
            <div class="torrent-name">
              <button
                type="button"
                class="torrent-name__text torrent-name__open text-truncate"
                :title="t.name"
                data-row-stop
                @click.stop="
                  smAndDown && selecting ? emit('toggle', t.hash, false) : emit('open', t.hash)
                "
              >
                {{ t.name }}
              </button>
              <button
                v-if="t.category"
                type="button"
                class="torrent-cat"
                :class="`torrent-cat--${categoryTone(t.category)}`"
                :title="categoryTitle(t.category)"
                :disabled="torrentPipelineOf(t.category) === null"
                data-row-stop
                data-test="torrent-category"
                @click.stop="onCategory(t)"
              >
                <v-progress-circular
                  v-if="resolving === t.hash"
                  indeterminate
                  size="10"
                  width="2"
                />
                {{ resolving === t.hash ? tk('toast.cat_resolve_search') : t.category }}
              </button>
            </div>
            <div v-if="view === 'list'" class="torrent-meta num" data-test="torrent-row-meta">
              <span>{{ meta(t).join(' · ') }}</span>
              <span v-if="!smAndDown" class="torrent-meta__more">{{ details(t).join(' · ') }}</span>
            </div>
          </div>
        </div>
        <div class="torrent-card__foot">
          <DownloadRail
            :value="t.progress"
            :tone="torrentTone(t)"
            :label="t.name"
            class="torrent-card__rail"
          />
          <div class="torrent-card__actions" data-row-stop>
            <ReleasePageButton
              v-if="infoUrls[t.hash]"
              :url="infoUrls[t.hash] ?? ''"
              :name="t.name"
              size="default"
              :variant="view === 'list' ? 'outlined' : 'text'"
              data-test="torrent-release-page"
            />
            <v-btn
              v-write
              :icon="t.state === 'paused' ? msPlayArrowFill : msPauseFill"
              :variant="view === 'list' ? 'outlined' : 'text'"
              :aria-label="toggleLabel(t)"
              :title="toggleLabel(t)"
              data-test="torrent-toggle"
              @click.stop="emit('action', t.hash, t.state === 'paused' ? 'resume' : 'pause')"
            />
            <v-btn
              v-write
              :icon="msDelete"
              :variant="view === 'list' ? 'outlined' : 'text'"
              color="error"
              :aria-label="tk('row.delete_title')"
              :title="tk('row.delete_title')"
              data-test="torrent-delete"
              @click.stop="emit('action', t.hash, 'delete')"
            />
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* Carte sans padding du tableau et de la vue compacte. */
.torrent-rows__card {
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.th-sort {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.th-sort--active {
  color: rgb(var(--v-theme-on-surface));
}
/* Tableau (`PC-Telechargements`) : lignes de 60 px, colonnes de la maquette. */
.torrent-table {
  --v-table-row-height: 60px;
  background: transparent;
}
.torrent-table :deep(table) {
  table-layout: fixed;
  min-width: 1060px;
}
.torrent-table__check {
  width: 48px;
}
.torrent-table__col-size {
  width: 88px;
}
.torrent-table__col-progress {
  width: 180px;
}
.torrent-table__col-dlspeed,
.torrent-table__col-upspeed {
  width: 96px;
}
.torrent-table__col-seeds,
.torrent-table__col-ratio {
  width: 68px;
}
.torrent-table__col-added {
  width: 104px;
}
.torrent-table__actions {
  /* Page de la release (#428), pause et suppression. */
  width: 164px;
}
.torrent-table__row--selected > td {
  background: rgb(var(--v-theme-surface-active));
}
/* Mobile : le nom prend la place restante et se tronque (V31). */
.torrent-table--mobile :deep(table) {
  min-width: 0;
}
.torrent-table--mobile .torrent-table__check {
  width: 40px;
}
.torrent-table--mobile .torrent-table__col-progress {
  width: 120px;
}
.torrent-table--mobile .torrent-table__actions {
  width: 152px;
}
.torrent-table--mobile :deep(td),
.torrent-table--mobile :deep(th) {
  padding-inline: 6px !important;
}
.torrent-name {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.torrent-name__text {
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 700;
}
.torrent-name__open {
  flex: 0 1 auto;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  text-align: start;
  cursor: pointer;
}
.torrent-name__open:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
/* Badge de catégorie : pilule de 24 px, `movies` warning, `tv` info. */
.torrent-cat {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 24px;
  max-width: 50%;
  padding: 0 10px;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
  font: inherit;
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
  cursor: pointer;
}
.torrent-cat:disabled {
  cursor: default;
}
.torrent-cat:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
.torrent-cat--warning {
  background: rgb(var(--v-theme-warning-soft));
  color: rgb(var(--v-theme-warning));
}
.torrent-cat--info {
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
}
.torrent-cat--neutral {
  background: rgb(var(--v-theme-neutral-soft));
  color: rgb(var(--v-theme-muted));
}
.torrent-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  margin-top: 4px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
/* Cartes (vue liste) : rayon 24, gap 12 ; ronds de 44 px en contour. */
.torrent-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.torrent-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: var(--hb-card-padding);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
}
.torrent-card--selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-surface-active));
}
.torrent-card__head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}
.torrent-card__check {
  flex: none;
  margin: -6px 0 -6px -6px;
}
.torrent-card__title {
  flex: 1 1 auto;
  min-width: 0;
}
.torrent-card__title .torrent-name {
  justify-content: space-between;
}
.torrent-card__foot {
  display: flex;
  align-items: center;
  gap: 12px;
}
.torrent-card__rail {
  flex: 1 1 auto;
}
.torrent-card__actions {
  display: flex;
  flex: none;
  gap: 8px;
}
/* Vue compacte : lignes d'une seule carte, séparées par `divider`. */
.torrent-cards--compact {
  gap: 0;
}
.torrent-cards--compact .torrent-card {
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 6px 12px;
  border: 0;
  border-radius: 0;
  background: transparent;
}
.torrent-cards--compact .torrent-card + .torrent-card {
  border-top: 1px solid rgb(var(--v-theme-divider));
}
.torrent-cards--compact .torrent-card--selected {
  background: rgb(var(--v-theme-surface-active));
}
.torrent-cards--compact .torrent-card__head {
  flex: 1 1 auto;
  align-items: center;
}
.torrent-cards--compact .torrent-card__title .torrent-name {
  justify-content: flex-start;
}
.torrent-cards--compact .torrent-card__foot {
  flex: 0 0 auto;
  width: min(320px, 45%);
}
.torrent-cards--compact .torrent-card__actions {
  gap: 0;
}
@media (max-width: 599px) {
  .torrent-cards--compact .torrent-card {
    flex-wrap: wrap;
  }
  .torrent-cards--compact .torrent-card__foot {
    width: 100%;
  }
}
</style>
