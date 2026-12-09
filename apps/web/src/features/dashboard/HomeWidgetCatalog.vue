<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fenêtre « Ajouter des widgets » du mode édition de l'accueil
// (design/cinema/DESIGN.md §4, planches `PC-Ajout-Widgets` et `B2-Add`) :
// widgets utilisables et absents de la disposition, rangés par groupe ;
// l'intertitre cite les services configurés du groupe (« Téléchargements ·
// qBittorrent »). On en coche un ou plusieurs, puis « Ajouter N widgets » les
// place à la fin, à leur taille par défaut.
//
// Aperçu : le widget survolé, focalisé ou coché en dernier est rendu tel
// quel, avec les données du compte (slot `preview`, même rendu que la
// grille), inerte et caché aux lecteurs d'écran.
// - PC (fenêtre de 900 px) : liste à gauche, aperçu à droite à la taille par
//   défaut du widget (« 12 × 2 »), réduit pour tenir dans le volet.
// - Mobile (feuille du bas) : aperçu en tête, dans une grille de 2 × 2 cases
//   (cases libres en pointillés), avec le choix de la taille S, M ou L de
//   l'ajout ; liste dessous, pied fixe.
import {
  HOME_MOBILE_SPANS,
  HOME_WIDGET_SIZES,
  defaultWidget,
  type HomeMobileSize,
  type HomeWidgetId,
} from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { isConfigured, serviceLabel } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import {
  HOME_MOBILE_GRID_GAP,
  HOME_PREVIEW_MOBILE_WIDTH,
  mobilePixelSize,
  previewScale,
  widgetPixelSize,
} from './home-grid';
import {
  HOME_WIDGET_DEFS,
  HOME_WIDGET_GROUP,
  groupServices,
  groupedCatalog,
  type HomeWidgetGroup,
} from './home-widgets';
import WidgetSizeProvider from './WidgetSizeProvider.vue';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ addable: readonly HomeWidgetId[] }>();
const emit = defineEmits<{
  add: [ids: HomeWidgetId[], sizes: Partial<Record<HomeWidgetId, HomeMobileSize>>];
}>();
defineSlots<{ preview(props: { id: HomeWidgetId }): unknown }>();
const { t } = useI18n();
const { smAndDown } = useDisplay();
const session = useSessionStore();

const selected = ref<HomeWidgetId[]>([]);
/** Widget montré dans l'aperçu. */
const previewed = ref<HomeWidgetId | null>(null);
/** Taille mobile choisie dans l'aperçu, par widget (sinon sa taille par défaut). */
const mobileSizes = ref<Partial<Record<HomeWidgetId, HomeMobileSize>>>({});
// Chaque ouverture repart d'une sélection vide, aperçu sur le premier widget.
watch(open, (value) => {
  if (!value) return;
  selected.value = [];
  mobileSizes.value = {};
  previewed.value = props.addable[0] ?? null;
});
const groups = computed(() => groupedCatalog(props.addable));

/** Intertitre : nom du groupe, puis ses services configurés. */
function groupTitle(group: HomeWidgetGroup): string {
  const name = t(`dashboard.layout.catalog.group.${group}`);
  const services = groupServices(group, (id) => isConfigured(session.services, id));
  return services.length === 0
    ? name
    : t('dashboard.layout.catalog.group_services', {
        group: name,
        services: services.map(serviceLabel).join(', '),
      });
}

function toggle(id: HomeWidgetId): void {
  previewed.value = id;
  selected.value = selected.value.includes(id)
    ? selected.value.filter((other) => other !== id)
    : [...selected.value, id];
}
function confirm(): void {
  // Ordre du catalogue, pas celui des clics.
  const chosen = props.addable.filter((id) => selected.value.includes(id));
  if (chosen.length === 0) return;
  emit('add', chosen, smAndDown.value ? { ...mobileSizes.value } : {});
  open.value = false;
}

// ── Taille de l'aperçu ──────────────────────────────────────────────────────
const size = computed(() => (previewed.value === null ? null : defaultWidget(previewed.value)));
/** Taille mobile de l'aperçu (et de l'ajout). */
const mobileSize = computed<HomeMobileSize>(() =>
  previewed.value === null
    ? 's'
    : (mobileSizes.value[previewed.value] ?? HOME_WIDGET_SIZES[previewed.value].m.default),
);
function setMobileSize(m: HomeMobileSize): void {
  if (previewed.value !== null) mobileSizes.value = { ...mobileSizes.value, [previewed.value]: m };
}
const mobileOptions = computed(() =>
  (['s', 'm', 'l'] as const).map((m) => ({
    value: m,
    label: t(`dashboard.layout.mobile_size_short.${m}`),
    ariaLabel: t(`dashboard.layout.mobile_size.${m}`),
    disabled: previewed.value === null || !HOME_WIDGET_SIZES[previewed.value].m.allowed.includes(m),
    dataTest: `layout-catalog-size-${m}`,
  })),
);
/** Cases libres de la grille mobile 2 × 2 de l'aperçu (pointillés). */
const ghosts = computed(() => {
  const span = HOME_MOBILE_SPANS[mobileSize.value];
  return 4 - span.w * span.h;
});

// PC : widget à sa taille par défaut, réduit pour tenir dans le cadre (en
// entier, jamais rogné). Mobile : grille 2 × 2 d'un écran de téléphone,
// réduite à la largeur de l'aperçu.
const pixels = computed(() => {
  if (!size.value) return null;
  return smAndDown.value
    ? mobilePixelSize(mobileSize.value)
    : widgetPixelSize(size.value.w, size.value.h);
});
const mobileGrid = mobilePixelSize('l');
const frame = ref<HTMLElement | null>(null);
const box = ref({ width: 0, height: 0 });
const observer =
  typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(([entry]) => {
        if (entry) box.value = { width: entry.contentRect.width, height: entry.contentRect.height };
      });
watch(frame, (element, previous) => {
  if (previous) observer?.unobserve(previous);
  if (element) observer?.observe(element);
});
onBeforeUnmount(() => observer?.disconnect());
/** Hauteur maximale de la grille de l'aperçu mobile : la liste garde sa place. */
const MOBILE_PREVIEW_MAX_HEIGHT = 200;
const scale = computed(() => {
  if (smAndDown.value)
    return Math.min(
      1,
      MOBILE_PREVIEW_MAX_HEIGHT / mobileGrid.height,
      box.value.width > 0 ? box.value.width / HOME_PREVIEW_MOBILE_WIDTH : 1,
    );
  return pixels.value ? previewScale(pixels.value, box.value) : 1;
});
/** Boîte extérieure à la taille réduite. */
const stageStyle = computed(() => {
  const real = smAndDown.value ? mobileGrid : pixels.value;
  return real
    ? { width: `${real.width * scale.value}px`, height: `${real.height * scale.value}px` }
    : {};
});
/** Contenu à sa taille réelle, réduit. */
const innerStyle = computed(() => {
  if (smAndDown.value)
    return {
      width: `${mobileGrid.width}px`,
      height: `${mobileGrid.height}px`,
      gap: `${HOME_MOBILE_GRID_GAP}px`,
      transform: `scale(${scale.value})`,
    };
  return pixels.value
    ? {
        width: `${pixels.value.width}px`,
        height: `${pixels.value.height}px`,
        transform: `scale(${scale.value})`,
      }
    : {};
});
const mobileCellStyle = computed(() => {
  const span = HOME_MOBILE_SPANS[mobileSize.value];
  return { gridColumn: `span ${span.w}`, gridRow: `span ${span.h}` };
});
const sizeText = computed(() =>
  smAndDown.value
    ? t(`dashboard.layout.mobile_size.${mobileSize.value}`)
    : size.value
      ? t('dashboard.layout.size', { w: size.value.w, h: size.value.h })
      : '',
);

function onRowKey(id: HomeWidgetId, event: KeyboardEvent): void {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault();
  toggle(id);
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('dashboard.layout.catalog.title')" :max-width="900">
    <div class="widget-catalog" data-test="layout-catalog">
      <!-- Aperçu (au-dessus de la liste sur mobile, à droite sur grand écran). -->
      <section
        v-if="previewed"
        class="widget-catalog__preview"
        :aria-label="t('dashboard.layout.catalog.preview')"
        data-test="layout-catalog-preview"
      >
        <div v-if="smAndDown" class="widget-catalog__preview-head">
          <p class="widget-catalog__micro mb-0 flex-grow-1">
            <strong>{{ t('dashboard.layout.catalog.preview_short') }}</strong>
            <span data-test="layout-catalog-preview-name">
              · {{ t(HOME_WIDGET_DEFS[previewed].labelKey) }} · {{ sizeText }}</span
            >
          </p>
          <SegmentedControl
            :model-value="mobileSize"
            :options="mobileOptions"
            :aria-label="
              t('dashboard.layout.mobile_size_of', {
                name: t(HOME_WIDGET_DEFS[previewed].labelKey),
              })
            "
            tone="primary"
            class="widget-catalog__sizes"
            @update:model-value="setMobileSize"
          />
        </div>
        <div v-else class="widget-catalog__preview-head">
          <div class="flex-grow-1 overflow-hidden">
            <p
              class="widget-catalog__name mb-0 text-truncate"
              data-test="layout-catalog-preview-name"
            >
              {{ t(HOME_WIDGET_DEFS[previewed].labelKey) }}
            </p>
            <p class="text-body-small text-muted mb-0">
              {{ t(`dashboard.layout.catalog.describe.${previewed}`) }}
            </p>
          </div>
          <span class="widget-catalog__size num" data-test="layout-catalog-preview-size">{{
            sizeText
          }}</span>
        </div>
        <div ref="frame" class="widget-catalog__frame">
          <div class="widget-catalog__stage" :style="stageStyle">
            <div
              class="widget-catalog__inner"
              :class="{ 'widget-catalog__inner--mobile': smAndDown }"
              :style="innerStyle"
            >
              <div
                :key="previewed"
                class="widget-catalog__widget"
                :style="smAndDown ? mobileCellStyle : undefined"
                :data-empty="t('dashboard.layout.catalog.preview_empty')"
                data-test="layout-catalog-preview-widget"
                inert
                aria-hidden="true"
              >
                <WidgetSizeProvider
                  :size="size && { w: size.w, h: size.h, m: mobileSize, mobile: smAndDown }"
                  ><slot :id="previewed" name="preview"
                /></WidgetSizeProvider>
              </div>
              <template v-if="smAndDown">
                <div
                  v-for="n in ghosts"
                  :key="n"
                  class="widget-catalog__ghost"
                  aria-hidden="true"
                />
              </template>
            </div>
          </div>
        </div>
        <p class="widget-catalog__hint mb-0 d-none d-md-block">
          {{ t('dashboard.layout.catalog.preview_hint') }}
        </p>
      </section>

      <div class="widget-catalog__list">
        <section
          v-for="entry in groups"
          :key="entry.group"
          class="widget-catalog__group"
          :aria-labelledby="`widget-group-${entry.group}`"
          :data-test="`layout-catalog-group-${entry.group}`"
        >
          <h3 :id="`widget-group-${entry.group}`" class="widget-catalog__group-title">
            {{ groupTitle(entry.group) }}
          </h3>
          <div
            v-for="id in entry.ids"
            :key="id"
            class="widget-catalog__item"
            :class="{
              'widget-catalog__item--checked': selected.includes(id),
              'widget-catalog__item--previewed': previewed === id,
            }"
            role="checkbox"
            tabindex="0"
            :aria-checked="selected.includes(id)"
            :data-test="`layout-catalog-${id}`"
            :data-group="HOME_WIDGET_GROUP[id]"
            @click="toggle(id)"
            @keydown="onRowKey(id, $event)"
            @mouseenter="previewed = id"
            @focus="previewed = id"
          >
            <v-checkbox-btn
              :model-value="selected.includes(id)"
              tabindex="-1"
              aria-hidden="true"
              density="compact"
              class="widget-catalog__check"
            />
            <span class="widget-catalog__text">
              <span class="widget-catalog__title">{{ t(HOME_WIDGET_DEFS[id].labelKey) }}</span>
              <span class="widget-catalog__describe">{{
                t(`dashboard.layout.catalog.describe.${id}`)
              }}</span>
            </span>
          </div>
        </section>
      </div>
    </div>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('dashboard.layout.cancel') }}</v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :disabled="selected.length === 0"
        data-test="layout-catalog-confirm"
        @click="confirm"
        >{{ t('dashboard.layout.catalog.confirm', { count: selected.length }) }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
/* Mobile : aperçu en tête, liste dessous (qui défile seule), pied fixe. */
.widget-catalog {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: min(600px, 66dvh);
  overflow: hidden;
}
/* Aperçu : fond de page, rayon 22 (mobile) / 20 (PC). */
.widget-catalog__preview {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: 22px;
  background: rgb(var(--v-theme-background));
}
.widget-catalog__preview-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
/* Micro-libellé « APERÇU · Débit · 1 colonne × 1 ». */
.widget-catalog__micro {
  min-width: 0;
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-micro);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.widget-catalog__micro strong {
  color: rgb(var(--v-theme-on-surface));
  letter-spacing: var(--hb-tracking-micro);
  text-transform: uppercase;
}
.widget-catalog__sizes {
  flex: none;
  --segment-height: 36px;
}
.widget-catalog__sizes :deep(.segmented__item) {
  min-width: 44px;
  height: 36px;
}
.widget-catalog__frame {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  overflow: hidden;
}
.widget-catalog__stage {
  flex: none;
}
.widget-catalog__inner {
  pointer-events: none;
  user-select: none;
  transform-origin: top left;
}
.widget-catalog__inner--mobile {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
}
.widget-catalog__widget {
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-radius: var(--hb-radius-card);
}
.widget-catalog__widget > :deep(*) {
  height: 100%;
}
/* Cases libres de la grille mobile : pointillés `bar-2`. */
.widget-catalog__ghost {
  border: 2px dashed rgb(var(--v-theme-bar-2));
  border-radius: var(--hb-radius-card);
  opacity: 0.55;
}
/* Widget sans contenu avec les données du compte (service vide, compte non relié…). */
.widget-catalog__widget:empty::before {
  content: attr(data-empty);
  display: block;
  padding: 24px 16px;
  text-align: center;
  color: rgb(var(--v-theme-muted));
  font-size: 0.875rem;
}
.widget-catalog__list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
.widget-catalog__group + .widget-catalog__group {
  margin-top: 12px;
}
/* Intertitre : micro-libellé sur mobile, 13 px 700 muted sur PC. */
.widget-catalog__group-title {
  margin: 0 0 8px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-micro);
  font-weight: 700;
  letter-spacing: var(--hb-tracking-micro);
  text-transform: uppercase;
}
/* Ligne : case à cocher, nom et description ; mobile 56 px bordée, rayon 16. */
.widget-catalog__item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 10px 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
  cursor: pointer;
}
.widget-catalog__item + .widget-catalog__item {
  margin-top: 8px;
}
.widget-catalog__item--checked {
  border: 1.5px solid rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-accent-soft));
}
.widget-catalog__item:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
.widget-catalog__check {
  flex: none;
}
.widget-catalog__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.widget-catalog__title {
  font-size: 0.9375rem;
  font-weight: 700;
}
.widget-catalog__describe {
  display: -webkit-box;
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

/* Grand écran : liste de 400 px à gauche, aperçu à droite ; corps de 480 px. */
@media (min-width: 960px) {
  .widget-catalog {
    display: grid;
    grid-template-columns: 400px minmax(0, 1fr);
    grid-template-areas: 'list preview';
    gap: 20px;
    height: 480px;
  }
  .widget-catalog__list {
    grid-area: list;
    padding-right: 4px;
  }
  .widget-catalog__preview {
    grid-area: preview;
    min-height: 0;
    padding: 20px;
    border-radius: 20px;
  }
  .widget-catalog__frame {
    flex: 1 1 auto;
    min-height: 0;
  }
  .widget-catalog__group-title {
    font-size: 0.8125rem;
    letter-spacing: normal;
    text-transform: none;
  }
  /* PC : lignes sans bordure, rayon 14 ; cochée sur `accent-soft`. */
  .widget-catalog__item {
    min-height: 0;
    border-color: transparent;
    border-radius: 14px;
  }
  .widget-catalog__item + .widget-catalog__item {
    margin-top: 2px;
  }
  .widget-catalog__item--checked {
    border-color: transparent;
  }
  .widget-catalog__item--previewed:not(.widget-catalog__item--checked) {
    background: rgba(var(--v-theme-on-surface), 0.05);
  }
  .widget-catalog__name {
    font-size: 1rem;
    font-weight: 700;
  }
  /* Puce de taille de 28 px. */
  .widget-catalog__size {
    flex: none;
    display: inline-flex;
    align-items: center;
    height: 28px;
    padding: 0 10px;
    border-radius: var(--hb-radius-pill);
    background: rgb(var(--v-theme-surface));
    font-size: 0.8125rem;
    font-weight: 700;
  }
  .widget-catalog__hint {
    color: rgb(var(--v-theme-muted));
    font-size: 0.8125rem;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .widget-catalog__widget {
    animation: widget-catalog-fade 150ms ease-out;
  }
}
@keyframes widget-catalog-fade {
  from {
    opacity: 0;
  }
}
</style>
