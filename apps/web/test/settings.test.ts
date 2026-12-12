// SPDX-License-Identifier: AGPL-3.0-or-later
// Page des paramètres : services, test de connexion, instances Radarr/Sonarr.

import {
  DASHBOARD_SECTIONS,
  DEFAULT_AUDIBLE_SETTINGS,
  NOTIFICATION_EVENTS,
  SERVICE_IDS,
  defaultDisplayValues,
  isInstanceType,
  type FlatServiceId,
  type FlatServiceState,
  type NotificationLogEntry,
  type NotificationChannel,
  type ScheduledTask,
  type ServiceInstance,
  type ServicesHealthResponse,
  type SettingsResponse,
} from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { useNotifyStore } from '../src/app/stores/notify';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

const EMPTY: FlatServiceState = {
  saved: false,
  configured: false,
  enabled: true,
  url: '',
  user: '',
  hasApiKey: false,
  hasPassword: false,
};

function instance(overrides: Partial<ServiceInstance> = {}): ServiceInstance {
  return {
    id: 1,
    type: 'radarr',
    slug: 'radarr',
    name: 'Radarr',
    url: 'http://radarr:7878',
    hasApiKey: true,
    enabled: true,
    isDefault: true,
    position: 0,
    defaultQualityProfileId: null,
    ...overrides,
  };
}

function settingsOf(
  services: Partial<Record<FlatServiceId, Partial<FlatServiceState>>> = {},
  instances: Partial<SettingsResponse['instances']> = {},
): SettingsResponse {
  const all = Object.fromEntries(
    SERVICE_IDS.filter((id) => !isInstanceType(id)).map((id) => [
      id,
      { ...EMPTY, ...services[id] },
    ]),
  ) as SettingsResponse['services'];
  return {
    services: all,
    instances: { radarr: [], sonarr: [], lidarr: [], ...instances },
    sidebar: Object.fromEntries([...SERVICE_IDS, 'calendar'].map((id) => [id, true])),
    display: { ...defaultDisplayValues(), display_timezone: '' },
    systemTimezone: 'Europe/Paris',
    timezones: ['Europe/Paris', 'UTC'],
    dashboard: DASHBOARD_SECTIONS.map((key) => ({ key, visible: true })),
    backup: { exportable: 0, skipped: 0 },
    audible: { ...DEFAULT_AUDIBLE_SETTINGS },
  };
}

const HEALTH: ServicesHealthResponse = {
  services: { prowlarr: true, tmdb: null, radarr: false },
  instances: { radarr: [{ slug: 'radarr', name: 'Radarr', state: false }], sonarr: [] },
  ok: 1,
  total: 2,
  timestamp: '2026-11-18T12:00:00Z',
};

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('élément absent');
  return value;
}

function type(value: string, input: HTMLInputElement): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

/** Laisse passer la pause de l'enregistrement immédiat d'Affichage, puis l'envoi. */
async function afterSaveDelay(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 450));
  await settle();
}

async function open(
  settings: SettingsResponse,
  routes: Parameters<typeof fakeFetch>[0] = {},
  hash = '',
) {
  const fake = fakeFetch({
    'GET /api/admin/settings': () => ({ body: settings }),
    'GET /api/health/services': () => ({ body: HEALTH }),
    ...routes,
  });
  const mounted = await mountApp(`/admin/settings${hash}`, bootstrapOf({ user: ADMIN }));
  await settle();
  return { ...mounted, fake };
}

describe('paramètres : services', () => {
  it('affiche les groupes, les services connectés ouverts et leur état', async () => {
    const { wrapper } = await open(
      settingsOf({
        prowlarr: { saved: true, configured: true, url: 'http://p:9696', hasApiKey: true },
      }),
    );
    const text = wrapper.text();
    expect(text).toContain(t('admin.services.group.media'));
    expect(text).toContain('http://p:9696');
    const prowlarr = wrapper.get('[data-service-card="prowlarr"]');
    expect(prowlarr.text()).toContain(t('admin.services.state.up'));
    expect(prowlarr.text()).toContain(t('admin.services.secret_saved'));
    expect(wrapper.get('[data-service-card="tmdb"]').text()).toContain(
      t('admin.services.state.new'),
    );
    // En-tête : « N connectés sur M » ; état en point (plus de puce).
    expect(wrapper.get('[data-test="services-count"]').text()).toMatch(/^1 connected out of \d+$/);
    expect(prowlarr.get('[data-test="service-state"]').attributes('data-status')).toBe(
      'downloaded',
    );
  });

  it('enregistre les champs du service, secret vide compris (inchangé côté serveur)', async () => {
    const saved = settingsOf({
      prowlarr: { saved: true, configured: true, url: 'http://new', hasApiKey: true },
    });
    const { wrapper, fake } = await open(
      settingsOf({ prowlarr: { saved: true, url: 'http://p', hasApiKey: true } }),
      {
        'POST /api/admin/settings': () => ({ body: saved }),
      },
    );
    const card = wrapper.get('[data-service-card="prowlarr"]');
    await card.get('input[name="prowlarr-url"]').setValue('http://new');
    await card.get('form').trigger('submit');
    await settle();
    const call = fake.calls.find(
      (item) => item.method === 'POST' && item.url === '/api/admin/settings',
    );
    expect(call?.body).toEqual({ services: { prowlarr: { url: 'http://new', apiKey: '' } } });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('TrueNAS : certificat auto-signé, avertissement sur une adresse en clair', async () => {
    const { wrapper, fake } = await open(
      settingsOf({ truenas: { saved: true, url: 'http://nas', hasApiKey: true } }),
      { 'POST /api/admin/settings': () => ({ body: settingsOf() }) },
    );
    const card = wrapper.get('[data-service-card="truenas"]');
    expect(card.find('[data-test="service-insecure"]').exists()).toBe(true);
    await card.get('input[name="truenas-url"]').setValue('https://nas');
    expect(card.find('[data-test="service-insecure"]').exists()).toBe(false);
    await card.get('[data-test="service-allow-self-signed"] input').setValue(true);
    await card.get('form').trigger('submit');
    await settle();
    expect(
      fake.calls.find((item) => item.method === 'POST' && item.url === '/api/admin/settings')?.body,
    ).toEqual({
      services: {
        truenas: { url: 'https://nas', apiKey: '', user: '', allowSelfSigned: true },
      },
    });
  });

  it('Audible : sans champ de connexion, marché et intervalle enregistrés', async () => {
    const settings = settingsOf({ audible: { saved: true, enabled: true } });
    settings.audible = { market: 'fr', intervalHours: 12 };
    const { wrapper, fake } = await open(settings, {
      'POST /api/admin/settings': () => ({ body: settings }),
    });
    const card = wrapper.get('[data-service-card="audible"]');
    expect(card.find('input[name="audible-url"]').exists()).toBe(false);
    expect(card.get('[data-test="audible-setting-market"]').text()).toContain('audible.fr');
    await card.get('form').trigger('submit');
    await settle();
    expect(
      fake.calls.find((item) => item.method === 'POST' && item.url === '/api/admin/settings')?.body,
    ).toEqual({ services: { audible: {} }, audible: { market: 'fr', intervalHours: 12 } });
  });

  it('« Tester » affiche la catégorie traduite', async () => {
    const { wrapper, fake } = await open(
      settingsOf({ sabnzbd: { saved: true, url: 'http://sab' } }),
      {
        'POST /api/admin/settings/test/sabnzbd': () => ({
          body: { ok: false, service: 'SABnzbd', category: 'host_whitelist', http: 403 },
        }),
      },
    );
    const card = wrapper.get('[data-service-card="sabnzbd"]');
    await card.get('[data-test="service-test"]').trigger('click');
    await settle();
    expect(card.get('[data-test="test-result"]').text()).toBe(
      t('admin.test.category.host_whitelist', { http: 403 }),
    );
    expect(
      fake.calls.find((item) => item.url === '/api/admin/settings/test/sabnzbd')?.body,
    ).toEqual({
      url: 'http://sab',
      apiKey: '',
      user: '',
      password: '',
    });
  });

  it('recherche : filtre les services, message si rien ne correspond', async () => {
    const { wrapper } = await open(settingsOf());
    await wrapper.get('[data-test="services-search"] input').setValue('tautu');
    await settle();
    expect(wrapper.find('[data-service-card="tautulli"]').exists()).toBe(true);
    expect(wrapper.find('[data-service-card="prowlarr"]').exists()).toBe(false);
    await wrapper.get('[data-test="services-search"] input').setValue('zzz');
    await settle();
    expect(wrapper.text()).toContain(t('admin.services.no_match'));
  });
});

describe('paramètres : instances', () => {
  it('liste les instances avec leur état, ajoute une instance', async () => {
    const added = instance({
      id: 2,
      slug: 'radarr-4k',
      name: 'Radarr 4K',
      isDefault: false,
      position: 1,
    });
    const { wrapper, fake } = await open(settingsOf({}, { radarr: [instance()] }), {
      'POST /api/admin/instances/radarr/add': () => ({
        body: { type: 'radarr', instances: [instance(), added] },
      }),
    });
    const panel = wrapper.get('[data-service-card="radarr"]');
    expect(panel.text()).toContain(t('admin.services.instances_count', { count: 1 }));
    expect(panel.text()).toContain(t('admin.instances.badge.default'));
    // Ligne d'instance : URL, « Tester » à libellé.
    const row = panel.get('[data-instance-row="1"]');
    expect(row.find('.inst-row__url').exists()).toBe(true);
    expect(row.get('[data-test="instance-test"]').text()).toBe(t('admin.services.test'));
    // Instance injoignable : l'en-tête du service le signale.
    expect(panel.get('[data-test="service-state"]').attributes('data-status')).toBe('error');

    await panel.get('[data-test="instance-add"]').trigger('click');
    await settle();
    const dialog = must(document.body.querySelector('[data-test="instance-dialog-radarr"]'));
    const inputs = dialog.querySelectorAll<HTMLInputElement>('input');
    type('Radarr 4K', must(inputs[0]));
    type('http://r4k', must(inputs[1]));
    must(dialog.querySelector('form')).dispatchEvent(new Event('submit'));
    await settle();
    expect(
      fake.calls.find((item) => item.url === '/api/admin/instances/radarr/add')?.body,
    ).toMatchObject({
      name: 'Radarr 4K',
      url: 'http://r4k',
    });
    expect(wrapper.get('[data-service-card="radarr"]').text()).toContain('Radarr 4K');
  });

  it('couleur d’une instance : choisie dans la palette, envoyée, affichée', async () => {
    const colored = instance({ color: 'sky' });
    const { wrapper, fake } = await open(settingsOf({}, { radarr: [instance()] }), {
      'POST /api/admin/instances/1/edit': () => ({
        body: { type: 'radarr', instances: [colored] },
      }),
      'GET /api/medias/radarr/films/quality-profiles': () => ({ body: [] }),
    });
    const row = wrapper.get('[data-instance-row="1"]');
    await row.get('[data-test="instance-edit"]').trigger('click');
    await settle();
    const dialog = must(document.body.querySelector('[data-test="instance-dialog-radarr"]'));
    expect(
      must(dialog.querySelector('[data-test="instance-color-default"]')).getAttribute(
        'aria-checked',
      ),
    ).toBe('true');
    must(dialog.querySelector<HTMLElement>('[data-test="instance-color-sky"]')).click();
    await settle();
    must(dialog.querySelector('form')).dispatchEvent(new Event('submit'));
    await settle();
    expect(
      fake.calls.find((item) => item.url === '/api/admin/instances/1/edit')?.body,
    ).toMatchObject({ color: 'sky' });
    const mark = wrapper.get('[data-instance-row="1"] .inst-row__mark');
    expect(mark.attributes('style')).toMatch(/background/);
  });

  it('« Dans le menu » par instance et latence affichée', async () => {
    const hidden = instance({ inMenu: false });
    const { wrapper, fake } = await open(settingsOf({}, { radarr: [instance({ inMenu: true })] }), {
      'POST /api/admin/instances/1/menu': () => ({
        body: { type: 'radarr', instances: [hidden] },
      }),
      'GET /api/health/services': () => ({
        body: {
          ...HEALTH,
          latency: { prowlarr: 38 },
          instances: {
            radarr: [{ slug: 'radarr', name: 'Radarr', state: true, latencyMs: 41 }],
            sonarr: [],
          },
        },
      }),
    });
    const row = wrapper.get('[data-instance-row="1"]');
    expect(row.text()).toContain(t('admin.services.latency', { ms: 41 }));
    const box = row.get('[data-test="instance-in-menu"] input');
    expect((box.element as HTMLInputElement).checked).toBe(true);
    await box.trigger('click');
    await settle();
    expect(fake.calls.find((item) => item.url === '/api/admin/instances/1/menu')?.body).toEqual({
      visible: false,
    });
    expect(
      (
        wrapper.get('[data-instance-row="1"] [data-test="instance-in-menu"] input')
          .element as HTMLInputElement
      ).checked,
    ).toBe(false);
  });

  it('affiche l’erreur de validation renvoyée par le serveur', async () => {
    const { wrapper } = await open(settingsOf(), {
      'POST /api/admin/instances/sonarr/add': () => ({
        status: 400,
        body: {
          code: 'VALIDATION',
          details: [
            {
              path: 'url',
              code: 'url_blocked',
              message: 'admin.instances.error.url_blocked',
              reason: 'scheme',
            },
          ],
        },
      }),
    });
    await wrapper.get('[data-service-card="sonarr"] button').trigger('click');
    await settle();
    await wrapper.get('[data-service-card="sonarr"] [data-test="instance-add"]').trigger('click');
    await settle();
    must(document.body.querySelector('[data-test="instance-dialog-sonarr"] form')).dispatchEvent(
      new Event('submit'),
    );
    await settle();
    expect(document.body.querySelector('[data-test="instance-error"]')?.textContent).toContain(
      t('admin.instances.error.url_blocked', { reason: 'scheme' }),
    );
  });
});

describe('paramètres : administration des services (P5c.4, D140)', () => {
  it('bouton « Paramètres » par instance Radarr et pour Prowlarr (P5d.3, D149)', async () => {
    const { wrapper } = await open(
      settingsOf(
        { prowlarr: { saved: true, configured: true, url: 'http://p:9696', hasApiKey: true } },
        { radarr: [instance(), instance({ id: 2, slug: 'off', name: 'Off', enabled: false })] },
      ),
    );
    // Première page du premier groupe, à l'URL de l'original.
    expect(wrapper.get('[data-test="instance-settings-radarr"]').attributes('href')).toBe(
      '/medias/radarr/radarr/qualite',
    );
    // Instance désactivée : pas de paramètres.
    expect(wrapper.find('[data-test="instance-settings-off"]').exists()).toBe(false);
    expect(wrapper.get('[data-test="service-settings-prowlarr"]').attributes('href')).toMatch(
      /^\/prowlarr\//,
    );
    // Service non enregistré : pas de bouton ; l'ancien bloc de liens a disparu.
    expect(wrapper.find('[data-test="service-settings-seerr"]').exists()).toBe(false);
    expect(wrapper.find('[data-test^="admin-link-"]').exists()).toBe(false);
  });

  it('l’ancien onglet « Serveur » de Prowlarr mène aux paramètres', async () => {
    fakeFetch({
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/health/services': () => ({ body: HEALTH }),
    });
    const { router } = await mountApp('/prowlarr/serveur', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(router.currentRoute.value.name).toBe('settings-services');
  });
});

describe('paramètres : tâches planifiées', () => {
  const TASK: ScheduledTask = {
    id: 'sonarr_tba_refresh',
    enabled: false,
    mode: 'interval',
    intervalMinutes: 60,
    dailyTime: '00:00',
    weeklyDay: 1,
    running: false,
    lastRun: null,
    nextRunAt: null,
  };

  it('affiche la tâche désactivée, puis l’active', async () => {
    const enabled = { ...TASK, enabled: true, nextRunAt: '2026-11-18T13:00:00.000Z' };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'GET /api/admin/settings/tasks': () => ({ body: { tasks: [TASK] } }),
        'POST /api/admin/settings/tasks/sonarr_tba_refresh/save': () => ({ body: enabled }),
      },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="sonarr_tba_refresh"]');
    expect(card.text()).toContain(t('admin.tasks.sonarr_tba_refresh.title'));
    expect(card.text()).toContain(t('admin.tasks.never_run'));
    expect(card.text()).toContain(t('admin.tasks.not_scheduled'));
    expect(card.text()).toContain(t('admin.tasks.every_hours', { count: 1 }));
    const toggle = card.get<HTMLInputElement>('[data-test="task-enabled"] input');
    expect(toggle.element.checked).toBe(false);

    await toggle.setValue(true);
    await settle();
    const call = fake.calls.find(
      (item) => item.url === '/api/admin/settings/tasks/sonarr_tba_refresh/save',
    );
    expect(call?.body).toEqual({ enabled: true });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
    expect(card.text()).not.toContain(t('admin.tasks.not_scheduled'));
  });

  it('tâche quotidienne : heure affichée, enregistrée seulement si elle change', async () => {
    const daily: ScheduledTask = {
      ...TASK,
      id: 'plex_metadata_refresh',
      mode: 'daily',
      enabled: true,
      nextRunAt: '2026-11-18T23:00:00.000Z',
    };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'GET /api/admin/settings/tasks': () => ({ body: { tasks: [daily] } }),
        'POST /api/admin/settings/tasks/plex_metadata_refresh/save': () => ({
          body: { ...daily, dailyTime: '03:30' },
        }),
      },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="plex_metadata_refresh"]');
    expect(card.text()).toContain(t('admin.tasks.plex_metadata_refresh.title'));
    expect(card.text()).toContain(t('admin.tasks.mode.daily'));
    expect(card.find('[data-test="task-interval"]').exists()).toBe(false);
    const time = card.get<HTMLInputElement>('[data-test="task-time"] input');
    expect(time.element.value).toBe('00:00');

    const saves = () =>
      fake.calls.filter(
        (item) => item.url === '/api/admin/settings/tasks/plex_metadata_refresh/save',
      );
    // Heure inchangée ou incomplète : rien n'est envoyé.
    await time.trigger('change');
    time.element.value = '';
    await time.trigger('change');
    await settle();
    expect(saves()).toHaveLength(0);

    time.element.value = '03:30';
    await time.trigger('change');
    await settle();
    expect(saves().map((call) => call.body)).toEqual([{ dailyTime: '03:30' }]);
    expect(card.get<HTMLInputElement>('[data-test="task-time"] input').element.value).toBe('03:30');
  });

  it('tâche hebdomadaire : jour et heure affichés, sans fréquence', async () => {
    const weekly: ScheduledTask = {
      ...TASK,
      id: 'plex_episode_tba_refresh',
      mode: 'weekly',
      weeklyDay: 0,
      dailyTime: '03:00',
    };
    const { wrapper } = await open(
      settingsOf(),
      { 'GET /api/admin/settings/tasks': () => ({ body: { tasks: [weekly] } }) },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="plex_episode_tba_refresh"]');
    expect(card.text()).toContain(t('admin.tasks.plex_episode_tba_refresh.title'));
    expect(card.text()).toContain(t('admin.tasks.mode.weekly'));
    expect(card.find('[data-test="task-interval"]').exists()).toBe(false);
    // Dimanche (`weeklyDay: 0`) : dernier nom du calendrier (index 6).
    expect(card.get('[data-test="task-day"]').text()).toContain(t('calendar.weekdays.full.6'));
    expect(card.get<HTMLInputElement>('[data-test="task-time"] input').element.value).toBe('03:00');
  });

  it('« Lancer maintenant » affiche le bilan du passage', async () => {
    const done: ScheduledTask = {
      ...TASK,
      lastRun: { at: '2026-11-18T12:00:00.000Z', processed: 2, failed: ['Séries 4K'] },
    };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'GET /api/admin/settings/tasks': () => ({ body: { tasks: [TASK] } }),
        'POST /api/admin/settings/tasks/sonarr_tba_refresh/run': () => ({ body: done }),
      },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="sonarr_tba_refresh"]');
    await card.get('[data-test="task-run"]').trigger('click');
    await settle();
    expect(
      fake.calls.some((item) => item.url === '/api/admin/settings/tasks/sonarr_tba_refresh/run'),
    ).toBe(true);
    const status = card.get('[data-test="task-status"]').text();
    expect(status).toContain(t('admin.tasks.sonarr_tba_refresh.processed', { count: 2 }));
    expect(status).toContain(t('admin.tasks.failed', { names: 'Séries 4K' }));
    // « Passage terminé » : toast seulement, pas dans le centre de notifications.
    const notify = useNotifyStore();
    expect(notify.queue.map((item) => item.key)).toContain('admin.tasks.run_done');
    expect(notify.history.map((entry) => entry.key)).not.toContain('admin.tasks.run_done');
  });
});

describe('paramètres : groupes et adresses (lot 13)', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
  });

  it('desktop : onglets des groupes, puces des sections, « Services » ouvert par défaut', async () => {
    const { wrapper, router } = await open(settingsOf());
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/services');
    expect(wrapper.findAll('[data-test^="settings-group-"]').map((group) => group.text())).toEqual([
      t('admin.nav.group_services'),
      t('admin.nav.users'),
      t('admin.nav.group_interface'),
      t('admin.nav.group_automation'),
      t('admin.nav.notifications'),
      t('admin.nav.group_system'),
    ]);
    // Groupe d'une seule section : pas de puces, l'onglet porte la section.
    expect(wrapper.get('[data-test="settings-group-services"]').classes()).toContain(
      'v-tab--selected',
    );
    expect(wrapper.find('[data-test="tab-services"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="settings-chips"]').exists()).toBe(false);

    await wrapper.get('[data-test="settings-group-automation"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/tasks');
    const chips = wrapper.findAll('[data-test="settings-chips"] a');
    expect(chips.map((chip) => chip.attributes('data-test'))).toEqual([
      'tab-tasks',
      'tab-stalled',
      'tab-playback-alerts',
      'tab-cleanup',
      'tab-orphans',
      'tab-plex-languages',
      'tab-monitoring',
    ]);
    expect(wrapper.get('[data-test="tab-tasks"]').attributes('aria-current')).toBe('page');
    await wrapper.get('[data-test="tab-stalled"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/stalled');
    expect(wrapper.get('[data-test="tab-stalled"]').attributes('aria-current')).toBe('page');
    expect(wrapper.get('[data-test="tab-tasks"]').attributes('aria-current')).toBeUndefined();
  });

  it('les anciennes adresses mènent à la section', async () => {
    const { router } = await open(settingsOf(), {}, '#section-stalled');
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/automation/stalled');
    await router.push('/admin/settings#section-backup');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/system/backup');
  });

  it('mobile : liste des sections, puis la section en page avec retour', async () => {
    setViewportWidth(412);
    const { wrapper, router } = await open(settingsOf());
    const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
    expect(router.currentRoute.value.name).toBe('settings');
    expect($('[data-test="route-tabs"]')).toBeNull();
    expect($('[data-test="mobile-nav-more"]')?.getAttribute('aria-current')).toBe('page');
    expect(wrapper.findAll('[data-test^="tab-"]')).toHaveLength(15);
    expect(wrapper.find('.settings-content').exists()).toBe(false);
    expect($('[data-test="page-header"] .page-header__meta')?.textContent.trim()).toBe(
      t('admin.page.subtitle_short'),
    );

    await wrapper.get('[data-test="tab-backup"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/system/backup');
    expect($('[data-test="page-title"]')?.textContent.trim()).toBe(t('admin.nav.backup'));
    expect($('[data-test="page-header"] .page-header__meta')?.textContent.trim()).toBe(
      t('admin.nav.group_system'),
    );
    expect(wrapper.find('[data-test="settings-nav"]').exists()).toBe(false);
    expect(wrapper.find('[data-section="backup"]').exists()).toBe(true);
    // Pas de puces de sections : la liste en tient lieu.
    expect(wrapper.find('[data-test="settings-chips"]').exists()).toBe(false);

    $('[data-test="page-back"]')?.click();
    await settle();
    expect(router.currentRoute.value.name).toBe('settings');
  });

  it('mobile : section ouverte directement, le retour mène à la liste', async () => {
    setViewportWidth(412);
    const { router } = await open(settingsOf(), {}, '#section-notifications');
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/notifications');
    document.querySelector<HTMLElement>('[data-test="page-back"]')?.click();
    await settle();
    expect(router.currentRoute.value.name).toBe('settings');
    // Ancienne adresse depuis la liste (même route) : redirigée aussi.
    await router.push('/admin/settings#section-backup');
    await settle();
    expect(router.currentRoute.value.fullPath).toBe('/admin/settings/system/backup');
  });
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
    expect(wrapper.findAll('[data-test="channel-row"]')).toHaveLength(1);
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

describe('paramètres : Affichage (lot 13)', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
    localStorage.clear();
  });

  it('PC : cartes en lignes, rafraîchissement des seuls clients configurés, aperçus', async () => {
    const { wrapper } = await open(
      settingsOf({ qbittorrent: { saved: true, configured: true, url: 'http://q:8080' } }),
      {},
      '#section-display',
    );
    expect(
      wrapper.findAll('[data-display-card]').map((card) => card.attributes('data-display-card')),
    ).toEqual(['general', 'datetime', 'live', 'sidebar', 'layout']);
    expect(wrapper.find('[data-display-option="display_qbit_refresh"]').exists()).toBe(true);
    expect(wrapper.find('[data-display-option="display_deluge_refresh"]').exists()).toBe(false);
    expect(wrapper.find('[data-display-option="display_transmission_refresh"]').exists()).toBe(
      false,
    );
    // Segmenté du format d'heure ; l'aperçu suit le brouillon.
    const time = wrapper.get('[data-display-option="display_time_format"]');
    expect(time.get('[data-test="display_time_format-24h"]').attributes('aria-pressed')).toBe(
      'true',
    );
    expect(time.text()).toMatch(/\d{2}:\d{2}/);
    await time.get('[data-test="display_time_format-12h"]').trigger('click');
    expect(time.text()).toMatch(/(AM|PM)/);
    expect(time.get('[data-test="display_time_format-12h"]').attributes('aria-pressed')).toBe(
      'true',
    ); // Envoi (refusé par le faux serveur) terminé avant le test suivant.
    await afterSaveDelay();
  });

  it('PC : thème Clair / Sombre / Auto, propre au navigateur, sans envoi', async () => {
    const { wrapper, fake } = await open(settingsOf(), {}, '#section-display');
    const row = wrapper.get('[data-display-option="theme"]');
    expect(row.get('[data-test="theme-dark"]').attributes('aria-pressed')).toBe('true');
    await row.get('[data-test="theme-light"]').trigger('click');
    await settle();
    expect(document.documentElement.getAttribute('data-theme-mode')).toBe('light');
    expect(row.get('[data-test="theme-light"]').attributes('aria-pressed')).toBe('true');
    await row.get('[data-test="theme-auto"]').trigger('click');
    await settle();
    expect(row.get('[data-test="theme-auto"]').attributes('aria-pressed')).toBe('true');
    expect(['light', 'dark']).toContain(document.documentElement.getAttribute('data-theme-mode'));
    await afterSaveDelay();
    expect(fake.calls.some((call) => call.method === 'POST')).toBe(false);
    await row.get('[data-test="theme-dark"]').trigger('click');
  });

  it('PC : menu latéral, compteur, Tout masquer / afficher et aperçu', async () => {
    const { wrapper, fake } = await open(
      settingsOf({}, { radarr: [instance()] }),
      {
        'POST /api/admin/settings': () => {
          const next = settingsOf({}, { radarr: [instance()] });
          next.sidebar.sonarr = false;
          return { body: next };
        },
      },
      '#section-display',
    );
    const card = wrapper.get('[data-display-card="sidebar"]');
    const count = () => card.get('[data-test="sidebar-count"]').text();
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 23, total: 23 }));
    const preview = () => card.get('[data-test="menu-preview"]');
    expect(
      preview().find('[data-preview-entry="calendar"]').attributes('data-hidden'),
    ).toBeUndefined();

    await card.get('[data-test="sidebar-toggle-calendar"]').trigger('click');
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 22, total: 23 }));
    expect(card.get('[data-test="sidebar-toggle-calendar"]').attributes('aria-pressed')).toBe(
      'false',
    );
    expect(preview().get('[data-preview-entry="calendar"]').attributes('data-hidden')).toBe('true');

    await card.get('[data-test="sidebar-hide-all"]').trigger('click');
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 0, total: 23 }));
    await card.get('[data-test="sidebar-show-all"]').trigger('click');
    expect(count()).toBe(t('admin.display.sidebar.count', { visible: 23, total: 23 }));
    await card.get('[data-test="sidebar-toggle-sonarr"]').trigger('click');

    // Enregistrement immédiat : les changements rapprochés partent ensemble,
    // seuls les réglages modifiés (Calendrier masqué puis réaffiché : rien).
    await afterSaveDelay();
    const posts = fake.calls.filter((item) => item.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ sidebar: { sonarr: false } });
  });

  it('enregistrement immédiat : envoi partiel, état « Enregistré », pas de bouton', async () => {
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'POST /api/admin/settings': () => {
          const next = settingsOf();
          next.display.display_time_format = '12h';
          return { body: next };
        },
      },
      '#section-display',
    );
    expect(wrapper.find('[data-test="display-save"]').exists()).toBe(false);
    const time = wrapper.get('[data-display-option="display_time_format"]');
    await time.get('[data-test="display_time_format-12h"]').trigger('click');
    // Rien ne part avant la courte pause.
    expect(fake.calls.some((call) => call.method === 'POST')).toBe(false);
    await afterSaveDelay();
    const posts = fake.calls.filter((call) => call.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ display: { display_time_format: '12h' } });
    expect(wrapper.get('[data-test="display-save-state"]').text()).toBe(t('admin.display.saved'));
    expect(time.get('[data-test="display_time_format-12h"]').attributes('aria-pressed')).toBe(
      'true',
    );
  });

  it('enregistrement immédiat : en cas d’échec, la valeur enregistrée revient', async () => {
    const { wrapper } = await open(
      settingsOf(),
      { 'POST /api/admin/settings': () => ({ status: 500, body: { code: 'INTERNAL' } }) },
      '#section-display',
    );
    const time = wrapper.get('[data-display-option="display_time_format"]');
    await time.get('[data-test="display_time_format-12h"]').trigger('click');
    await afterSaveDelay();
    expect(time.get('[data-test="display_time_format-24h"]').attributes('aria-pressed')).toBe(
      'true',
    );
    expect(useNotifyStore().queue.at(-1)).toMatchObject({ kind: 'error' });
  });

  it('mobile : préférences en champs, une ligne par service, service non activé grisé', async () => {
    setViewportWidth(412);
    const { wrapper } = await open(
      settingsOf({ prowlarr: { saved: true, configured: true, url: 'http://p:9696' } }),
      {},
      '#section-display',
    );
    expect(wrapper.find('[data-display-card="preferences"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="menu-preview"]').exists()).toBe(false);
    const prowlarr = wrapper.get('[data-sidebar-toggle="prowlarr"]');
    expect(prowlarr.find('input').element.disabled).toBe(false);
    const lidarr = wrapper.get('[data-sidebar-toggle="lidarr"]');
    expect(lidarr.find('input').element.disabled).toBe(true);
    const rows = wrapper.findAll('[data-display-card="sidebar"] .hb-setting-row');
    expect(rows).toHaveLength(23);
    const indexers = rows.find((row) => row.text().includes(t('sidebar.nav.indexers')));
    expect(indexers?.text()).toContain('Prowlarr');
    expect(wrapper.text()).toContain(t('admin.display.sidebar.inactive', { service: 'Lidarr' }));
  });
});

describe('paramètres : rechercher un réglage (lot 13C)', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
  });

  it('PC : combobox dans l’en-tête, Entrée ouvre la section et montre le réglage', async () => {
    const { wrapper, router } = await open(settingsOf());
    const input = wrapper.get<HTMLInputElement>('[data-test="settings-search-input"] input');
    expect(input.attributes('role')).toBe('combobox');
    expect(input.attributes('aria-expanded')).toBe('false');

    await input.trigger('focus');
    type('TIMEZONE', input.element);
    await settle();
    expect(input.attributes('aria-expanded')).toBe('true');
    const list = wrapper.get('[data-test="settings-search-results"]');
    expect(list.attributes('role')).toBe('listbox');
    expect(input.attributes('aria-controls')).toBe(list.attributes('id'));
    const options = list.findAll('[role="option"]');
    expect(options[0]?.attributes('data-setting-result')).toBe('display_timezone');
    expect(input.attributes('aria-activedescendant')).toBe(options[0]?.attributes('id'));

    await input.trigger('keydown', { key: 'Enter' });
    await settle();
    expect(router.currentRoute.value.path).toBe('/admin/settings/interface/display');
    const row = document.querySelector('[data-setting="display_timezone"]');
    expect(row?.hasAttribute('data-setting-highlight')).toBe(true);
    expect(row?.contains(document.activeElement)).toBe(true);
    // Le paramètre `?reglage=` est retiré une fois le réglage montré.
    expect(router.currentRoute.value.query).toEqual({});
    expect(input.element.value).toBe('');
  });

  it('PC : Échap ferme la liste, aucun résultat annoncé', async () => {
    const { wrapper } = await open(settingsOf());
    const input = wrapper.get<HTMLInputElement>('[data-test="settings-search-input"] input');
    await input.trigger('focus');
    type('zzzz', input.element);
    await settle();
    expect(wrapper.find('[data-test="settings-search-empty"]').exists()).toBe(true);
    expect(wrapper.text()).toContain(t('admin.search.count', { count: 0 }));
    await input.trigger('keydown', { key: 'Escape' });
    await settle();
    expect(input.attributes('aria-expanded')).toBe('false');
  });

  it('mobile : en tête de la liste des sections, un service mène à sa carte', async () => {
    setViewportWidth(412);
    const { wrapper, router } = await open(settingsOf());
    expect(router.currentRoute.value.name).toBe('settings');
    const input = wrapper.get<HTMLInputElement>(
      '[data-test="settings-nav"] [data-test="settings-search-input"] input',
    );
    await input.trigger('focus');
    type('sonarr', input.element);
    await settle();
    await wrapper.get('[data-setting-result="service-sonarr"]').trigger('click');
    await settle();
    expect(router.currentRoute.value.path).toBe('/admin/settings/services');
    const card = document.querySelector('[data-setting="service-sonarr"]');
    expect(card?.hasAttribute('data-setting-highlight')).toBe(true);
  });
});
