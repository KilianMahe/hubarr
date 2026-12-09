// SPDX-License-Identifier: AGPL-3.0-or-later
// Ligne du gestionnaire de fichiers d'une série : valeurs affichées par des
// boutons légers tant que la ligne n'a pas servi, vrais champs montés au
// premier clic ou focus (performances des séries de centaines d'épisodes),
// modifications remontées au parent.

import { mount } from '@vue/test-utils';
import { beforeAll, describe, expect, it } from 'vitest';
import { h, nextTick } from 'vue';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { createHubarrVuetify } from '../src/app/plugins/vuetify';
import SeriesFileRow from '../src/features/series/SeriesFileRow.vue';
import type { FileRow } from '../src/features/series/series-detail';

const vuetify = createHubarrVuetify();

beforeAll(async () => {
  await setLocale('fr');
});

const row: FileRow = {
  fileId: 7,
  path: 'Season 01/Show - S01E02.mkv',
  size: 1_000_000_000,
  seasonNumber: 1,
  episodeNumber: 2,
  qualityId: 3,
  languages: [{ id: 2, name: 'French' }],
  releaseGroup: 'HUBARR',
  releaseType: 'singleEpisode',
  indexerFlags: 0,
  qualityVersion: 1,
};

function mountRow() {
  // Une ligne de tableau se monte dans un `tbody`.
  return mount(
    {
      render: () =>
        h('table', [
          h('tbody', [
            h(SeriesFileRow, {
              row,
              dirty: false,
              selected: false,
              languageIds: [2],
              seasonItems: [{ value: 1, title: 'S01' }],
              episodeItems: [
                { value: null, title: '—' },
                { value: 2, title: 'E02 — Pilote' },
              ],
              qualityItems: [{ value: 3, title: 'WEBDL-1080p' }],
              languageItems: [{ id: 2, name: 'French' }],
              releaseTypeItems: [{ value: 'singleEpisode', title: 'Épisode' }],
              flagItems: [{ value: 0, title: 'Aucun' }],
            }),
          ]),
        ]),
    },
    { attachTo: document.body, global: { plugins: [i18n, vuetify.plugin] } },
  );
}

describe('SeriesFileRow', () => {
  it('affiche les valeurs sans monter de champ, puis monte la ligne au focus', async () => {
    const wrapper = mountRow();
    const cells = wrapper.findAll('.series-files__cell');
    expect(cells.map((cell) => cell.text())).toEqual([
      'S01',
      'E02 — Pilote',
      'WEBDL-1080p',
      'French',
      'HUBARR',
      'Épisode',
      'Aucun',
    ]);
    expect(wrapper.find('.v-select').exists()).toBe(false);
    expect(wrapper.get('[data-test="series-file-quality"]').attributes('aria-label')).toBe(
      'Qualité : WEBDL-1080p',
    );

    // Focus au clavier sur « Groupe » : les champs sont montés, le focus suit.
    await wrapper.findAll('.series-files__cell')[4]?.trigger('focus');
    await nextTick();
    await nextTick();
    expect(wrapper.find('.series-files__cell').exists()).toBe(false);
    expect(wrapper.findAll('.v-select')).toHaveLength(6);
    const group = wrapper.get<HTMLInputElement>('[data-field="group"] input');
    expect(document.activeElement).toBe(group.element);

    await group.setValue('NOUVEAU');
    const row = wrapper.findComponent(SeriesFileRow);
    expect(row.emitted('patch')).toEqual([[{ releaseGroup: 'NOUVEAU' }]]);
    wrapper.unmount();
  });
});
