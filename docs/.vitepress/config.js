// SPDX-License-Identifier: AGPL-3.0-or-later
// Configuration VitePress de la documentation utilisateur.
// Anglais à la racine, chaque autre langue sous /<langue>/ (`locales/<langue>.js`
// et dossier `docs/<langue>/`). Servie par Hubarr sur /docs, d'où la base.

import { defineConfig } from 'vitepress';
import en from './locales/en.js';
import fr from './locales/fr.js';
import es from './locales/es.js';
import de from './locales/de.js';
import it from './locales/it.js';
import pt from './locales/pt.js';

/**
 * Langues de la documentation : la seule liste à compléter pour en ajouter
 * une (`lang` = code de `SUPPORTED_LOCALES`, dossier = `LOCALE_INFO.docsPath`,
 * p. ex. `pt-PT` sous `pt/`).
 * L'anglais, à la racine, vient en premier.
 */
const LOCALES = [
  { dir: '', config: en },
  { dir: 'fr', config: fr },
  { dir: 'es', config: es },
  { dir: 'de', config: de },
  { dir: 'it', config: it },
  { dir: 'pt', config: pt },
];

/** Préfixe `/<langue>` les liens internes du menu et de la barre latérale d'une langue. */
function prefixLinks(themeConfig, dir) {
  const prefix = (items) =>
    items.map((item) => ({
      ...item,
      ...(item.link?.startsWith('/') ? { link: `/${dir}${item.link}` } : {}),
      ...(item.items ? { items: prefix(item.items) } : {}),
    }));
  return {
    ...themeConfig,
    nav: prefix(themeConfig.nav ?? []),
    sidebar: prefix(themeConfig.sidebar ?? []),
  };
}

const SOURCE_URL = 'https://github.com/KilianMahe/hubarr';

export default defineConfig({
  base: '/docs/',
  title: 'Hubarr',
  cleanUrls: false,
  // Données du site dans un chunk à part plutôt qu'en script inline.
  metaChunk: true,
  // En dev, le front (Vite, port 5173) relaie /docs vers ce serveur sous le nom du service.
  vite: { server: { allowedHosts: ['docs'] } },
  lastUpdated: false,
  // Pas de polices ni de scripts tiers : la CSP de Hubarr les refuserait.
  head: [
    ['link', { rel: 'icon', href: '/docs/favicon.ico', sizes: '48x48' }],
    ['link', { rel: 'icon', href: '/docs/icons/hubarr.svg', type: 'image/svg+xml' }],
  ],
  themeConfig: {
    logo: '/icons/hubarr.svg',
    socialLinks: [{ icon: 'git', link: SOURCE_URL, ariaLabel: 'Source code' }],
    search: { provider: 'local' },
  },
  locales: Object.fromEntries(
    LOCALES.map(({ dir, config }) => [
      dir === '' ? 'root' : dir,
      dir === ''
        ? config
        : { ...config, link: `/${dir}/`, themeConfig: prefixLinks(config.themeConfig, dir) },
    ]),
  ),
});
