<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte de statistiques des pages du pipeline (design/cinema/DESIGN.md §4
// Téléchargements, `PC-Telechargements`, `B2-Telechargements`) : padding 16,
// rayon 24 ; point de connexion de 10 px, débit reçu en Sora 28 `link` et
// envoyé en Sora 22 `success` (22 / 18 sur mobile), actions à droite (slot
// `actions` : limite de vitesse) ; puis les lignes de méta (slot par défaut,
// `DownloadStatsMeta`) et la ligne VPN (slot `vpn`). Commune aux clients
// torrent, à la page Téléchargements et aux clients Usenet.
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import { msArrowDownward, msArrowUpward } from '../../components/symbols';

defineProps<{
  down: number;
  /** Débit d'envoi, `null` si le client n'envoie pas (Usenet). */
  up?: number | null | undefined;
  /** Couleur du point de connexion, sans point si `null`. */
  connection?: string | null | undefined;
  connectionLabel?: string | undefined;
}>();
const { t } = useI18n();
const format = useFormat();
</script>

<template>
  <section class="download-stats" data-test="download-stats">
    <div class="download-stats__head">
      <span
        v-if="connection"
        class="download-stats__dot"
        :class="`bg-${connection}`"
        role="img"
        :aria-label="connectionLabel"
        :title="connectionLabel"
      />
      <span class="download-stats__speeds" data-test="speed-indicator">
        <span
          class="download-stats__down num"
          :title="t('dashboard.transmission.dl_speed')"
          data-test="download-stats-down"
          ><v-icon :icon="msArrowDownward" class="download-stats__arrow" />{{
            format.speed(down)
          }}</span
        >
        <span
          v-if="up !== null && up !== undefined"
          class="download-stats__up num"
          :title="t('dashboard.transmission.up_speed')"
          data-test="download-stats-up"
          ><v-icon :icon="msArrowUpward" class="download-stats__arrow" />{{
            format.speed(up)
          }}</span
        >
      </span>
      <div v-if="$slots.actions" class="download-stats__actions">
        <slot name="actions" />
      </div>
    </div>
    <slot />
    <slot name="vpn" />
  </section>
</template>

<style scoped>
.download-stats {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
  padding: var(--hb-card-padding);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.download-stats__head {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
}
.download-stats__dot {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.download-stats__speeds {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 18px;
  min-width: 0;
  font-family: var(--hb-font-heading);
  font-weight: 700;
  line-height: 1.15;
  white-space: nowrap;
}
.download-stats__down {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgb(var(--v-theme-link));
  font-size: 22px;
}
.download-stats__up {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgb(var(--v-theme-success));
  font-size: 18px;
}
.download-stats__arrow {
  font-size: 0.9em;
}
.download-stats__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
@media (min-width: 960px) {
  .download-stats__down {
    font-size: 28px;
  }
  .download-stats__up {
    font-size: 22px;
  }
}
</style>
