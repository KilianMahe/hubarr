// SPDX-License-Identifier: AGPL-3.0-or-later
// Assistant de premier démarrage, étapes de l'admin connecté (ticket #331) :
// Services (section des paramètres, « Passer » tant que rien n'est connecté),
// Préférences (envoi des seuls réglages modifiés) et Terminé (récapitulatif).
import type { ServicesHealthResponse } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VAutocomplete } from 'vuetify/components';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { SETUP_STEPS, setupStepIndex, stepOf } from '../src/features/setup/setup-steps';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settingsOf, settle } from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

const HEALTH: ServicesHealthResponse = {
  services: {},
  instances: { radarr: [], sonarr: [] },
  ok: 0,
  total: 0,
  timestamp: '2026-12-08T12:00:00Z',
};

/** Réglages avec Prowlarr enregistré et deux instances Radarr. */
function connectedSettings() {
  const base = settingsOf();
  const instance = (id: number, slug: string) => ({
    id,
    type: 'radarr' as const,
    slug,
    name: slug,
    url: `http://${slug}:7878`,
    hasApiKey: true,
    enabled: true,
    isDefault: id === 1,
    position: id,
    defaultQualityProfileId: null,
  });
  return settingsOf({
    services: { ...base.services, prowlarr: { ...base.services.prowlarr, saved: true } },
    instances: { ...base.instances, radarr: [instance(1, 'radarr'), instance(2, 'radarr-4k')] },
  });
}

beforeEach(async () => {
  await setLocale('en');
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('étapes de l’assistant', () => {
  it('numérote les cinq étapes dans l’ordre', () => {
    expect(SETUP_STEPS.map((step) => step.route)).toEqual([
      'setup-welcome',
      'setup-admin',
      'setup-services',
      'setup-preferences',
      'setup-done',
    ]);
    expect(setupStepIndex('setup-preferences')).toBe(3);
    expect(setupStepIndex('inconnue')).toBe(0);
    expect(stepOf('services')).toEqual({ step: 3, total: 5 });
  });

  it('réserve les étapes de l’admin connecté au rôle admin', async () => {
    fakeFetch({});
    const user = { ...ADMIN, role: 'user' as const };
    const { router } = await mountApp('/setup/services', bootstrapOf({ user }));
    expect(router.currentRoute.value.name).not.toBe('setup-services');
  });

  it('renvoie vers la Bienvenue tant que l’installation est à faire', async () => {
    fakeFetch({ 'GET /api/setup': () => ({ body: { next: 'welcome' } }) });
    const { router } = await mountApp('/setup/fin', bootstrapOf({ setupRequired: true }));
    expect(router.currentRoute.value.name).toBe('setup-welcome');
  });
});

describe('étape Services', () => {
  it('affiche la section des services et propose de passer l’étape', async () => {
    fakeFetch({
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
      'GET /api/health/services': () => ({ body: HEALTH }),
    });
    const { wrapper, router } = await mountApp('/setup/services', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.find('[data-section="services"]').exists()).toBe(true);
    expect(wrapper.text()).toContain(t('setup.eyebrow', { step: 3, total: 5 }));
    const next = wrapper.get('[data-test="setup-services-next"]');
    expect(next.text()).toBe(t('setup.step.services.skip'));
    await next.trigger('click');
    await settle();
    expect(router.currentRoute.value.name).toBe('setup-preferences');
  });

  it('propose de continuer dès qu’un service est connecté', async () => {
    fakeFetch({
      'GET /api/admin/settings': () => ({ body: connectedSettings() }),
      'GET /api/health/services': () => ({ body: HEALTH }),
    });
    const { wrapper } = await mountApp('/setup/services', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.get('[data-test="setup-services-next"]').text()).toBe(t('setup.step.next'));
  });
});

describe('étape Préférences', () => {
  it('n’enregistre que les réglages modifiés, puis passe à la fin', async () => {
    const saved = settingsOf();
    const { calls } = fakeFetch({
      'GET /api/admin/settings': () => ({ body: saved }),
      'POST /api/admin/settings': (call) => ({
        body: settingsOf({
          display: { ...saved.display, ...(call.body as { display: object }).display },
        }),
      }),
    });
    const { wrapper, router, session } = await mountApp(
      '/setup/preferences',
      bootstrapOf({ user: ADMIN }),
    );
    await settle();
    const timezone = wrapper.findComponent(VAutocomplete);
    timezone.vm.$emit('update:modelValue', 'UTC');
    await settle();
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      display: { display_timezone: 'UTC' },
    });
    expect(session.preferences.display_timezone).toBe('UTC');
    expect(router.currentRoute.value.name).toBe('setup-done');
  });

  it('passe à la fin sans rien envoyer si rien ne change', async () => {
    const { calls } = fakeFetch({
      'GET /api/admin/settings': () => ({ body: settingsOf() }),
    });
    const { wrapper, router } = await mountApp('/setup/preferences', bootstrapOf({ user: ADMIN }));
    await settle();
    await wrapper.get('form').trigger('submit');
    await settle();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    expect(router.currentRoute.value.name).toBe('setup-done');
  });
});

describe('étape Terminé', () => {
  it('récapitule les services connectés', async () => {
    fakeFetch({ 'GET /api/admin/settings': () => ({ body: connectedSettings() }) });
    const { wrapper } = await mountApp('/setup/fin', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.get('[data-test="setup-done-count"]').text()).toBe(
      t('setup.step.done.connected', { count: 2 }),
    );
    expect(wrapper.get('[data-test="setup-done-radarr"]').text()).toContain(
      t('setup.step.done.instances', { service: 'Radarr', count: 2 }),
    );
    expect(wrapper.find('[data-test="setup-done-prowlarr"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="setup-done-home"]').exists()).toBe(true);
  });

  it('invite à connecter les services plus tard quand aucun ne l’est', async () => {
    fakeFetch({ 'GET /api/admin/settings': () => ({ body: settingsOf() }) });
    const { wrapper } = await mountApp('/setup/fin', bootstrapOf({ user: ADMIN }));
    await settle();
    expect(wrapper.text()).toContain(t('setup.step.done.none'));
  });
});
