<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page « À propos » (lot 22), ouverte à tous les comptes par l'icône du menu
// latéral (page Plus sur mobile) : version, aide, code source (AGPL-3.0 §13 : lien
// toujours accessible), licence, crédits et dépendances notables. Pas de
// maquette (design/cinema/DESIGN.md §4 bis, modèle Paramètres) : cartes de
// réglages et cartes de lignes de la page Plus.
// Admins : carte « Mises à jour » (lot 27), nouvelle version de Hubarr et ses
// notes, ou état de la vérification.
import { APP_NAME, HUBARR_RELEASES_URL, SOURCE_CODE_URL } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { relativeTime, useFormat } from '../../app/format';
import { docsHref } from '../../app/navigation';
import { useSessionStore } from '../../app/stores/session';
import PageHeader from '../../components/ds/PageHeader.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import HubarrLogo from '../../components/HubarrLogo.vue';
import {
  msBalance,
  msCode,
  msDescription,
  msExtension,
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
  <v-container fluid class="hb-page about" data-test="about-view">
    <PageHeader :title="t('about.title')" />

    <div class="hb-stack">
      <v-card class="about__identity" data-test="about-identity">
        <HubarrLogo :size="56" :with-name="false" />
        <div class="about__name">
          <div class="about__app">{{ APP_NAME }}</div>
          <div class="text-body-medium text-muted num" data-test="about-version">
            {{ t('footer.version', { version: session.version }) }}
          </div>
          <p class="text-body-medium mt-2 mb-0">{{ t('about.tagline') }}</p>
        </div>
      </v-card>

      <SettingsCard
        v-if="session.isAdmin && update.data.value"
        :title="t('about.update.title')"
        :icon="msUpdate"
        data-test="about-update"
      >
        <template v-if="latest">
          <div class="about__update-head">
            <div class="text-title-small font-weight-bold" data-test="about-update-version">
              {{ t('about.update.available', { version: latest.version }) }}
            </div>
            <div class="text-body-small text-muted num">
              {{ t('about.update.installed', { version: session.version }) }}
              <template v-if="latest.publishedAt">
                · {{ t('about.update.published', { date: format.date(latest.publishedAt) }) }}
              </template>
            </div>
          </div>
          <h4 class="hb-micro-label about__notes-title">{{ t('about.update.notes') }}</h4>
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
          <div class="hb-settings-card__footer">
            <v-btn :href="HUBARR_RELEASES_URL" target="_blank" rel="noopener" variant="outlined">
              {{ t('about.update.all_releases') }}
            </v-btn>
            <v-btn
              :href="latest.url"
              target="_blank"
              rel="noopener"
              color="primary"
              variant="flat"
              :append-icon="msOpenInNew"
              data-test="about-update-open"
            >
              {{ t('about.update.open_release') }}
            </v-btn>
          </div>
        </template>
        <div v-else class="about__update-status" data-test="about-update-status">
          <span class="text-body-medium">{{ updateStatus }}</span>
          <v-btn
            v-if="update.data.value.status === 'disabled'"
            :to="{ name: 'settings-monitoring' }"
            :prepend-icon="msTune"
            variant="outlined"
            size="small"
          >
            {{ t('about.update.settings') }}
          </v-btn>
        </div>
      </SettingsCard>

      <section class="hb-nav-cards" aria-labelledby="about-links-title">
        <h2 id="about-links-title" class="hb-nav-card__title">{{ t('about.links.title') }}</h2>
        <ul class="hb-nav-card__card" data-test="about-links">
          <li v-for="link in links" :key="link.id">
            <a
              :href="link.href"
              target="_blank"
              rel="noopener"
              class="hb-nav-card__row about__row"
              :data-test="`about-link-${link.id}`"
            >
              <span class="hb-nav-card__icon" aria-hidden="true"
                ><v-icon :icon="link.icon" size="18"
              /></span>
              <span class="about__text">
                <span class="about__title">{{ link.title }}</span>
                <span class="about__subtitle">{{ link.subtitle }}</span>
              </span>
              <v-icon :icon="msOpenInNew" size="18" class="about__open" aria-hidden="true" />
            </a>
          </li>
        </ul>
      </section>

      <section class="hb-nav-cards" aria-labelledby="about-credits-title">
        <h2 id="about-credits-title" class="hb-nav-card__title">
          {{ t('about.credits.title') }}
        </h2>
        <p class="about__intro">{{ t('about.credits.intro') }}</p>
        <ul class="hb-nav-card__card" data-test="about-credits">
          <li v-for="credit in CREDITS" :key="credit.name">
            <a
              :href="credit.url"
              target="_blank"
              rel="noopener"
              class="hb-nav-card__row about__row"
            >
              <span class="about__text">
                <span class="about__title">{{ credit.name }}</span>
                <span class="about__subtitle"
                  >{{ t(credit.roleKey) }} · {{ credit.author }} · {{ credit.license }}</span
                >
              </span>
              <v-icon :icon="msOpenInNew" size="18" class="about__open" aria-hidden="true" />
            </a>
          </li>
        </ul>
      </section>

      <SettingsCard
        :title="t('about.dependencies.title')"
        :icon="msExtension"
        :description="t('about.dependencies.intro')"
      >
        <ul class="about__dependencies" data-test="about-dependencies">
          <li v-for="dependency in DEPENDENCIES" :key="dependency.name">
            <a :href="dependency.url" target="_blank" rel="noopener" class="about__dependency">
              <span class="text-truncate">{{ dependency.name }}</span>
              <span class="text-body-small text-muted num">{{ dependency.license }}</span>
            </a>
          </li>
        </ul>
      </SettingsCard>
    </div>
  </v-container>
</template>

<style scoped>
/* Contenu de 1000 px au plus, centré (modèle Paramètres). */
.about {
  max-width: calc(1000px + 2 * var(--hb-page-margin));
  margin-inline: auto;
}
.about__identity {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: var(--hb-card-padding);
}
.about__name {
  min-width: 0;
}
.about__app {
  font-family: var(--hb-font-heading);
  font-size: 20px;
  font-weight: 700;
}
.about__update-head {
  padding-top: 4px;
}
.about__notes-title {
  margin: 16px 0 8px;
}
/* Notes longues (une release en compte des dizaines de lignes) : zone défilante. */
.about__notes {
  max-height: 360px;
  overflow-y: auto;
  padding: 12px 16px;
  border-radius: var(--hb-radius-tile);
  background: rgb(var(--v-theme-surface-alt));
}
.about__update-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 4px 0 14px;
}
/* Lignes de lien sur deux lignes (titre, sous-titre). */
.about__row {
  min-height: 64px;
  padding-block: 10px;
}
.about__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}
.about__title {
  font-weight: 700;
}
.about__subtitle {
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.about__open {
  flex: none;
  color: rgb(var(--v-theme-muted));
}
.about__intro {
  margin: 0 0 4px;
  padding-inline: 6px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-secondary);
}
/* Dépendances : deux colonnes dès que la largeur le permet. */
.about__dependencies {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  column-gap: 16px;
  margin: 0;
  padding: 4px 0 12px;
  list-style: none;
}
.about__dependency {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  padding: 0 8px;
  border-radius: var(--hb-radius-nav-item);
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
}
.about__dependency:hover {
  background: rgb(var(--v-theme-surface-alt));
}
</style>
