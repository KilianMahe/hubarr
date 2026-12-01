// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues automatiques (lot 17) : section des paramètres (activation,
// utilisateurs, historique, enregistrement) et carte du profil.

import type { PlexLanguageResponse } from '@hubarr/shared';
import { DEFAULT_PLEX_LANGUAGE_SETTINGS } from '@hubarr/shared';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { setLocale } from '../src/app/plugins/i18n';
import { trackText } from '../src/features/plex-languages/plex-languages-api';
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

const RESPONSE: PlexLanguageResponse = {
  settings: { ...DEFAULT_PLEX_LANGUAGE_SETTINGS, enabled: true },
  configured: true,
  listener: 'connected',
  users: [
    { id: '1', name: 'Owner', owner: true, enabled: true },
    { id: '101', name: 'carol', owner: false, enabled: true },
  ],
  history: [
    {
      at: '2026-11-22T12:00:00.000Z',
      trigger: 'play',
      userId: '101',
      userName: 'carol',
      show: 'Les Veilleurs',
      reference: 'S01E02',
      audio: { language: 'eng', label: 'English (EAC3 5.1)' },
      subtitle: null,
      episodes: 3,
    },
  ],
};

it('libellé d’une piste : titre, sinon langue', () => {
  expect(trackText({ language: 'eng', label: 'English' })).toBe('English');
  expect(trackText({ language: 'eng', label: null })).toBe('eng');
  expect(trackText(null)).toBe('?');
});

describe('section des paramètres', () => {
  function routes(calls: FakeCall[], response: PlexLanguageResponse = RESPONSE) {
    fakeFetch({
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/admin/settings/plex-languages': () => ({ body: response }),
      'POST /api/admin/settings/plex-languages': (call) => {
        calls.push(call);
        return {
          body: { ...response, settings: { ...response.settings, ...(call.body as object) } },
        };
      },
    });
  }

  it('écoute, utilisateurs, historique ; exclure un utilisateur', async () => {
    const calls: FakeCall[] = [];
    routes(calls);
    const { wrapper } = await mountApp(
      '/admin/settings/automation/plex-languages',
      bootstrapOf({ user: ADMIN }),
    );
    mounted.push(wrapper);
    await settle();

    expect(wrapper.get('[data-test="plex-languages-listener"]').text()).toBe('Listening to Plex');
    const users = wrapper.findAll('[data-test="plex-languages-user"]');
    expect(users.map((row) => row.text())).toEqual(['OwnerOwner', 'carol']);
    const change = wrapper.get('[data-test="plex-languages-change"]').text();
    expect(change).toContain('Les Veilleurs · carol');
    expect(change).toContain('Audio: English (EAC3 5.1) · Subtitles: none');
    expect(change).toContain('from S01E02 · 3 episodes');

    expect(wrapper.get('[data-test="plex-languages-save"]').attributes('disabled')).toBeDefined();
    await users[1]?.get('input').setValue(false);
    await settle();
    await wrapper.get('[data-test="plex-languages-save"]').trigger('submit');
    await settle();
    expect(calls.map((call) => call.body)).toEqual([
      { ...RESPONSE.settings, excludedUsers: ['101'] },
    ]);
  });

  it('Plex non configuré : invitation, interrupteur bloqué', async () => {
    routes([], {
      ...RESPONSE,
      configured: false,
      listener: 'stopped',
      users: null,
      settings: DEFAULT_PLEX_LANGUAGE_SETTINGS,
    });
    const { wrapper } = await mountApp(
      '/admin/settings/automation/plex-languages',
      bootstrapOf({ user: ADMIN }),
    );
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-test="plex-languages-unconfigured"]').exists()).toBe(true);
    expect(wrapper.get('[data-test="plex-languages-enabled"] input').attributes('disabled')).toBe(
      '',
    );
    expect(wrapper.find('[data-test="plex-languages-users"]').exists()).toBe(false);
  });
});
