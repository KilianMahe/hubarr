// SPDX-License-Identifier: AGPL-3.0-or-later
// Page des paramètres : services, test de connexion, instances Radarr/Sonarr.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';
import { HEALTH, instance, must, open, settingsOf, type } from './settings-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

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

  it('Audible : « Activé » ou « Désactivé » selon l’interrupteur, jamais « Vérification… » (#563)', async () => {
    const { wrapper } = await open(
      settingsOf({ audible: { saved: true, configured: true, enabled: true } }),
    );
    const card = wrapper.get('[data-service-card="audible"]');
    expect(card.get('[data-test="service-state"]').attributes('data-status')).toBe('downloaded');
    expect(card.text()).toContain(t('admin.services.state.enabled'));
    expect(card.text()).not.toContain(t('admin.services.state.checking'));
    wrapper.unmount();

    const off = await open(
      settingsOf({ audible: { saved: false, configured: false, enabled: false } }),
    );
    const disabled = off.wrapper.get('[data-service-card="audible"]');
    expect(disabled.get('[data-test="service-state"]').attributes('data-status')).toBe('paused');
    expect(disabled.text()).toContain(t('admin.services.state.disabled'));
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

  it('BookOrbit : demandes de livres cochées par défaut, décochées à l’enregistrement (#576)', async () => {
    const { wrapper, fake } = await open(
      settingsOf({
        bookorbit: { saved: true, url: 'http://bo', hasApiKey: true, requests: true },
      }),
      { 'POST /api/admin/settings': () => ({ body: settingsOf() }) },
    );
    const card = wrapper.get('[data-service-card="bookorbit"]');
    const checkbox = card.get<HTMLInputElement>('[data-test="service-requests"] input');
    expect(checkbox.element.checked).toBe(true);
    expect(
      wrapper.find('[data-service-card="prowlarr"] [data-test="service-requests"]').exists(),
    ).toBe(false);
    await checkbox.setValue(false);
    await card.get('form').trigger('submit');
    await settle();
    expect(
      fake.calls.find((item) => item.method === 'POST' && item.url === '/api/admin/settings')?.body,
    ).toEqual({ services: { bookorbit: { url: 'http://bo', apiKey: '', requests: false } } });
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

  it('« Tester » BookOrbit : avertit d’une clé en écriture ou administrateur (#507)', async () => {
    const { wrapper } = await open(
      settingsOf({ bookorbit: { saved: true, url: 'http://bookorbit:3000' } }),
      {
        'POST /api/admin/settings/test/bookorbit': () => ({
          body: {
            ok: true,
            service: 'BookOrbit',
            category: 'ok',
            http: 200,
            warnings: ['key_write', 'key_admin'],
          },
        }),
      },
    );
    const card = wrapper.get('[data-service-card="bookorbit"]');
    await card.get('[data-test="service-test"]').trigger('click');
    await settle();
    expect(card.get('[data-test="test-result"]').text()).toBe(
      t('admin.test.category.ok', { http: 200 }),
    );
    expect(card.get('[data-test="test-warning-key_write"]').text()).toBe(
      t('admin.test.warning.key_write'),
    );
    expect(card.get('[data-test="test-warning-key_admin"]').text()).toBe(
      t('admin.test.warning.key_admin'),
    );
  });

  it('« Tester » Audiobookshelf : avertit d’une clé d’administrateur (#616)', async () => {
    const { wrapper } = await open(
      settingsOf({ audiobookshelf: { saved: true, url: 'http://audiobookshelf:13378' } }),
      {
        'POST /api/admin/settings/test/audiobookshelf': () => ({
          body: {
            ok: true,
            service: 'Audiobookshelf',
            category: 'ok',
            http: 200,
            warnings: ['audiobookshelf_admin'],
          },
        }),
      },
    );
    const card = wrapper.get('[data-service-card="audiobookshelf"]');
    await card.get('[data-test="service-test"]').trigger('click');
    await settle();
    expect(card.get('[data-test="test-warning-audiobookshelf_admin"]').text()).toBe(
      t('admin.test.warning.audiobookshelf_admin'),
    );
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
