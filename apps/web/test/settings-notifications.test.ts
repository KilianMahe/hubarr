// SPDX-License-Identifier: AGPL-3.0-or-later
// Paramètres : notifications et téléchargements bloqués.

import {
  NOTIFICATION_EVENTS,
  type NotificationLogEntry,
  type NotificationChannel,
} from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { useNotifyStore } from '../src/app/stores/notify';
import { settle } from './helpers';
import { must, open, settingsOf, type } from './settings-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('paramètres : notifications', () => {
  const URL = '/api/admin/settings/notifications';
  const EVENTS = Object.fromEntries(
    NOTIFICATION_EVENTS.map((id) => [id, { enabled: id !== 'download_completed', priority: 3 }]),
  ) as NotificationChannel['events'];
  const NTFY_CONFIG = {
    type: 'ntfy' as const,
    serverUrl: 'https://ntfy.sh',
    topic: 'maison',
    auth: 'token' as const,
    user: '',
    hasToken: true,
    hasPassword: false,
  };
  const NTFY: NotificationChannel = {
    id: 1,
    type: 'ntfy',
    name: 'Téléphone',
    enabled: true,
    ready: true,
    config: NTFY_CONFIG,
    events: EVENTS,
    importSources: [],
  };
  const DISCORD: NotificationChannel = {
    id: 2,
    type: 'discord',
    name: 'Discord',
    enabled: false,
    ready: true,
    config: { type: 'discord', hasWebhookUrl: true },
    events: EVENTS,
    importSources: [],
  };
  const LOG: NotificationLogEntry[] = [
    {
      id: 2,
      at: '2026-11-18T12:00:00.000Z',
      event: 'test',
      channel: { name: 'Téléphone', type: 'ntfy' },
      title: 'Hubarr : test',
      status: 'failed',
      error: 'unauthorized',
      httpStatus: 401,
    },
  ];
  const snapshot = (channels: NotificationChannel[], log: NotificationLogEntry[] = []) => ({
    publicUrl: '',
    digest: { day: 1, hour: 9, nextAt: '2026-11-23T09:00:00.000Z' },
    channels,
    importSources: [{ id: 'radarr:films', service: 'radarr' as const, label: 'Radarr · Films' }],
    log,
  });
  /** Formulaire de la fenêtre du canal. */
  const dialog = () => must(document.body.querySelector('[data-test="channel-dialog"]'));
  const input = (root: ParentNode, test: string) =>
    must(root.querySelector<HTMLInputElement>(`[data-test="${test}"] input`));

  it('liste vide, puis canaux avec leur état, et historique avec le canal', async () => {
    const empty = await open(
      settingsOf(),
      { [`GET ${URL}`]: () => ({ body: snapshot([]) }) },
      '#section-notifications',
    );
    const section = empty.wrapper.get('[data-section="notifications"]');
    expect(section.get('[data-test="channels-empty"]').text()).toBe(
      t('admin.notifications.channels_empty'),
    );
    expect(section.get('[data-test="notifications-log-empty"]').text()).toBe(
      t('admin.notifications.log_empty'),
    );
    empty.wrapper.unmount();
    document.body.innerHTML = '';

    const { wrapper } = await open(
      settingsOf(),
      { [`GET ${URL}`]: () => ({ body: snapshot([NTFY, DISCORD], LOG) }) },
      '#section-notifications',
    );
    const rows = wrapper.findAll('[data-test="channel-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.text()).toContain('Téléphone');
    expect(rows[0]?.text()).toContain(
      t('admin.notifications.events_count', {
        count: NOTIFICATION_EVENTS.length - 1,
      }),
    );
    expect(rows[0]?.get('[data-test="channel-state"]').text()).toBe(
      t('admin.notifications.channel_state.enabled'),
    );
    expect(rows[1]?.get('[data-test="channel-state"]').text()).toBe(
      t('admin.notifications.channel_state.disabled'),
    );
    const log = wrapper.get('[data-test="notifications-log-row"]');
    expect(log.text()).toContain('Hubarr : test');
    expect(log.text()).toContain(t('admin.notifications.events.test.label'));
    expect(log.text()).toContain('Téléphone');
    expect(log.text()).toContain(t('admin.notifications.error.unauthorized', { status: 401 }));
    expect(log.text()).toContain(t('admin.notifications.status.failed'));
  });

  it('ntfy : modification sans renvoyer le jeton, puis test depuis la liste', async () => {
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: snapshot([NTFY]) }),
        [`POST ${URL}/channels/1/edit`]: () => ({
          body: {
            ...snapshot([{ ...NTFY, config: { ...NTFY_CONFIG, topic: 'chalet' } }]),
            channelId: 1,
            secret: null,
          },
        }),
        [`POST ${URL}/channels/1/test`]: () => ({
          body: { ok: true, error: null, httpStatus: null },
        }),
      },
      '#section-notifications',
    );
    await wrapper.get('[data-test="channel-row"]').trigger('click');
    await settle();
    // Jeton jamais réaffiché : champ vide, indication « enregistré ».
    expect(input(dialog(), 'ntfy-token').value).toBe('');
    expect(dialog().textContent).toContain(t('admin.services.secret_saved'));
    type('chalet', input(dialog(), 'ntfy-topic'));
    await settle();
    dialog().dispatchEvent(new Event('submit'));
    await settle();
    const body = fake.calls.find((item) => item.url === `${URL}/channels/1/edit`)?.body as {
      config: Record<string, unknown>;
    };
    expect(body.config).toMatchObject({ type: 'ntfy', topic: 'chalet', auth: 'token' });
    expect(body.config).not.toHaveProperty('token');
    expect(useNotifyStore().queue.map((item) => item.key)).toContain('admin.notifications.saved');

    await wrapper.get('[data-test="channel-row-test"]').trigger('click');
    await settle();
    expect(fake.calls.some((item) => item.url === `${URL}/channels/1/test`)).toBe(true);
    expect(useNotifyStore().queue.map((item) => item.key)).toContain(
      'admin.notifications.test_sent',
    );
  });

  it('résumé de la semaine : prochain envoi, jour et heure enregistrés', async () => {
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: snapshot([]) }),
        [`POST ${URL}`]: () => ({
          body: {
            ...snapshot([]),
            digest: { day: 5, hour: 18, nextAt: '2026-11-27T18:00:00.000Z' },
          },
        }),
      },
      '#section-notifications',
    );
    const card = wrapper.get('[data-test="notifications-digest"]');
    expect(card.get('[data-test="notifications-digest-next"]').text()).toContain('2026');
    const save = card.get('[data-test="notifications-digest-save"]');
    expect(save.attributes('disabled')).toBeDefined();
    await card.getComponent('[data-test="notifications-digest-day"]').setValue(5);
    await card.getComponent('[data-test="notifications-digest-hour"]').setValue(18);
    await settle();
    expect(save.attributes('disabled')).toBeUndefined();
    card.get('form').element.dispatchEvent(new Event('submit'));
    await settle();
    const body = fake.calls.find((item) => item.method === 'POST' && item.url === URL)?.body;
    expect(body).toEqual({ publicUrl: '', digest: { day: 5, hour: 18 } });
    expect(useNotifyStore().queue.map((item) => item.key)).toContain(
      'admin.notifications.digest.saved',
    );
  });

  it('webhook : création, secret montré une fois, fenêtre gardée ouverte', async () => {
    const created: NotificationChannel = {
      id: 3,
      type: 'webhook',
      name: 'Domotique',
      enabled: true,
      ready: true,
      config: { type: 'webhook', url: 'https://hooks.example/in', hasSecret: true },
      events: EVENTS,
      importSources: [],
    };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: snapshot([]) }),
        [`POST ${URL}/channels/add`]: () => ({
          body: { ...snapshot([created]), channelId: 3, secret: 'whsec_abc' },
        }),
      },
      '#section-notifications',
    );
    await wrapper.get('[data-test="channel-add"]').trigger('click');
    await settle();
    must(
      document.body.querySelector<HTMLElement>(
        '[data-test="channel-add-menu"] [data-type="webhook"]',
      ),
    ).click();
    await settle();
    type('Domotique', input(dialog(), 'channel-name'));
    type('https://hooks.example/in', input(dialog(), 'webhook-url'));
    await settle();
    dialog().dispatchEvent(new Event('submit'));
    await settle();
    expect(fake.calls.find((item) => item.url === `${URL}/channels/add`)?.body).toMatchObject({
      name: 'Domotique',
      enabled: true,
      config: { type: 'webhook', url: 'https://hooks.example/in' },
      events: { service_down: { enabled: true } },
    });
    expect(
      must(document.body.querySelector('[data-test="webhook-secret-value"]')).textContent,
    ).toBe('whsec_abc');
    expect(
      document.body.querySelector('.v-overlay--active [data-test="channel-dialog"]'),
    ).not.toBeNull();
    expect(wrapper.findAll('[data-test="channel-row"]')).toHaveLength(1);
  });

  it('Discord : création sans secret, fenêtre fermée ; après « Tester », Enregistrer la ferme (#565)', async () => {
    const created: NotificationChannel = { ...DISCORD, id: 4, name: 'Salon', enabled: true };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: snapshot([]) }),
        [`POST ${URL}/channels/add`]: () => ({
          body: { ...snapshot([created]), channelId: 4, secret: null },
        }),
        [`POST ${URL}/channels/4/test`]: () => ({ body: { ok: true } }),
      },
      '#section-notifications',
    );
    const addDiscord = async (name: string) => {
      await wrapper.get('[data-test="channel-add"]').trigger('click');
      await settle();
      must(
        document.body.querySelector<HTMLElement>(
          '[data-test="channel-add-menu"] [data-type="discord"]',
        ),
      ).click();
      await settle();
      type(name, input(dialog(), 'channel-name'));
      type('https://discord.com/api/webhooks/1/abc', input(dialog(), 'discord-webhook'));
      await settle();
    };
    const saveButton = () =>
      must(document.body.querySelector<HTMLButtonElement>('[data-test="channel-save"]'));
    const adds = () => fake.calls.filter((item) => item.url === `${URL}/channels/add`);
    /** Fenêtre affichée (Vuetify garde son contenu dans le document une fois fermée). */
    const shown = () =>
      document.body.querySelector('.v-overlay--active [data-test="channel-dialog"]') !== null;

    // Enregistrer : canal créé, fenêtre fermée.
    await addDiscord('Salon');
    expect(shown()).toBe(true);
    dialog().dispatchEvent(new Event('submit'));
    await settle();
    expect(adds()).toHaveLength(1);
    expect(shown()).toBe(false);

    // « Tester » crée le canal ; Enregistrer reste actif et ferme la fenêtre
    // sans nouvelle requête.
    await addDiscord('Salon');
    must(document.body.querySelector<HTMLElement>('[data-test="channel-test"]')).click();
    await settle();
    expect(adds()).toHaveLength(2);
    expect(shown()).toBe(true);
    expect(saveButton().disabled).toBe(false);
    saveButton().click();
    await settle();
    expect(shown()).toBe(false);
    expect(adds()).toHaveLength(2);
    expect(fake.calls.some((item) => item.url.endsWith('/edit'))).toBe(false);
  });

  it('imports (#458) : instances cochées sous l’événement, envoyées avec le canal', async () => {
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        [`GET ${URL}`]: () => ({ body: snapshot([NTFY]) }),
        [`POST ${URL}/channels/1/edit`]: () => ({
          body: { ...snapshot([NTFY]), channelId: 1, secret: null },
        }),
      },
      '#section-notifications',
    );
    await wrapper.findAll('[data-test="channel-row"]')[0]?.trigger('click');
    await settle();
    must(document.body.querySelector<HTMLElement>('[data-test="channel-tab-events"]')).click();
    await settle();
    const event = () => must(dialog().querySelector<HTMLElement>('[data-event="media_imported"]'));
    const toggle = () => {
      must(
        event().querySelector<HTMLInputElement>('[data-test="channel-event-enabled"] input'),
      ).click();
    };
    // Événement coché : liste des instances ; décoché : aucune.
    const sources = () => dialog().querySelector('[data-test="channel-import-sources"]');
    expect(sources()).not.toBeNull();
    toggle();
    await settle();
    expect(sources()).toBeNull();
    toggle();
    await settle();
    const source = must(
      dialog().querySelector<HTMLInputElement>('[data-source="radarr:films"] input'),
    );
    expect(source.closest('[data-test="channel-import-source"]')?.textContent).toContain(
      'Radarr · Films',
    );
    source.click();
    await settle();
    dialog().dispatchEvent(new Event('submit'));
    await settle();
    expect(fake.calls.find((item) => item.url === `${URL}/channels/1/edit`)?.body).toMatchObject({
      events: { media_imported: { enabled: true } },
      importSources: ['radarr:films'],
    });
  });

  it('Discord : événements sans priorité', async () => {
    const { wrapper } = await open(
      settingsOf(),
      { [`GET ${URL}`]: () => ({ body: snapshot([NTFY, DISCORD]) }) },
      '#section-notifications',
    );
    await wrapper.findAll('[data-test="channel-row"]')[1]?.trigger('click');
    await settle();
    must(document.body.querySelector<HTMLElement>('[data-test="channel-tab-events"]')).click();
    await settle();
    const events = must(dialog().querySelector('[data-test="channel-events"]'));
    expect(events.querySelectorAll('[data-test="channel-event-enabled"]')).toHaveLength(
      NOTIFICATION_EVENTS.length,
    );
    expect(events.querySelectorAll('[data-test="channel-event-priority"]')).toHaveLength(0);
    expect(dialog().textContent).toContain(t('admin.notifications.discord.priority_hint'));
  });
});

describe('paramètres : téléchargements bloqués', () => {
  it('seuil et remplacement automatique enregistrés, vérification immédiate', async () => {
    const settings = { thresholdMinutes: 30, autoAction: false, autoActionMinutes: 60 };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'GET /api/admin/settings/stalled': () => ({ body: { settings } }),
        'POST /api/admin/settings/stalled': (call) => ({
          body: { settings: { ...settings, ...(call.body as object) } },
        }),
        'POST /api/admin/settings/stalled/check': () => ({ body: { settings } }),
      },
      '#section-stalled',
    );
    const section = wrapper.get('[data-section="stalled"]');
    expect(section.find('[data-test="stalled-auto-minutes"]').exists()).toBe(false);
    await section.get('[data-test="stalled-threshold"] input').setValue('45');
    await section.get('[data-test="stalled-auto"] input').setValue(true);
    await settle();
    expect(section.find('[data-test="stalled-auto-minutes"]').exists()).toBe(true);
    await section.get('[data-test="stalled-save"]').trigger('click');
    await settle();
    expect(
      fake.calls.find(
        (item) => item.method === 'POST' && item.url === '/api/admin/settings/stalled',
      )?.body,
    ).toEqual({ thresholdMinutes: 45, autoAction: true, autoActionMinutes: 60 });
    await section.get('[data-test="stalled-check"]').trigger('click');
    await settle();
    expect(fake.calls.some((item) => item.url === '/api/admin/settings/stalled/check')).toBe(true);
  });
});
