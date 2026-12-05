// SPDX-License-Identifier: AGPL-3.0-or-later
// Session côté client : état initial du serveur (`GET /api/bootstrap`),
// utilisateur connecté, connexion, déconnexion et fin de l'assistant. Le jeton
// CSRF est tenu par le client API (`api.setCsrfToken`).

import {
  DEFAULT_USER_PREFERENCES,
  bootstrapResponseSchema,
  hasAccess,
  defaultDisplayValues,
  loginResponseSchema,
  type AccessLevel,
  type AuthUser,
  type BootstrapResponse,
  type BootstrapServices,
  type DisplayValues,
  type LoginRequest,
  type LoginResponse,
  type LogoutRequest,
  type ServiceId,
  type SetupAdminResponse,
  type UserPreferences,
} from '@hubarr/shared';
import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { currentEndpoint, unsubscribeBrowser } from '../../features/profile/web-push';
import { api } from '../api/client';
import { live } from '../live';

export const useSessionStore = defineStore('session', () => {
  const user = ref<AuthUser | null>(null);
  const setupRequired = ref(false);
  const version = ref('');
  /** Bouton « Se connecter avec Plex » de l'écran de connexion. */
  const plexLogin = ref(false);
  /** Boutons « Se connecter avec Emby / Jellyfin » (lot 29). */
  const embyLogin = ref(false);
  const jellyfinLogin = ref(false);
  /** Bouton de l'authentification unique (lot 40) : nom du fournisseur, ou `null`. */
  const oidcLogin = ref<string | null>(null);
  /** Faux si `GET /api/bootstrap` n'a pas répondu : le serveur est injoignable. */
  const serverReachable = ref(true);
  /** Services configurés, instances et visibilité dans le menu (tiroir, gardes). */
  const services = ref<BootstrapServices>(emptyServices());
  /** Préférences d'affichage (formats, densité, page d'accueil, toasts…). */
  const preferences = ref<DisplayValues>(
    defaultDisplayValues(Intl.DateTimeFormat().resolvedOptions().timeZone),
  );

  /** Préférences du compte connecté (modes et filtre d'ouverture des pages). */
  const userPreferences = ref<UserPreferences>({ ...DEFAULT_USER_PREFERENCES });
  // Cadence de rafraîchissement (lot 25) : flux temps réel et relectures périodiques.
  watch(
    () => userPreferences.value.refreshRate,
    (rate) => {
      live.setRate(rate);
    },
    { immediate: true },
  );

  const authenticated = computed(() => user.value !== null);
  const isAdmin = computed(() => user.value?.role === 'admin');

  /**
   * Droit du compte sur un service (instance Radarr/Sonarr ; sans slug : au
   * moins une). Le serveur reste l'autorité : ceci ne sert qu'à l'affichage.
   * Exposé en valeur calculée et non en action : un appel (dans un rendu) ne
   * passe pas par le suivi des actions de Pinia.
   */
  const can = computed(
    () =>
      (service: ServiceId, slug: string | null | undefined, level: AccessLevel): boolean =>
        hasAccess(user.value, service, slug ?? null, level),
  );

  function hydrate(bootstrap: BootstrapResponse | null): void {
    serverReachable.value = bootstrap !== null;
    if (bootstrap === null) return;
    user.value = bootstrap.user;
    setupRequired.value = bootstrap.setupRequired;
    version.value = bootstrap.version;
    plexLogin.value = bootstrap.plexLogin;
    embyLogin.value = bootstrap.embyLogin ?? false;
    jellyfinLogin.value = bootstrap.jellyfinLogin ?? false;
    oidcLogin.value = bootstrap.oidcLogin ?? null;
    services.value = bootstrap.services;
    preferences.value = bootstrap.preferences;
    userPreferences.value = bootstrap.userPreferences;
    api.setCsrfToken(bootstrap.csrfToken);
  }

  function setPreferences(next: DisplayValues): void {
    preferences.value = next;
  }

  function setUserPreferences(next: UserPreferences): void {
    userPreferences.value = next;
  }

  function setServices(next: BootstrapServices): void {
    services.value = next;
  }

  /**
   * Relit l'état des services et le compte (après la connexion : le bootstrap
   * initial était anonyme ; après un refus : les droits ont pu changer).
   */
  async function refreshServices(): Promise<void> {
    try {
      const bootstrap = await api.get('/api/bootstrap', bootstrapResponseSchema);
      // Version d'abord : le cache persistant démarre au changement d'utilisateur.
      if (bootstrap.version !== '') version.value = bootstrap.version;
      if (bootstrap.user !== null) user.value = bootstrap.user;
      services.value = bootstrap.services;
      preferences.value = bootstrap.preferences;
      userPreferences.value = bootstrap.userPreferences;
    } catch {
      // Le shell reste utilisable ; les gardes se fient à l'état connu.
    }
  }

  async function login(request: LoginRequest): Promise<void> {
    await signedIn(await api.post('/api/auth/login', request, loginResponseSchema));
  }

  /** Session ouverte (mot de passe ou Plex). */
  async function signedIn(response: LoginResponse): Promise<void> {
    // La session est régénérée : l'ancien jeton est refusé.
    api.setCsrfToken(response.csrfToken);
    // Bootstrap relu avant de poser l'utilisateur : version et préférences
    // de l'installation ne sont renvoyées qu'à une session connectée.
    await refreshServices();
    user.value = response.user;
  }

  async function logout(): Promise<void> {
    // Appareil partagé : l'abonnement web push de ce navigateur est retiré du
    // compte, puis du service de push (#248). Un échec n'empêche pas la déconnexion.
    const pushEndpoint = await currentEndpoint().catch(() => null);
    try {
      await api.post(
        '/api/auth/logout',
        pushEndpoint === null ? {} : ({ pushEndpoint } satisfies LogoutRequest),
      );
    } finally {
      if (pushEndpoint !== null) await unsubscribeBrowser().catch(() => undefined);
      user.value = null;
      services.value = emptyServices();
      userPreferences.value = { ...DEFAULT_USER_PREFERENCES };
      // Nouveau jeton pour la session anonyme (connexion suivante).
      await api.refreshCsrfToken().catch(() => undefined);
    }
  }

  /** Admin créé par l'assistant : connecté dans une session neuve. */
  function completeSetup(response: SetupAdminResponse): void {
    api.setCsrfToken(response.csrfToken);
    user.value = response.user;
    setupRequired.value = false;
    void refreshServices();
  }

  function setUser(next: AuthUser): void {
    user.value = next;
  }

  /** Session expirée ou fermée ailleurs (401). */
  function expire(): void {
    user.value = null;
  }

  /** Installation à refaire (409 `SETUP_REQUIRED`, base remise à zéro). */
  function requireSetup(): void {
    setupRequired.value = true;
    user.value = null;
  }

  return {
    user,
    setupRequired,
    version,
    plexLogin,
    embyLogin,
    jellyfinLogin,
    oidcLogin,
    serverReachable,
    services,
    preferences,
    userPreferences,
    authenticated,
    isAdmin,
    can,
    hydrate,
    login,
    signedIn,
    logout,
    completeSetup,
    setUser,
    setServices,
    setPreferences,
    setUserPreferences,
    refreshServices,
    expire,
    requireSetup,
  };
});

function emptyServices(): BootstrapServices {
  return { states: {}, instances: { radarr: [], sonarr: [], lidarr: [] }, sidebar: {} };
}
