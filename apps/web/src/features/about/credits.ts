// SPDX-License-Identifier: AGPL-3.0-or-later
// Contenu fixe de la page À propos (lot 22) : liens du projet, crédits et
// dépendances notables (noms propres, non traduits ; la licence de chacune
// est vérifiée par `tools/check-licenses.js`).

import { SOURCE_CODE_URL, UPSTREAM_PROJECT_URL } from '@hubarr/shared';

/** Texte de la licence dans le dépôt public. */
export const LICENSE_URL = `${SOURCE_CODE_URL}/blob/main/LICENSE`;

/** Mentions et crédits complets (`NOTICE.md`). */
export const NOTICE_URL = `${SOURCE_CODE_URL}/blob/main/NOTICE.md`;

/** Composant tiers crédité sur la page. */
export interface Credit {
  name: string;
  /** Auteur ou éditeur (nom propre). */
  author: string;
  license: string;
  url: string;
  /** Clé i18n du rôle dans Hubarr. */
  roleKey: string;
}

/** Projet d'origine puis ressources embarquées (icônes, polices), comme `NOTICE.md`. */
export const CREDITS: readonly Credit[] = [
  {
    name: 'Prismarr',
    author: 'Shoshuo',
    license: 'AGPL-3.0-or-later',
    url: UPSTREAM_PROJECT_URL,
    roleKey: 'about.credits.role.inspiration',
  },
  {
    name: 'Material Symbols',
    author: 'Google',
    license: 'Apache-2.0',
    url: 'https://github.com/google/material-design-icons',
    roleKey: 'about.credits.role.icons',
  },
  {
    name: 'Sora',
    author: 'The Sora Project Authors',
    license: 'OFL-1.1',
    url: 'https://github.com/sora-xor/sora-font',
    roleKey: 'about.credits.role.font_heading',
  },
  {
    name: 'DM Sans',
    author: 'The DM Sans Project Authors',
    license: 'OFL-1.1',
    url: 'https://github.com/googlefonts/dm-fonts',
    roleKey: 'about.credits.role.font',
  },
  {
    name: 'JetBrains Mono',
    author: 'JetBrains',
    license: 'OFL-1.1',
    url: 'https://github.com/JetBrains/JetBrainsMono',
    roleKey: 'about.credits.role.font_mono',
  },
];

/** Dépendance notable (serveur ou interface). */
export interface Dependency {
  name: string;
  license: string;
  url: string;
}

/** Principales briques de Hubarr, interface puis serveur. */
export const DEPENDENCIES: readonly Dependency[] = [
  { name: 'Vue', license: 'MIT', url: 'https://vuejs.org' },
  { name: 'Vuetify', license: 'MIT', url: 'https://vuetifyjs.com' },
  { name: 'Vue Router', license: 'MIT', url: 'https://router.vuejs.org' },
  { name: 'Pinia', license: 'MIT', url: 'https://pinia.vuejs.org' },
  { name: 'TanStack Query', license: 'MIT', url: 'https://tanstack.com/query' },
  { name: 'Vue I18n', license: 'MIT', url: 'https://vue-i18n.intlify.dev' },
  { name: 'Fastify', license: 'MIT', url: 'https://fastify.dev' },
  { name: 'Zod', license: 'MIT', url: 'https://zod.dev' },
  { name: 'Drizzle ORM', license: 'Apache-2.0', url: 'https://orm.drizzle.team' },
  {
    name: 'better-sqlite3',
    license: 'MIT',
    url: 'https://github.com/WiseLibs/better-sqlite3',
  },
  { name: 'Argon2', license: 'MIT', url: 'https://github.com/ranisalt/node-argon2' },
];
