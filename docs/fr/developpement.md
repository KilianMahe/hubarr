# Développer Hubarr

Guide des contributeurs : environnement, conventions, tests et publication. L'organisation du code est décrite dans [Architecture technique](./architecture.md).

## Environnement : tout dans Docker

Seuls **Docker Engine**, **Docker Compose v2**, `git` et `make` sont nécessaires. Node, pnpm, Playwright et les navigateurs vivent dans des conteneurs ; ne lancez pas `node` ou `pnpm` sur la machine hôte.

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd Hubarr
make hooks   # make check-staged à chaque commit (aussi activé par toute commande make)
make dev     # API :7070, front :5173, faux services :7171, doc :5174
```

Ouvrez `http://localhost:5173`. Le front (Vite) et l'API (`tsx watch`) se rechargent à chaud ; la base de développement vit dans `data-dev/`. Les **faux services** (`e2e/mocks`) imitent Radarr, Sonarr, Prowlarr, Bazarr, Seerr, les clients de téléchargement, Tautulli, Tracearr, Emby, Plex et TMDB : renseignez par exemple `http://mocks:7171/radarr` avec la clé `e2e-radarr-key`. `make stack` ajoute une vraie stack (Radarr, Sonarr, Prowlarr, qBittorrent, SABnzbd) pour tester contre les applications réelles.

## Commandes

| Commande                                     | Effet                                                                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `make dev`, `make stack`, `make down`        | Environnement de développement (avec ou sans vraie stack)                                   |
| `make install`                               | Installe les dépendances (après un changement de `package.json`)                            |
| `make sh`                                    | Shell dans le conteneur `server`                                                            |
| `make lint`, `make typecheck`, `make test`   | ESLint + Prettier, types, tests Vitest                                                      |
| `make check-fast`                            | Lint + types de tout le dépôt                                                               |
| `make check-staged`                          | Hook pre-commit : lint et format des fichiers indexés (avec cache), types incrémentaux      |
| `make check`                                 | Lint + types + tests + licences                                                             |
| `make scan`                                  | Analyse Trivy des vulnérabilités des dépendances et de l'image `hubarr:local`, à la demande |
| `make e2e`                                   | Build de l'image puis Playwright en desktop et mobile (`GREP=motif` pour filtrer)           |
| `make screenshots`                           | Régénère les captures de la documentation et du README                                      |
| `make build`, `make prod`                    | Image `hubarr:local` et lancement comme en production                                       |
| `make db-generate NAME=…`, `make db-migrate` | Migration Drizzle depuis `schema.ts`, application                                           |
| `make openapi SERVICE=radarr`                | Régénère les types d'un service depuis sa spécification OpenAPI                             |
| `make docs`                                  | Build de la documentation                                                                   |
| `make publish VERSION=x.y.z`                 | Construit et pousse `naroner/hubarr:x.y.z` et `latest` (amd64 + arm64) sur Docker Hub       |
| `make smoke-arm64`                           | Démarre l'image arm64 sous émulation QEMU et vérifie sa santé                               |
| `make release VERSION=x.y.z`                 | Prépare une version (voir plus bas)                                                         |
| `make help`                                  | Toutes les cibles                                                                           |

## Conventions

- **TypeScript strict**, pas de `any` ni de `@ts-ignore` sans justification.
- **Contrats dans `packages/shared`** : tout endpoint déclare ses schémas zod dans `packages/shared/src/schemas` ; le front infère ses types de ces mêmes schémas.
- **Aucun texte en dur** dans le front : clés i18n, traduites dans chaque langue prise en charge (`packages/shared/src/i18n`, voir [Ajouter une langue](#ajouter-une-langue)). La règle ESLint `no-raw-text` le vérifie. `apps/web/test/i18n-keys.test.ts` contrôle les deux sens : chaque clé utilisée par le code existe, et chaque clé des catalogues sert quelque part (front, serveur ou paquet partagé) ; une clé qui ne sert plus se supprime de tous les catalogues.
- **Erreurs d'API** au format `{ code, message?, service?, details? }` ; messages traduits côté client.
- **Sécurité** : chaque route déclare sa politique d'accès (le serveur refuse de démarrer sinon) : `guardAdminModule()` sur les modules d'administration de Hubarr, `guardServiceModule()` sur les modules de service (chaque route déclare `config.service`, et `config.permission` quand la méthode HTTP ne distingue pas lecture et écriture), `config.access: 'user'` seulement pour une route personnelle ou un agrégat qui filtre selon `request.access` (liste figée dans `route-policies.test.ts`), jeton CSRF sur toutes les mutations, aucune URL de service exposée au navigateur (images proxifiées).
- **Licence** : en-tête `// SPDX-License-Identifier: AGPL-3.0-or-later` dans chaque fichier source (règle ESLint, corrigible par `make lint-fix`). Dépendances acceptées : MIT, Apache-2.0, ISC, BSD (vérifié par `tools/check-licenses.js`).
- **Factoriser** : un seul module pour l'administration Radarr/Sonarr, une seule vue pour les clients torrent.
- **Marges de page** : le conteneur de chaque page porte la classe `.hb-page` (`components/ds/design-system.css`), qui applique partout les mêmes marges : `--hb-page-margin` sur les côtés et en haut (8 px sur mobile, 12 px sur ordinateur) et `--hb-page-margin-bottom` en bas (0 sur mobile, 16 px sur ordinateur), définies dans `app/theme/theme.css`. Une page ne pose jamais son propre padding.
- Documentation et commentaires de haut niveau en **français**, code et identifiants en **anglais**.
- **Commits** au format Conventional Commits, en français, avec une portée : `feat(radarr): …`, `fix(auth): …`.

## Ajouter une intégration

1. **Client** dans `apps/server/src/integrations/<service>`, sur `integrations/http` (délais, disjoncteur, authentification, `UpstreamError`). Types générés depuis OpenAPI quand le service en publie une, schémas zod sinon.
2. **Configuration** : déclarer le service dans `packages/shared/src/constants/services.ts` (champs, test de connexion).
3. **Schémas** des endpoints dans `packages/shared/src/schemas/<service>.ts`.
4. **Module** Fastify dans `apps/server/src/modules/<service>` : routes, garde de service et droits (`guardServiceModule()`, `config.permission`), invalidation du cache après mutation. À l'écran, masquer les actions d'écriture avec `v-write` (ou `useServiceAccess`).
5. **Écran** dans `apps/web/src/features/<service>`, routes et entrées de menu (voir [Où ajouter une page ou un lien](#ou-ajouter-une-page-ou-un-lien)), clés i18n dans chaque langue.
6. **Faux service** dans `e2e/mocks/src/<service>` et test Playwright.
7. **Fiche** dans `docs/` (et `docs/fr/`).

## Où ajouter une page ou un lien

La navigation a plusieurs points d'entrée, desktop et mobile ; une nouvelle page ou un nouveau lien en touche le plus souvent plusieurs :

| Point d'entrée                      | Fichier                                                          | Rôle                                                                                                                                                                                                                      |
| ----------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route                               | `apps/web/src/app/router/index.ts`                               | URL (celle de l'original), titre (`meta.titleKey`), accès (`meta.requiresAdmin`, `meta.service`), onglets mobiles (`meta.tabs`), retour mobile (`meta.backTo`) ; une redirection garde une ancienne adresse valable.      |
| Entrées du menu latéral             | `apps/web/src/app/drawer.ts`                                     | Entrées des services et des pages, rangées par usage (Accueil, Bibliothèque, Pipeline…), filtrées par configuration, visibilité et droits ; dessinées par `components/SidebarNavList.vue`, partagé avec la page **Plus**. |
| Cadre du menu latéral               | `apps/web/src/components/NavDrawer.vue`                          | Logo, recherche, compte, réglages et déconnexion, rangée du bas (À propos, clair/sombre, repli).                                                                                                                          |
| Page **Plus** (mobile)              | `apps/web/src/features/more/MoreView.vue`                        | Équivalent mobile du menu latéral : compte, recherche, mêmes sections, puis **Application** (Réglages, À propos, clair/sombre).                                                                                           |
| Dock flottant (mobile)              | `apps/web/src/app/mobile-nav.ts`                                 | Jusqu'à quatre entrées épinglées par chaque compte (préférence `dock`, choisies parmi les entrées du menu), puis Plus, et l'entrée active pour une route.                                                                 |
| Onglets d'un service (mobile)       | `apps/web/src/app/route-tabs.ts`                                 | Onglets sous le titre de la page, tirés de `meta.tabs` (types dans `app/navigation.ts`).                                                                                                                                  |
| Sections des paramètres             | `apps/web/src/features/settings/sections.ts`, `SettingsView.vue` | Groupes, sections et leurs chemins (`/admin/settings/<groupe>/<section>`).                                                                                                                                                |
| Pages d'administration d'un service | `apps/web/src/app/service-admin.ts`                              | Pages de configuration et système de Radarr, Sonarr, Prowlarr et Seerr, ouvertes depuis **Paramètres → Services**.                                                                                                        |

Vérifier sur desktop (menu déplié et replié) et sur mobile (dock, **Plus**, bouton retour), en 390 px, 1440 px et 1920 × 1080, en thème clair et sombre, et couvrir le parcours par un test Vitest (`apps/web/test/shell.test.ts` pour le cadre) et un E2E ciblé.

## Ajouter une langue

L'interface et la documentation sont traduites en entier : aucun repli sur l'anglais, une clé manquante fait échouer les tests.

1. **Liste** : ajouter le code BCP 47 à `SUPPORTED_LOCALES` (`packages/shared/src/constants/i18n.ts`), avec son entrée dans `LOCALE_INFO` : nom natif (sélecteurs de langue), unités de taille (`octet` ou `byte`) et dossier de la documentation (`<code>/`, ou la seule langue pour un code régional : `pt/` pour `pt-PT`). Le code sert tel quel à `Intl` (dates, nombres, pluriels) : écrire `pt-PT`, pas `pt`. Tout le reste découle de cette liste : schémas des requêtes, préférence `display_language`, sélecteurs de langue de l'assistant et de **Paramètres → Langues**, détection de la langue du navigateur (`Accept-Language`, puis `navigator.languages`), lien **Aide**.
2. **Catalogue** : `packages/shared/src/i18n/<code>.json`, traduction complète de `en.json`, et son chargeur dans `catalogs.ts` (le type `Record<Locale, …>` refuse une langue qui n'en a pas). `packages/shared/test/i18n.test.ts` vérifie la parité stricte avec l'anglais : mêmes clés, aucune manquante ni en trop, aucun message vide, mêmes arguments ICU, catégories de pluriel valides pour la langue (`Intl.PluralRules`) et un cas `other` partout.
3. **Documentation** : `docs/.vitepress/locales/<code>.js` (libellé, description, menu, barre latérale et libellés du thème, liens relatifs au dossier de la langue), ajouté à `LOCALES` dans `docs/.vitepress/config.js`, et chaque page traduite sous `docs/<code>/`, avec des noms de page dans la langue, comme `docs/fr/`.
4. **Tests** : tests de `packages/shared`, puis l'E2E ciblé des langues (`make e2e GREP="nom natif"`) ; vérifier les écrans dans la nouvelle langue (`?_locale=<code>` affiche une page dans une langue sans rien enregistrer).

## Tests

- **Vitest** : `apps/server/test` (routes via `fastify.inject`, clients contre `MockAgent`, cache, base en mémoire) et `apps/web/test` (composants avec `@vue/test-utils`). Lancer un sous-ensemble : `docker compose -f compose.dev.yml run --rm server sh -c 'cd apps/server && pnpm exec vitest run test/modules/web'`.
- **Playwright** : l'image de production réelle (`e2e-app`, base neuve en mémoire), la même image sous un préfixe de chemin (`e2e-app-prefix`) et les faux services (`e2e-mocks`). Deux projets, desktop (1440 px) et mobile (Pixel 7), plus des contrôles d'accessibilité. `specs/screens.spec.ts` écrit les captures de référence des principaux écrans (`e2e/playwright/screenshots/`, desktop aussi en 1920 × 1080) et `make screenshots VERSION=x.y.z` celles du README et de la documentation (`specs/showcase.spec.ts`, 1920 × 1080 et 390 × 844).
- Le hook git (`make hooks`) lance `make check-staged` avant chaque commit : ESLint (avertissements compris) et Prettier, avec un cache fondé sur le contenu des fichiers, sur les seuls fichiers indexés, et un typage incrémental de chaque paquet. Ne le contournez pas. `core.hooksPath` n'est pas recopié par `git clone` : toute commande `make` active le hook dans un clone qui ne l'a pas, de même que le démarrage d'une session Claude Code (`.claude/settings.json`). Les outils lisent la copie de travail : un fichier modifié de nouveau après `git add` est signalé, sa version indexée n'étant pas celle qui est vérifiée. Le typage complet du front (`vue-tsc`) demande environ 3 Go : ses scripts portent le tas de Node à 4 Go (`NODE_OPTIONS`), la limite par défaut (un quart de la mémoire) étant trop basse sur une machine de moins de 16 Go ; ESLint reçoit la même limite, dans `pnpm lint` et dans le hook. `pnpm lint` et `pnpm lint:fix` lancent ESLint sur 4 threads (`--concurrency=4`) : ses règles typées calculent les types de tout le dépôt, environ 4 minutes sur un seul thread contre 1 min 30 sur 4, au prix d'environ 13 Go de mémoire au plus fort (chaque thread a sa propre limite de tas de 4 Go). Les vidages mémoire sont désactivés dans les conteneurs de développement (`ulimits` de `compose.dev.yml`) : sans cela, un processus Node à court de mémoire écrirait un fichier `core.<pid>` de plusieurs Go dans le dépôt monté. `make check-fast` lint tout le dépôt, pour un changement qui pourrait casser un fichier non modifié. La suite complète (`pnpm check`) tourne dans la CI sur chaque pull request.
- **Vulnérabilités** : `make scan` lance Trivy sur `pnpm-lock.yaml` et sur l'image de production. Il échoue sur une vulnérabilité HIGH ou CRITICAL corrigeable dans une dépendance de production ou dans l'image (`trivy.yaml`) ; les exceptions acceptées vont dans `.trivyignore.yaml`, chacune avec une justification et une date d'expiration.

## Publier une version

```sh
make release VERSION=1.2.0
```

La cible vérifie que vous êtes sur `main` avec un arbre propre, lance `make e2e` (la CI ne lance pas les tests de bout en bout : c'est leur passage complet avant une version), reporte la section « Non publié » du `CHANGELOG.md` sous la nouvelle version, régénère les liens de comparaison du bas du `CHANGELOG.md` (`tools/changelog-links.sh` : `[Unreleased]` par rapport à la nouvelle version, chaque version par rapport à la précédente), puis crée le commit (qui inclut aussi les captures de référence Playwright que `make e2e` vient de régénérer dans `e2e/playwright/screenshots`) et le tag `v1.2.0`. Elle ne lance pas `make check`, que la CI a déjà passé sur la pull request fusionnée dans `main`, et ne construit pas l'image de la version, que la CI construit elle-même (`make prod` construit `hubarr:local` pour essayer la version en local).

Le push du tag (`git push origin main --follow-tags`) lance la chaîne de publication de la CI du projet, qui publie tout : l'image Docker Hub (`1.2.0`, et `latest` sauf pour une préversion comme `1.2.0-rc.1`, pour amd64 et arm64, après un test de fumée de l'image arm64 sous émulation), le dépôt public GitHub, la release GitHub et la description Docker Hub. Elle vérifie d'abord que le tag est sur `main`, que `package.json` et `CHANGELOG.md` portent la version, que le commit de version ne change que ce que change `make release`, et que le job `check` est passé sur le commit de `main` dont il part. Chaque étape peut être relancée sans risque : une version déjà sur GitHub est laissée telle quelle et la page de release est mise à jour. Un tag contenant `dryrun` (par exemple `v0.0.0-dryrun.1`), lui aussi sur un commit de `main`, déroule la même chaîne sans rien publier : il construit l'image des deux architectures, teste celle d'arm64, vérifie la connexion à Docker Hub et l'accès en écriture à GitHub, et affiche les notes de version.

Les mêmes étapes se lancent aussi à la main :

- `make publish VERSION=1.2.0` : Docker Hub, amd64 et arm64 dans une même image multi-architecture (`DRY_RUN=1` construit sans pousser). Sur une machine amd64, arm64 demande l'émulation QEMU, enregistrée une fois par machine : `docker run --privileged --rm tonistiigi/binfmt --install arm64` ;
- `make publish-github VERSION=1.2.0` : dépôt public GitHub, un commit par version (en SSH avec le remote `github`, ou en HTTPS avec `GITHUB_PUSH_TOKEN` ; `DRY_RUN=1` vérifie l'accès sans pousser) ;
- `GITHUB_TOKEN=… make github-release VERSION=1.2.0` : page de release GitHub à partir du changelog (`DRY_RUN=1` pour un aperçu) ;
- `DOCKERHUB_TOKEN=… make dockerhub-description` (jeton de portée « Read, Write, Delete ») : description Docker Hub depuis `docker/DOCKERHUB.md`.
