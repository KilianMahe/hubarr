// SPDX-License-Identifier: AGPL-3.0-or-later
// Paramètres : veille des releases GitHub (Vikunja #287).

import type { GithubReleasesResponse } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { settle } from './helpers';
import { open, settingsOf, type } from './settings-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});
const URL = '/api/admin/settings/github-releases';

const EMPTY: GithubReleasesResponse = {
  repos: [],
  tokenSet: false,
  notified: false,
  taskEnabled: true,
  nextRunAt: '2026-12-22T08:00:00.000Z',
};
const FOLLOWED: GithubReleasesResponse = {
  ...EMPTY,
  notified: true,
  repos: [
    {
      repo: 'Sonarr/Sonarr',
      enabled: true,
      addedAt: '2026-12-21T10:00:00.000Z',
      release: {
        tag: 'v4.0.10',
        name: 'Sonarr 4.0.10',
        url: 'https://github.com/Sonarr/Sonarr/releases/tag/v4.0.10',
        publishedAt: '2026-12-01T10:00:00.000Z',
      },
      checkedAt: '2026-12-21T10:00:00.000Z',
      error: null,
    },
  ],
};

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('paramètres : releases GitHub', () => {
  it('liste vide : avertit qu’aucun canal ne reçoit l’événement, puis ajoute un dépôt', async () => {
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: EMPTY }),
        [`POST ${URL}/repos/add`]: () => ({ body: FOLLOWED }),
      },
      '#section-github-releases',
    );
    expect(wrapper.find('[data-test="github-releases-empty"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="github-releases-not-notified"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="github-releases-task-off"]').exists()).toBe(false);

    type(
      'https://github.com/Sonarr/Sonarr',
      wrapper.get<HTMLInputElement>('[data-test="github-releases-add-input"] input').element,
    );
    await settle();
    await wrapper.get('[data-test="github-releases-add"]').trigger('submit');
    await settle();
    const call = fake.calls.find((item) => item.url === `${URL}/repos/add`);
    expect(call?.body).toEqual({ repo: 'https://github.com/Sonarr/Sonarr' });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');

    const row = wrapper.get('[data-repo="Sonarr/Sonarr"]');
    expect(row.get('[data-test="github-releases-release"]').text()).toContain('v4.0.10');
    expect(row.get('[data-test="github-releases-release"]').attributes('href')).toBe(
      'https://github.com/Sonarr/Sonarr/releases/tag/v4.0.10',
    );
    expect(wrapper.find('[data-test="github-releases-not-notified"]').exists()).toBe(false);
  });

  it('erreur d’un dépôt, pause, retrait et vérification', async () => {
    const failing: GithubReleasesResponse = {
      ...FOLLOWED,
      repos: FOLLOWED.repos.map((repo) => ({ ...repo, error: 'rate_limited' as const })),
    };
    const paused: GithubReleasesResponse = {
      ...FOLLOWED,
      repos: FOLLOWED.repos.map((repo) => ({ ...repo, enabled: false })),
    };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: failing }),
        [`POST ${URL}/repos/Sonarr/Sonarr/edit`]: () => ({ body: paused }),
        [`POST ${URL}/check`]: () => ({ body: paused }),
        [`POST ${URL}/repos/Sonarr/Sonarr/delete`]: () => ({ body: EMPTY }),
      },
      '#section-github-releases',
    );
    expect(wrapper.get('[data-test="github-releases-error"]').text()).toBe(
      t('admin.github_releases.errors.rate_limited'),
    );

    await wrapper.get('[data-test="github-releases-toggle"] input').setValue(false);
    await settle();
    expect(fake.calls.find((item) => item.url === `${URL}/repos/Sonarr/Sonarr/edit`)?.body).toEqual(
      { enabled: false },
    );
    expect(wrapper.get('[data-repo="Sonarr/Sonarr"]').text()).toContain(
      t('admin.github_releases.paused'),
    );

    await wrapper.get('[data-test="github-releases-check"]').trigger('click');
    await settle();
    expect(fake.calls.some((item) => item.url === `${URL}/check`)).toBe(true);

    await wrapper.get('[data-test="github-releases-remove"]').trigger('click');
    await settle();
    expect(wrapper.find('[data-test="github-releases-empty"]').exists()).toBe(true);
  });

  it('jeton : jamais réaffiché, enregistré puis retiré', async () => {
    const withToken = { ...EMPTY, tokenSet: true };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: EMPTY }),
        [`POST ${URL}/token`]: (request) => ({
          body: (request.body as { token: string }).token === '' ? EMPTY : withToken,
        }),
      },
      '#section-github-releases',
    );
    expect(wrapper.get('[data-test="github-releases-token-state"]').text()).toBe(
      t('admin.github_releases.token_unset'),
    );
    const input = wrapper.get<HTMLInputElement>('[data-test="github-releases-token"] input');
    type('ghp_secret', input.element);
    await settle();
    await wrapper.get('[data-test="github-releases-token-save"]').trigger('submit');
    await settle();
    expect(fake.calls.find((item) => item.url === `${URL}/token`)?.body).toEqual({
      token: 'ghp_secret',
    });
    expect(input.element.value).toBe('');
    expect(wrapper.get('[data-test="github-releases-token-state"]').text()).toBe(
      t('admin.github_releases.token_set'),
    );

    await wrapper.get('[data-test="github-releases-token-clear"]').trigger('click');
    await settle();
    expect(fake.calls.filter((item) => item.url === `${URL}/token`).at(-1)?.body).toEqual({
      token: '',
    });
    expect(wrapper.find('[data-test="github-releases-token-clear"]').exists()).toBe(false);
  });
});
