<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Chercher » sur un tome disponible d'un suivi Audible (#510) : versions
// trouvées par Prowlarr sur les indexeurs du tag « Livres audio », classées
// par Hubarr. Acceptées d'abord (meilleur score en tête), puis les rejetées,
// repliées, chacune avec ses motifs. Ligne de liste Cinéma (DESIGN.md §4 bis) :
// nom de la version, puis indexeur, taille, sources (ou usenet), âge ; puces
// du format, de la langue, de l'intégrale et de l'auteur reconnu.
// « Télécharger » (#531, compte qui peut écrire sur le client) envoie la
// version au client de la chaîne, rejetée comprise (sauf mauvais protocole),
// puis ferme la boîte ; l'état du dernier téléchargement du tome est rappelé
// en tête.
import type { AudibleBook, AudiobookRelease } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../app/api/error-text';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { languageNameFromCode } from '../../app/language-names';
import { serviceLabel } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import { msDownload, msSearchOff, msWarning } from '../../components/symbols';
import AudiobookDownloadChip from './AudiobookDownloadChip.vue';
import { useAudiobookDownload, useAudiobookVersions } from './audible-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ followId: number; book: AudibleBook | null }>();
const { t, locale } = useI18n();
const format = useFormat();

const versions = useAudiobookVersions(
  () => props.followId,
  () => props.book?.asin ?? '',
  () => open.value && props.book !== null,
);
const data = computed(() => versions.data.value);
const accepted = computed(
  () => data.value?.releases.filter((r) => r.rejections.length === 0) ?? [],
);
const rejected = computed(() => data.value?.releases.filter((r) => r.rejections.length > 0) ?? []);
const showRejected = ref(false);

const notify = useNotifyStore();
const download = useAudiobookDownload();
const clientName = computed(() =>
  data.value?.client === undefined ? '' : serviceLabel(data.value.client),
);
/** « Télécharger » proposé : droit d'écriture sur le client, protocole reçu par lui. */
function downloadable(release: AudiobookRelease): boolean {
  return data.value?.canDownload === true && !release.rejections.includes('protocol');
}
function sending(release: AudiobookRelease): boolean {
  return download.isPending.value && download.variables.value?.guid === release.guid;
}
function send(release: AudiobookRelease): void {
  const book = props.book;
  if (book === null) return;
  download.mutate(
    { followId: props.followId, asin: book.asin, guid: release.guid },
    {
      onSuccess: () => {
        notify.success('audiobooks.download.sent', { client: clientName.value });
        open.value = false;
      },
      onError: (error) => {
        notifyError(notify, error, t, 'audiobooks.download.failed');
      },
    },
  );
}

const title = computed(() =>
  props.book === null
    ? t('audiobooks.search.title')
    : t('audiobooks.search.title_book', { title: props.book.title }),
);

function sources(release: AudiobookRelease): string {
  if (release.protocol === 'usenet') return t('audiobooks.release.usenet');
  return t('audiobooks.release.seeders', {
    seeders: release.seeders ?? 0,
    leechers: release.leechers ?? 0,
  });
}

function age(release: AudiobookRelease): string {
  return t('audiobooks.release.age', { days: Math.round(release.ageHours / 24) });
}

function language(code: string): string {
  return languageNameFromCode(code, locale.value) ?? code;
}

function rejection(release: AudiobookRelease, code: AudiobookRelease['rejections'][number]) {
  return code === 'excluded'
    ? t('audiobooks.rejection.excluded_word', { word: release.excludedWord ?? '' })
    : t(`audiobooks.rejection.${code}`);
}
</script>

<template>
  <ResponsiveDialog v-model="open" :title="title" :max-width="820" data-test="audiobook-versions">
    <div v-if="versions.isFetching.value" class="audiobook-versions__loading">
      <v-progress-linear indeterminate color="primary" />
      <p class="text-body-medium text-muted mt-3">{{ t('audiobooks.search.searching') }}</p>
    </div>
    <EmptyState
      v-else-if="versions.isError.value"
      inline
      :icon="msWarning"
      :title="apiErrorText(versions.error.value, t, 'audiobooks.error.failed')"
      data-test="audiobook-versions-error"
    >
      <v-btn variant="tonal" @click="versions.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else-if="data">
      <div v-if="book?.download" class="audiobook-versions__current mb-3">
        <span class="text-body-medium text-muted">{{
          t('audiobooks.download.current', { release: book.download.release })
        }}</span>
        <AudiobookDownloadChip :download="book.download" />
      </div>
      <p class="text-body-medium text-muted mb-3" data-test="audiobook-versions-summary">
        {{
          t('audiobooks.search.summary', {
            query: data.query,
            indexers: data.indexers,
            total: data.releases.length,
          })
        }}
      </p>

      <SubPageHead :title="t('audiobooks.search.accepted')" :count="accepted.length" />
      <EmptyState
        v-if="accepted.length === 0"
        inline
        :icon="msSearchOff"
        :title="t('audiobooks.search.none')"
      />
      <ul v-else class="hb-list-card hb-list-card--flush mb-4">
        <li
          v-for="release in accepted"
          :key="release.guid"
          class="hb-list-card__row audiobook-versions__row"
          data-test="audiobook-version"
        >
          <div class="hb-list-card__main">
            <div class="hb-list-card__line hb-list-card__line--wrap">
              <span class="audiobook-versions__name">{{ release.title }}</span>
            </div>
            <div class="hb-list-card__line hb-list-card__line--wrap mt-1 audiobook-versions__muted">
              <span>{{ release.indexer }}</span>
              <span v-if="release.size > 0" class="num">{{ format.bytes(release.size) }}</span>
              <span class="num">{{ sources(release) }}</span>
              <span class="num">{{ age(release) }}</span>
            </div>
            <div class="audiobook-versions__chips mt-2">
              <StatusChip
                v-if="release.format"
                :label="release.format.toUpperCase()"
                color="info"
                data-test="audiobook-version-format"
              />
              <StatusChip
                v-if="release.language"
                :label="language(release.language)"
                color="muted"
              />
              <StatusChip
                v-if="release.unabridged"
                :label="t('audiobooks.release.unabridged')"
                color="success"
              />
              <StatusChip
                v-if="release.authorMatch"
                :label="t('audiobooks.release.author')"
                color="success"
              />
            </div>
          </div>
          <div class="audiobook-versions__side">
            <span
              class="audiobook-versions__score num"
              :title="t('audiobooks.release.score_hint')"
              data-test="audiobook-version-score"
              >{{ release.score }}</span
            >
            <v-btn
              v-if="downloadable(release)"
              size="small"
              variant="tonal"
              color="primary"
              :prepend-icon="msDownload"
              :loading="sending(release)"
              :disabled="download.isPending.value"
              :title="t('audiobooks.download.send', { client: clientName })"
              data-test="audiobook-version-download"
              @click="send(release)"
              >{{ t('audiobooks.action.download') }}</v-btn
            >
          </div>
        </li>
      </ul>

      <template v-if="rejected.length > 0">
        <v-btn
          variant="text"
          size="small"
          class="mb-2"
          data-test="audiobook-versions-rejected-toggle"
          @click="showRejected = !showRejected"
          >{{
            t(
              showRejected ? 'audiobooks.search.hide_rejected' : 'audiobooks.search.show_rejected',
              {
                count: rejected.length,
              },
            )
          }}</v-btn
        >
        <ul v-if="showRejected" class="hb-list-card hb-list-card--flush">
          <li
            v-for="release in rejected"
            :key="release.guid"
            class="hb-list-card__row audiobook-versions__row"
            data-test="audiobook-version-rejected"
          >
            <div class="hb-list-card__main">
              <div class="hb-list-card__line hb-list-card__line--wrap">
                <span class="audiobook-versions__name audiobook-versions__muted">{{
                  release.title
                }}</span>
              </div>
              <div
                class="hb-list-card__line hb-list-card__line--wrap mt-1 audiobook-versions__muted"
              >
                <span>{{ release.indexer }}</span>
                <span v-if="release.size > 0" class="num">{{ format.bytes(release.size) }}</span>
                <span class="num">{{ sources(release) }}</span>
              </div>
              <div class="audiobook-versions__chips mt-2">
                <StatusChip
                  v-for="code in release.rejections"
                  :key="code"
                  :label="rejection(release, code)"
                  color="warning"
                  data-test="audiobook-version-rejection"
                />
              </div>
            </div>
            <div v-if="downloadable(release)" class="audiobook-versions__side">
              <v-btn
                size="small"
                variant="text"
                :prepend-icon="msDownload"
                :loading="sending(release)"
                :disabled="download.isPending.value"
                :title="t('audiobooks.download.send', { client: clientName })"
                data-test="audiobook-version-download"
                @click="send(release)"
                >{{ t('audiobooks.action.download') }}</v-btn
              >
            </div>
          </li>
        </ul>
      </template>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.audiobook-versions__loading {
  padding: 8px 0 16px;
}
.audiobook-versions__name {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.audiobook-versions__muted {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
.audiobook-versions__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.audiobook-versions__current {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}
/* Score et « Télécharger », à droite de la version ; sur mobile, en dessous. */
.audiobook-versions__side {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  align-items: flex-end;
  align-self: center;
  gap: 6px;
  margin-inline-start: auto;
}
.audiobook-versions__score {
  min-width: 32px;
  text-align: end;
  font-family: var(--hb-font-heading);
  font-weight: 700;
}
@media (max-width: 599px) {
  .audiobook-versions__row {
    flex-wrap: wrap;
  }
  .audiobook-versions__side {
    flex-basis: 100%;
    flex-direction: row;
    justify-content: flex-end;
    align-items: center;
  }
  .audiobook-versions__score {
    margin-inline-end: auto;
    text-align: start;
  }
}
</style>
