<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fenêtre « Ajouter des widgets » du mode édition de l'accueil (feuille du
// bas sur mobile) : widgets utilisables et absents de la disposition, rangés
// par service concerné, avec une ligne de description. On en coche un ou
// plusieurs, puis « Ajouter » les place à la fin, à leur taille par défaut.
//
// Aperçu : le widget survolé, focalisé ou coché en dernier est rendu tel
// quel, avec les données du compte (slot `preview`, même rendu que la
// grille), inerte et caché aux lecteurs d'écran, à sa taille par défaut
// réduite pour tenir dans le volet (grand écran) ou dans le haut de la
// feuille (mobile, largeur d'un téléphone), calé à gauche.
import { defaultWidget, type HomeWidgetId } from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { HOME_PREVIEW_MOBILE_WIDTH, previewScale, widgetPixelSize } from './home-grid';
import { HOME_WIDGET_DEFS, HOME_WIDGET_GROUP, groupedCatalog } from './home-widgets';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ addable: readonly HomeWidgetId[] }>();
const emit = defineEmits<{ add: [ids: HomeWidgetId[]] }>();
defineSlots<{ preview(props: { id: HomeWidgetId }): unknown }>();
const { t } = useI18n();
const { smAndDown } = useDisplay();

const selected = ref<HomeWidgetId[]>([]);
/** Widget montré dans l'aperçu. */
const previewed = ref<HomeWidgetId | null>(null);
// Chaque ouverture repart d'une sélection vide, aperçu sur le premier widget.
watch(open, (value) => {
  if (!value) return;
  selected.value = [];
  previewed.value = props.addable[0] ?? null;
});
const groups = computed(() => groupedCatalog(props.addable));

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
  emit('add', chosen);
  open.value = false;
}

// ── Mise à l'échelle de l'aperçu ────────────────────────────────────────────
// Le widget est rendu à sa taille par défaut (largeur de la grille sur grand
// écran, largeur d'un écran de téléphone sur mobile), puis réduit pour tenir
// dans le cadre : en entier, jamais rogné.
const size = computed(() => (previewed.value === null ? null : defaultWidget(previewed.value)));
const pixels = computed(() => {
  if (!size.value) return null;
  const real = widgetPixelSize(size.value.w, size.value.h);
  return smAndDown.value ? { width: HOME_PREVIEW_MOBILE_WIDTH, height: real.height } : real;
});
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
const scale = computed(() => (pixels.value ? previewScale(pixels.value, box.value) : 1));
/** Widget à sa taille réelle, réduit ; la boîte extérieure prend la taille réduite. */
const stageStyle = computed(() =>
  !pixels.value
    ? {}
    : {
        width: `${pixels.value.width * scale.value}px`,
        height: `${pixels.value.height * scale.value}px`,
      },
);
const widgetStyle = computed(() =>
  !pixels.value
    ? {}
    : {
        width: `${pixels.value.width}px`,
        height: `${pixels.value.height}px`,
        transform: `scale(${scale.value})`,
      },
);
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('dashboard.layout.catalog.title')" :max-width="1040">
    <div class="widget-catalog" data-test="layout-catalog">
      <!-- Aperçu (au-dessus de la liste sur mobile, à droite sur grand écran). -->
      <section
        v-if="previewed"
        class="widget-catalog__preview"
        :aria-label="t('dashboard.layout.catalog.preview')"
        data-test="layout-catalog-preview"
      >
        <div class="widget-catalog__preview-head">
          <div class="flex-grow-1 overflow-hidden">
            <p class="text-title-small mb-0 text-truncate" data-test="layout-catalog-preview-name">
              {{ t(HOME_WIDGET_DEFS[previewed].labelKey) }}
            </p>
            <p class="text-body-small text-muted mb-0">
              {{ t(`dashboard.layout.catalog.describe.${previewed}`) }}
            </p>
          </div>
          <v-chip v-if="size" size="small" variant="tonal" class="mono flex-shrink-0">
            {{ t('dashboard.layout.size', { w: size.w, h: size.h }) }}
          </v-chip>
        </div>
        <div ref="frame" class="widget-catalog__frame">
          <div class="widget-catalog__stage" :style="stageStyle">
            <div
              :key="previewed"
              class="widget-catalog__widget"
              :style="widgetStyle"
              :data-empty="t('dashboard.layout.catalog.preview_empty')"
              data-test="layout-catalog-preview-widget"
              inert
              aria-hidden="true"
            >
              <slot :id="previewed" name="preview" />
            </div>
          </div>
        </div>
        <p class="text-label-small text-muted mb-0 d-none d-md-block">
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
          <h3 :id="`widget-group-${entry.group}`" class="text-title-small text-muted mb-1">
            {{ t(`dashboard.layout.catalog.group.${entry.group}`) }}
          </h3>
          <v-list density="comfortable" class="bg-transparent pa-0">
            <v-list-item
              v-for="id in entry.ids"
              :key="id"
              :title="t(HOME_WIDGET_DEFS[id].labelKey)"
              :subtitle="t(`dashboard.layout.catalog.describe.${id}`)"
              :active="selected.includes(id)"
              :class="{ 'widget-catalog__item--previewed': previewed === id }"
              color="primary"
              rounded="lg"
              role="checkbox"
              :aria-checked="selected.includes(id)"
              :data-test="`layout-catalog-${id}`"
              :data-group="HOME_WIDGET_GROUP[id]"
              @click="toggle(id)"
              @mouseenter="previewed = id"
              @focus="previewed = id"
            >
              <template #prepend>
                <v-checkbox-btn
                  :model-value="selected.includes(id)"
                  tabindex="-1"
                  aria-hidden="true"
                  density="compact"
                  class="me-2"
                />
              </template>
            </v-list-item>
          </v-list>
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
/* Mobile : aperçu en tête, liste dessous (qui défile seule). */
.widget-catalog {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 72dvh;
  overflow: hidden;
}
.widget-catalog__preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 16px;
  background: rgb(var(--v-theme-surface-alt));
}
.widget-catalog__preview-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.widget-catalog__frame {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  overflow: hidden;
}
/* Mobile : l'aperçu reste en haut de la feuille, seule la liste défile dessous. */
@media (max-width: 959px) {
  /* Hauteur fixe : changer de widget ne fait pas bouger la liste. */
  .widget-catalog__preview {
    flex: none;
    height: 300px;
  }
  .widget-catalog__frame {
    flex: 1 1 auto;
    min-height: 0;
  }
  .widget-catalog__preview-head p:last-child {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .widget-catalog__list {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }
}
.widget-catalog__stage {
  flex: none;
}
.widget-catalog__widget {
  pointer-events: none;
  user-select: none;
  transform-origin: top left;
}
.widget-catalog__widget > :deep(*) {
  height: 100%;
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
.widget-catalog__group + .widget-catalog__group {
  margin-top: 16px;
}
.widget-catalog__item--previewed:not(.v-list-item--active) {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.widget-catalog :deep(.v-list-item-subtitle) {
  -webkit-line-clamp: 2;
}

/* Grand écran : liste à gauche, aperçu à droite, chacun à sa hauteur. */
@media (min-width: 960px) {
  .widget-catalog {
    display: grid;
    grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
    grid-template-areas: 'list preview';
    height: min(68vh, 620px);
    max-height: none;
    overflow: hidden;
  }
  .widget-catalog__list {
    grid-area: list;
    overflow-y: auto;
    padding-right: 4px;
  }
  .widget-catalog__preview {
    grid-area: preview;
    min-height: 0;
  }
  .widget-catalog__frame {
    flex: 1 1 auto;
    min-height: 0;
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
