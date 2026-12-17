// SPDX-License-Identifier: AGPL-3.0-or-later
// Compléments d'environnement pour happy-dom : les menus de Vuetify lisent
// `visualViewport`, absent de happy-dom. Toute application montée est démontée
// après son test : ses requêtes et minuteries ne peuvent plus rendre une fois
// l'environnement fermé (« window is not defined », qui faisait échouer la
// suite en CI).
//
// Les processus de test sont réutilisés d'un fichier à l'autre (`isolate:
// false`, #515) : ce fichier repasse avant chaque fichier de test alors que les
// modules restent chargés. Tout état gardé par un module se remet donc à zéro
// ici.

import { disableAutoUnmount, enableAutoUnmount } from '@vue/test-utils';
import { DEFAULT_LOCALE } from '@hubarr/shared';
import { afterEach, expect, vi } from 'vitest';
import { pageReadOnly } from '../src/app/access';
import { overlays } from '../src/app/overlays';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { sidebarRail } from '../src/app/sidebar-rail';

if (!('visualViewport' in globalThis)) {
  Object.defineProperty(globalThis, 'visualViewport', {
    configurable: true,
    value: Object.assign(new EventTarget(), {
      width: 1280,
      height: 800,
      offsetLeft: 0,
      offsetTop: 0,
      pageLeft: 0,
      pageTop: 0,
      scale: 1,
    }),
  });
}

// Environnement gardé d'un fichier à l'autre : stockage, document, minuteries
// et globales simulées repartent de zéro.
localStorage.clear();
sessionStorage.clear();
document.body.innerHTML = '';
vi.useRealTimers();
vi.unstubAllGlobals();

// Aucune vraie requête depuis un test (#518) : sans simulation, le `fetch` de
// happy-dom partait sur `localhost:3000` et la fermeture de la fenêtre coupait
// la connexion (« socket hang up »). Cas typique : le `afterEach` d'un fichier
// retire ses simulations (`vi.unstubAllGlobals`) et rend la largeur PC avant
// le démontage automatique, et la mise en page bureau charge ses données.
// Un appel non simulé échoue désormais tout de suite, comme un serveur
// injoignable. `vi.stubGlobal('fetch', …)` le remplace, `unstubAllGlobals` le
// remet.
globalThis.fetch = () => Promise.reject(new TypeError('fetch non simulé dans un test'));

// États partagés au niveau des modules.
pageReadOnly.value = false;
overlays.quickLook = null;
overlays.quickAdd = null;
sidebarRail.value = false;

// Langue chargée avant tout montage (#518) : sans elle, un fichier qui monte
// l'application sans `setLocale` rendait des clés brutes (avertissements
// « Not found » d'intlify) quand il était le premier de son processus, ou
// héritait du français laissé par un fichier précédent. Un fichier qui teste
// une autre langue la charge lui-même.
await setLocale(DEFAULT_LOCALE);

// Clé introuvable = test en échec (#518), au lieu d'un avertissement noyé dans
// la sortie. Seule exception : la clé inconnue voulue de `i18n.test.ts`.
const EXPECTED_MISSING_KEYS = new Set(['does.not.exist']);
const missingKeys = new Set<string>();
i18n.global.setMissingHandler((locale, key) => {
  if (!EXPECTED_MISSING_KEYS.has(key)) missingKeys.add(`${locale}:${key}`);
});
afterEach(() => {
  const keys = [...missingKeys];
  missingKeys.clear();
  expect(keys, 'clés i18n introuvables pendant le test').toEqual([]);
});

// Fenêtre remise à sa taille par défaut (celle de happy-dom) : un fichier
// précédent a pu la laisser en mobile, et plusieurs fichiers relisent
// `window.innerWidth` au chargement pour la restaurer après leurs tests.
(window as unknown as { happyDOM: { setViewport(size: object): void } }).happyDOM.setViewport({
  width: 1024,
  height: 768,
});

// `enableAutoUnmount` refuse un second appel dans le même processus : remis à
// zéro d'abord, puis réactivé pour enregistrer le `afterEach` de ce fichier.
disableAutoUnmount();
enableAutoUnmount(afterEach);
