// SPDX-License-Identifier: AGPL-3.0-or-later
// Point d'entrée de la SPA : état initial du serveur, langue, thème, puis
// Pinia, routeur, TanStack Query (cache persistant restauré avant le montage)
// et montage.

import 'vuetify/styles';
// Polices auto-hébergées (OFL-1.1, NOTICE.md) : Sora (variable) pour les
// titres, DM Sans (variable, graisses 100 à 1000) pour le texte et les
// chiffres, JetBrains Mono 400 et 500 pour le vrai code (journaux, chemins).
import '@fontsource-variable/sora/wght.css';
import '@fontsource-variable/dm-sans/wght.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './theme/theme.css';
import '../components/ds/design-system.css';
import { APP_NAME, type ServicesHealthResponse } from '@hubarr/shared';
import { MutationCache, QueryCache, QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { createPinia } from 'pinia';
import { createApp, watch } from 'vue';
import App from './App.vue';
import { ApiError } from './api/client';
import { handleSessionError } from './api/errors';
import { SERVICES_HEALTH_KEY } from './health';
import { fetchBootstrap, resolveLocale } from './boot';
import { i18n, setLocale } from './plugins/i18n';
import { createHubarrVuetify } from './plugins/vuetify';
import { registerServiceWorker } from './pwa';
import { createIdbPersister, createQueryPersistence, QUERY_PERSISTENCE } from './query-persist';
import { createHubarrRouter } from './router';
import { useSessionStore } from './stores/session';

const bootstrap = await fetchBootstrap();
await setLocale(resolveLocale(window.location.search, bootstrap));
const vuetify = createHubarrVuetify();

const pinia = createPinia();
useSessionStore(pinia).hydrate(bootstrap);

// Le routeur lit l'état de santé en cache (garde « injoignable ») ; le client
// de requêtes redirige sur une session expirée : chacun a besoin de l'autre.
// Le getter n'est appelé qu'à la navigation, une fois `queryClient` créé.
const router = createHubarrRouter(pinia, undefined, {
  health: () => queryClient.getQueryData<ServicesHealthResponse>(SERVICES_HEALTH_KEY),
});

const onError = (error: unknown) => handleSessionError(error, router);
const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Inutile de rejouer une erreur de l'API (4xx) : seules les erreurs réseau le sont.
      retry: (count, error) => count < 2 && error instanceof ApiError && error.code === 'NETWORK',
    },
  },
});

// Cache persistant : restauré pour l'utilisateur connecté avant le montage
// (affichage immédiat), purgé dès que la session se ferme ou change de compte.
const session = useSessionStore(pinia);
const persistence = createQueryPersistence(queryClient, {
  persister: createIdbPersister(),
  version: () => session.version,
});
if (session.user) await persistence.start(session.user.id);
watch(
  () => session.user?.id ?? null,
  async (next, previous) => {
    if (previous !== null) await persistence.purge();
    if (next !== null) await persistence.start(next);
  },
);

// Titre de l'onglet : celui de l'écran, retraduit au changement de langue.
function updateTitle(): void {
  const to = router.currentRoute.value;
  const key = [...to.matched].reverse().find((record) => record.meta.titleKey)?.meta.titleKey;
  document.title = key ? `${i18n.global.t(key)} - ${APP_NAME}` : APP_NAME;
}
router.afterEach(updateTitle);
watch(i18n.global.locale, updateTitle);

createApp(App)
  .use(pinia)
  .use(i18n)
  .use(vuetify.plugin)
  .use(router)
  .use(VueQueryPlugin, { queryClient })
  .provide(QUERY_PERSISTENCE, persistence)
  .mount('#app');

// La version n'est connue qu'avec une session : le worker s'enregistre dès
// qu'elle l'est (au démarrage, ou après la connexion).
const stopWorkerWatch = watch(
  () => session.version,
  (version) => {
    if (version === '') return;
    registerServiceWorker(version);
    queueMicrotask(() => {
      stopWorkerWatch();
    });
  },
  { immediate: true },
);
