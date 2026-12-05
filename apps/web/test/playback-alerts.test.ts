// SPDX-License-Identifier: AGPL-3.0-or-later
// Alertes de lecture (lot 34) : section des paramètres (règles, seuils,
// dernier relevé, enregistrement, vérification immédiate).

import { DEFAULT_PLAYBACK_ALERT_SETTINGS, type PlaybackAlertsResponse } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { setLocale } from '../src/app/plugins/i18n';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  settingsOf,
  settle,
  type FakeCall,
} from './helpers';

beforeAll(async () => {
  await setLocale('en');
});
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const PATH = '/admin/settings/automation/playback-alerts';
const SNAPSHOT = {
  at: '2026-12-03T12:00:00.000Z',
  sources: ['plex', 'tautulli'],
  streams: 3,
  transcodes: 2,
  bandwidthMbps: 24.5,
  transcodes4k: 1,
  breached: ['transcodes', 'transcode_4k'],
} satisfies PlaybackAlertsResponse['snapshot'];

describe('section des paramètres', () => {
  function routes(calls: FakeCall[], response: PlaybackAlertsResponse) {
    fakeFetch({
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/admin/settings/playback-alerts': () => ({ body: response }),
      'POST /api/admin/settings/playback-alerts': (call) => {
        calls.push(call);
        return {
          body: { ...response, settings: { ...response.settings, ...(call.body as object) } },
        };
      },
      'POST /api/admin/settings/playback-alerts/check': (call) => {
        calls.push(call);
        return { body: { ...response, snapshot: SNAPSHOT } };
      },
    });
  }

  it('aucun relevé ; activer une règle, enregistrer, vérifier', async () => {
    const calls: FakeCall[] = [];
    routes(calls, { settings: DEFAULT_PLAYBACK_ALERT_SETTINGS, snapshot: null });
    const { wrapper } = await mountApp(PATH, bootstrapOf({ user: ADMIN }));
    mounted.push(wrapper);
    await settle();

    expect(wrapper.get('[data-test="playback-snapshot"]').text()).toContain('No reading yet');
    expect(wrapper.find('[data-test="playback-transcodes-max"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="playback-save"]').attributes('disabled')).toBeDefined();
    await wrapper.get('[data-test="playback-transcodes"] input').setValue(true);
    await settle();
    expect(wrapper.find('[data-test="playback-transcodes-max"]').exists()).toBe(true);
    await wrapper.get('[data-test="playback-save"]').trigger('submit');
    await settle();
    expect(calls.map((call) => call.body)).toEqual([
      { ...DEFAULT_PLAYBACK_ALERT_SETTINGS, transcodesEnabled: true },
    ]);

    await wrapper.get('[data-test="playback-check"]').trigger('click');
    await settle();
    expect(wrapper.get('[data-test="playback-snapshot-values"]').text()).toBe(
      '3 streams · 2 transcodes · 24.5 Mbps · 1 transcoded 4K',
    );
    expect(wrapper.get('[data-test="playback-snapshot"]').text()).toContain('Plex, Tautulli');
    expect(wrapper.findAll('[data-test="playback-breached"]').map((chip) => chip.text())).toEqual([
      'Transcodes over the limit',
      'Transcoded 4K',
    ]);
  });
});
