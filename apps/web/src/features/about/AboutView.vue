<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page « À propos » (lot 22), ouverte à tous les comptes par l'icône du menu
// latéral (page Plus sur mobile) : version, aide, code source (AGPL-3.0 §13 : lien
// toujours accessible), licence, crédits et dépendances notables. Pas de
// maquette : cartes et listes des écrans voisins (Profil, Paramètres).
// Admins : carte « Mises à jour » (lot 27), nouvelle version de Hubarr et ses
// notes, ou état de la vérification.
import { APP_NAME, HUBARR_RELEASES_URL, SOURCE_CODE_URL } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { relativeTime, useFormat } from '../../app/format';
import { docsHref } from '../../app/navigation';
import { useSessionStore } from '../../app/stores/session';
import PageHeader from '../../components/ds/PageHeader.vue';
import HubarrLogo from '../../components/HubarrLogo.vue';
import {
  msBalance,
  msCode,
  msDescription,
  msMenuBook,
  msOpenInNew,
  msTune,
  msUpdate,
} from '../../components/symbols';
import { useAppUpdate } from './about-api';
import { CREDITS, DEPENDENCIES, LICENSE_URL, NOTICE_URL } from './credits';
import ReleaseNotes from './ReleaseNotes.vue';

const { t, locale } = useI18n();
const session = useSessionStore();
const format = useFormat();
const update = useAppUpdate();
const latest = computed(() => update.data.value?.latest ?? null);
/** État de la vérification hors nouvelle version. */
const updateStatus = computed(() => {
  const data = update.data.value;
  if (data === undefined || data.status === 'available') return null;
  if (data.status !== 'up_to_date' || data.checkedAt === null) {
    return t(`about.update.${data.status}`);
  }
  const at = Date.parse(data.checkedAt);
  return `${t('about.update.up_to_date')} ${t('about.update.checked', {
    when: relativeTime(at, Math.max(Date.now(), at), locale.value),
  })}`;
});

const links = computed(() => [
  {
    id: 'help',
    icon: msMenuBook,
    title: t('about.links.help'),
    subtitle: t('about.links.help_hint'),
    href: docsHref(locale.value),
  },
  {
    id: 'source',
    icon: msCode,
    title: t('about.links.source'),
    subtitle: SOURCE_CODE_URL.replace(/^https:\/\//, ''),
    href: SOURCE_CODE_URL,
  },
  {
    id: 'license',
    icon: msBalance,
    title: t('about.links.license'),
    subtitle: 'AGPL-3.0-or-later',
    href: LICENSE_URL,
  },
  {
    id: 'notice',
    icon: msDescription,
    title: t('about.links.notice'),
    subtitle: t('about.links.notice_hint'),
    href: NOTICE_URL,
  },
]);
</script>

<template>
  <v-container class="about py-6" data-test="about-view">
    <PageHeader :title="t('about.title')" />

    <v-card rounded="xl" class="pa-4 mb-4 about__identity" data-test="about-identity">
      <HubarrLogo :size="56" :with-name="false" />
      <div class="about__name">
        <div class="text-title-large font-weight-bold">{{ APP_NAME }}</div>
        <div class="text-body-medium text-muted mono" data-test="about-version">
          {{ t('footer.version', { version: session.version }) }}
        </div>
        <p class="text-body-medium mt-2 mb-0">{{ t('about.tagline') }}</p>
      </div>
    </v-card>

    <v-card
      v-if="session.isAdmin && update.data.value"
      rounded="xl"
      class="pa-2 mb-4"
      data-test="about-update"
    >
      <v-card-title class="text-title-medium">{{ t('about.update.title') }}</v-card-title>
      <template v-if="latest">
        <v-card-text class="pb-2">
          <div class="about__update-head">
            <v-icon :icon="msUpdate" color="primary" />
            <div>
              <div class="text-title-small font-weight-bold" data-test="about-update-version">
                {{ t('about.update.available', { version: latest.version }) }}
              </div>
              <div class="text-body-small text-muted">
                {{ t('about.update.installed', { version: session.version }) }}
                <template v-if="latest.publishedAt">
                  · {{ t('about.update.published', { date: format.date(latest.publishedAt) }) }}
                </template>
              </div>
            </div>
          </div>
        </v-card-text>
        <v-card-text class="py-0">
          <div class="text-label-large mb-2">{{ t('about.update.notes') }}</div>
          <div
            v-if="latest.notes.trim() !== ''"
            class="about__notes"
            tabindex="0"
            role="region"
            :aria-label="t('about.update.notes')"
            data-test="about-update-notes"
          >
            <ReleaseNotes :markdown="latest.notes" />
          </div>
          <p v-else class="text-body-medium text-muted mb-0">
            {{ t('about.update.notes_empty') }}
          </p>
        </v-card-text>
        <v-card-actions class="flex-wrap">
          <v-btn
            :href="latest.url"
            target="_blank"
            rel="noopener"
            color="primary"
            variant="tonal"
            :append-icon="msOpenInNew"
            data-test="about-update-open"
          >
            {{ t('about.update.open_release') }}
          </v-btn>
          <v-btn :href="HUBARR_RELEASES_URL" target="_blank" rel="noopener" variant="text">
            {{ t('about.update.all_releases') }}
          </v-btn>
        </v-card-actions>
      </template>
      <v-card-text v-else class="about__update-status" data-test="about-update-status">
        <span class="text-body-medium">{{ updateStatus }}</span>
        <v-btn
          v-if="update.data.value.status === 'disabled'"
          :to="{ name: 'settings-monitoring' }"
          :prepend-icon="msTune"
          variant="text"
          size="small"
        >
          {{ t('about.update.settings') }}
        </v-btn>
      </v-card-text>
    </v-card>

    <v-card rounded="xl" class="pa-2 mb-4">
      <v-card-title class="text-title-medium">{{ t('about.links.title') }}</v-card-title>
      <v-list density="comfortable" lines="two" bg-color="transparent" data-test="about-links">
        <v-list-item
          v-for="link in links"
          :key="link.id"
          :href="link.href"
          target="_blank"
          rel="noopener"
          :prepend-icon="link.icon"
          :title="link.title"
          :subtitle="link.subtitle"
          :append-icon="msOpenInNew"
          :data-test="`about-link-${link.id}`"
        />
      </v-list>
    </v-card>

    <v-card rounded="xl" class="pa-2 mb-4">
      <v-card-title class="text-title-medium">{{ t('about.credits.title') }}</v-card-title>
      <v-card-text class="pb-0">{{ t('about.credits.intro') }}</v-card-text>
      <v-list density="comfortable" lines="two" bg-color="transparent" data-test="about-credits">
        <v-list-item
          v-for="credit in CREDITS"
          :key="credit.name"
          :href="credit.url"
          target="_blank"
          rel="noopener"
          :title="credit.name"
          :subtitle="`${t(credit.roleKey)} · ${credit.author} · ${credit.license}`"
          :append-icon="msOpenInNew"
        />
      </v-list>
    </v-card>

    <v-card rounded="xl" class="pa-2">
      <v-card-title class="text-title-medium">{{ t('about.dependencies.title') }}</v-card-title>
      <v-card-text class="pb-0">{{ t('about.dependencies.intro') }}</v-card-text>
      <v-list
        density="compact"
        bg-color="transparent"
        class="about__dependencies"
        data-test="about-dependencies"
      >
        <v-list-item
          v-for="dependency in DEPENDENCIES"
          :key="dependency.name"
          :href="dependency.url"
          target="_blank"
          rel="noopener"
          :title="dependency.name"
        >
          <template #append>
            <span class="text-body-small text-muted mono">{{ dependency.license }}</span>
          </template>
        </v-list-item>
      </v-list>
    </v-card>
  </v-container>
</template>

<style scoped>
.about {
  max-width: 720px;
}
.about__identity {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}
.about__name {
  min-width: 0;
}
.about__update-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
/* Notes longues (une release en compte des dizaines de lignes) : zone défilante. */
.about__notes {
  max-height: 360px;
  overflow-y: auto;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.about__update-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
/* Dépendances : deux colonnes dès que la largeur le permet. */
.about__dependencies {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  column-gap: 16px;
}
</style>
