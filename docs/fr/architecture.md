# Architecture technique

Cette page décrit **comment Hubarr est construit** : composants, flux, données, sécurité et exploitation. Elle s'adresse aux personnes qui hébergent Hubarr et veulent comprendre ce qui tourne, et à celles qui veulent y contribuer (voir aussi [Développer Hubarr](./developpement.md)).

## Vue d'ensemble

```
            Navigateur (SPA Vue 3, PWA)
                       │  HTTPS (via votre reverse proxy)
                       ▼
   ┌───────────────── Conteneur hubarr ─────────────────┐
   │  Node.js 26 · Fastify 5                            │
   │  ├─ /            front buildé (Vite) + index.html   │
   │  ├─ /docs        documentation (VitePress)          │
   │  ├─ /api/*       API JSON, flux SSE /api/events     │
   │  ├─ cache SWR, file de rafraîchissement, pollers    │
   │  └─ SQLite (better-sqlite3) ── /data/hubarr.db      │
   └──────────┬─────────────────────────────────────────┘
              │ HTTP(S) côté serveur uniquement
              ▼
   Radarr · Sonarr · Lidarr · Chaptarr · Prowlarr · Bazarr · Seerr · qBittorrent · Transmission
   Deluge · SABnzbd · NZBGet · Gluetun · Tautulli · Tracearr · Emby · Jellyfin · Plex · TMDB
```

Un **seul processus Node** sert le front, la documentation et l'API. Il n'y a ni base externe, ni Redis, ni worker séparé : le cache, la file de rafraîchissement et le temps réel vivent dans le processus. Le navigateur ne contacte jamais un service directement ; seules les images de TMDB sont chargées depuis `image.tmdb.org`, les autres images (Plex, Emby, Tracearr) passent par un proxy de Hubarr.

## Pile logicielle

| Couche          | Choix                                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Serveur         | Node.js 26, **Fastify 5**, **zod 4** (validation et sérialisation), **Drizzle ORM** + **better-sqlite3**, **argon2id** (mots de passe), undici (HTTP sortant) |
| Front           | **Vue 3.5** + Vite, **Vuetify 4** (Material), Vue Router, Pinia, **TanStack Query**, vue-i18n avec messages ICU (`intl-messageformat`)                        |
| Documentation   | VitePress, multilingue, embarquée dans l'image                                                                                                                |
| Langage         | TypeScript strict partout (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)                                                                |
| Conditionnement | Image Docker unique (`node:26-alpine`, `tini`, serveur sous `PUID:PGID`, jamais root)                                                                         |

## Organisation du dépôt

Monorepo **pnpm** :

```
apps/server         API Fastify, CLI, service du front et de la doc
  src/app.ts          assemblage : plugins, modules, routes
  src/plugins/        sessions, CSRF, garde d'installation, contrôle d'accès, en-têtes
  src/modules/<x>/    un module par domaine (movies, series, torrents, seerr…)
  src/integrations/   un client par service, sur un socle HTTP commun
  src/cache/          cache SWR, file de rafraîchissement, refreshers
  src/live/           lectures partagées et pollers du temps réel
  src/db/             schéma Drizzle, migrations SQL, ouverture et sauvegarde
  src/cli/            commande `hubarr` (réinitialisation du mot de passe…)
apps/web            SPA Vue
  src/app/            démarrage, routeur, client API, stores, thème, i18n
  src/components/     composants partagés et design system
  src/features/<x>/   un dossier par écran ou domaine
packages/shared     source unique des contrats : schémas zod, types, i18n, thème
docs                documentation VitePress (EN à la racine, autres langues sous /<code>/)
e2e                 faux services (mocks) et tests Playwright
docker              Dockerfile multi-étapes et scripts de build
tools               conversion des traductions, types OpenAPI, licences, règles ESLint
```

**`packages/shared` est la source unique des contrats** : chaque endpoint déclare ses schémas zod (paramètres, corps, réponse) dans `packages/shared/src/schemas`. Le serveur s'en sert pour valider les entrées et sérialiser les sorties (une clé hors schéma ne sort jamais), le front pour typer ses appels et valider les réponses. Un changement de contrat casse donc la compilation des deux côtés.

## Serveur

### Cycle d'une requête

1. **`rewriteUrl`** retire le préfixe de chemin éventuel (`HUBARR_BASE_PATH`).
2. **Sessions** : le cookie `hubarr_session` est résolu en session et en utilisateur.
3. **CSRF** : toute mutation exige l'en-tête `x-csrf-token` de la session ; les requêtes `Sec-Fetch-Site` cross-site ou d'une `Origin` étrangère sont refusées.
4. **Garde d'installation** : tant que l'assistant n'est pas terminé, l'API répond `409 SETUP_REQUIRED`.
5. **Contrôle d'accès** : chaque route déclare sa politique, sans quoi le serveur refuse de démarrer : `config.access` vaut `public` (sans session), `user` (tout compte connecté : routes personnelles, et pages qui agrègent plusieurs services et filtrent selon `request.access`), `admin` (posée sur tout un module par `guardAdminModule()`) ou `service` (posée par `guardServiceModule()` ; une route qui ne déclare aucun service reste réservée aux administrateurs), ou bien la route déclare `config.service`. Les droits sont vérifiés en `onRequest`, avant la validation et avant l'état de la configuration du service : un compte sans droit reçoit 403 sans rien apprendre du format attendu, de la configuration du service ni de l'existence d'un slug. `test/plugins/route-policies.test.ts` appelle toutes les routes : 401 sans session, 403 pour un compte sans droit, et la liste des routes `user` est figée.
6. **Garde de service** : une route d'un service non configuré ou désactivé répond par une erreur explicite. Elle vérifie ensuite le droit du compte sur le service (et sur l'instance Radarr/Sonarr) : lecture pour `GET`, écriture sinon, sauf `config.permission` déclaré par la route (`read` pour une recherche envoyée en `POST`, `admin` pour les réglages d'un service). Les pages qui agrègent plusieurs services (tableau de bord, calendrier, recherche, découverte, sujets temps réel, bootstrap) ne lisent que ce que le compte peut lire (`request.access`).
7. **Route** : validation zod, appel au service, réponse sérialisée par son schéma.
8. **Journal d'activité** : une fois la réponse envoyée, chaque mutation (`POST`, `PUT`, `PATCH`, `DELETE`) d'un compte connecté, et chaque tentative de connexion, est consignée dans `audit_log` (`plugins/audit.ts`). Une route nomme son action par `config.audit` (`{ action, fields?, target? }` : `fields` est la liste blanche des champs du corps gardés, jamais le corps brut) ou `config.audit: false` ; `auditModule()` donne une action par défaut aux routes d'un module, et un gestionnaire peut préciser la cible par `auditTarget()`. Sans déclaration, l'entrée est `other` avec la route déclarée. Les actions automatiques passent par `app.audit.recordSystem()`.

Les erreurs ont toujours la forme `{ code, message?, service?, details? }` ; le front traduit le `code`.

### Modules et conventions d'API

Chaque domaine est un plugin Fastify dans `src/modules/<domaine>`. Le chemin d'API est `/api` suivi du chemin de la page correspondante (par exemple `/api/medias/films/films/7` pour la fiche affichée sur `/medias/films/films/7`). Les adresses des pages restent ainsi lisibles et stables.

### Intégrations

Chaque service a son client dans `src/integrations/<service>`, construit sur un socle commun (`integrations/http`) :

- **délais** de connexion et de réponse par appel ;
- **disjoncteur par service et par instance** : un échec de connexion marque le service injoignable pendant 10 s, les appels suivants échouent aussitôt au lieu d'attendre le délai ;
- **stratégies d'authentification** : clé d'API (en-tête ou paramètre), authentification Basic, jeton Bearer, et les sessions propres à certains clients (cookie de qBittorrent et Deluge, jeton de Transmission) ;
- **garde anti-SSRF** : schémas autres que `http(s)` et adresses de lien local refusés, y compris après résolution DNS, revérifiée à chaque connexion (rebinding DNS) ;
- **erreurs typées** (`UpstreamError`) converties en codes d'API (`SERVICE_UNREACHABLE`, `UPSTREAM_ERROR`…).

Les clients de Radarr, Sonarr, Lidarr et Prowlarr sont typés à partir de leurs spécifications OpenAPI (`make openapi`) ; les autres réponses sont validées par zod. Les clients de Radarr, Sonarr et Lidarr partagent `ArrClient` (`integrations/arr`), dont les ressources communes (commandes, étiquettes, profils de qualité, dossiers racine, système, file d'attente) sont écrites une fois pour l'API v3 et réécrites en `/api/v1/…` pour Lidarr et Chaptarr (livres et livres audio, API native v1 seulement). L'administration de Radarr, de Sonarr, de Lidarr et de Chaptarr partage un seul module paramétré par le type d'instance (Lidarr et Chaptarr : qualité, profils de métadonnées et dossiers racine seulement ; leur client HTTP réécrit les chemins communs `/api/v3/…` en `/api/v1/…` ; Chaptarr, serveur unique, sous `/api/livres` sans `:slug`, avec des profils par format et ses propres profils de métadonnées), et les trois clients torrent partagent une seule vue grâce à des adaptateurs qui déclarent leurs capacités.

TrueNAS fait exception au HTTP : `integrations/truenas` dialogue avec son API WebSocket par deux transports derrière une même interface — JSON-RPC 2.0 sur `/api/current` (25.04+) et le protocole historique sur `/websocket` (24.10) —, essayés dans cet ordre. `modules/truenas` garde une connexion ouverte (rouverte avec un délai croissant), s'abonne à `reporting.realtime` et fournit lui-même la sonde de santé et le test de connexion.

### Cache et rafraîchissement

- **Cache « stale-while-revalidate »** : les données coûteuses (bibliothèques, index de Bazarr, vocabulaire de recherche, langues des fichiers d'épisode de chaque instance Sonarr pour le filtre **Langue manquante**) sont servies depuis le cache ; une donnée périmée est servie aussitôt et rafraîchie en arrière-plan.
- **File de rafraîchissement** en processus (2 tâches en parallèle, déduplication par clé) : un rafraîchissement ne tourne jamais pendant la requête qui le demande.
- **Invalidation** : une mutation (ajout, suppression, action sur un torrent…) invalide les entrées concernées pour que la lecture suivante montre son effet.
- **Historiques de lecture gardés en base** (`modules/activity/history-store.ts`) : les historiques de Plex, Tautulli et Tracearr (365 jours) sont recopiés dans `activity_history`, une ligne par lecture identifiée par son identifiant dans la source, avec l'état de chaque copie dans `activity_history_sync`. La première lecture recopie toute la période ; ensuite, une lecture de la page Activité, des résumés de visionnage ou de la liste des utilisateurs ne demande à la source que les lectures depuis la plus récente recopiée, moins 24 heures (lectures terminées ou regroupées après coup), au plus une fois par minute. La durée des titres Plex est lue une fois, à la recopie d'une lecture, et gardée avec elle. En tâche de fond, chaque source activée est relue en entier une fois par jour, ce qui retire aussi les lectures supprimées dans la source. Les lectures de plus de 365 jours sont purgées ; une autre adresse de serveur ou un nouveau format de ligne vide la copie, qui est relue. Une source qui ne répond pas garde sa copie.

### Temps réel

`GET /api/events?topics=…` ouvre un flux **Server-Sent Events** multiplexé par onglet. Chaque sujet (`downloads.qbittorrent`, `queue.radarr.films`…) a un **poller partagé** qui ne tourne que tant qu'un abonné existe et diffuse chaque relecture à tous. Cinq onglets ouverts sur la même page ne déclenchent donc qu'un appel au service par intervalle. Un échec double l'intervalle (jusqu'à 2 minutes). Sans SSE, le front se replie sur un polling classique.

La **cadence de rafraîchissement** du compte (`eco`, `normal`, `fast`, une préférence de l'utilisateur) part avec le flux (`&rate=`) : chaque sujet appartient à une famille (téléchargements, système, lectures, monitoring), et `refreshInterval()` de `@hubarr/shared` transforme son intervalle normal en celui de l'abonné. Un poller suit l'intervalle le plus court de ses abonnés, jamais sous une seconde, et un nouvel abonné plus pressé avance la relecture suivante. Le navigateur applique la même règle à son propre polling, rouvre le flux quand la cadence change et le ferme quand l'onglet est caché depuis 15 secondes. Les lectures partagées des données les plus sollicitées (torrents, file Usenet, files Radarr/Sonarr, aperçu TrueNAS) restent fraîches une seconde : plusieurs onglets ou comptes en Rapide ne font toujours qu'un appel par seconde au plus à un service.

Le **monitoring des services** (`modules/monitoring`) fait exception : son sondeur tourne en arrière-plan, abonnés ou non. Il réutilise l'état de santé partagé (`ServiceHealthMonitor`, cache de 10 secondes, aussi derrière l'entrée **Services** du menu), enregistre chaque sonde dans `service_sample`, cumule par heure les sondes de plus de 48 heures, lit versions et mises à jour (API du service, sinon releases GitHub, cache de 6 heures) et émet les notifications `service_down`, `service_up` et `update_available`. Une fois par heure, il relève aussi l'occupation des volumes (`modules/storage` : disques des dossiers racines Radarr/Sonarr, pools TrueNAS) dans `storage_sample`, d'où `GET /api/monitoring/storage` calcule une tendance linéaire sur 30 jours et la date estimée de saturation, et envoie `storage_full` sous le seuil d'alerte. Sa vérification des mises à jour lance aussi celle de Hubarr lui-même (`modules/app-update` : dernière release du dépôt public avec ses notes, notification `hubarr_update`, `GET /api/a-propos/update` pour les admins).

Le **résumé de la semaine** (`modules/weekly-digest`) a son propre minuteur, réglé sur le jour et l'heure gardés avec les réglages des notifications (fuseau du serveur) : à l'échéance, si un canal ou un appareil abonné a coché `weekly_digest`, il lit l'historique des imports des sept derniers jours (`/history/since` de chaque instance Radarr, Sonarr et Lidarr et de Chaptarr) et un seul résumé du visionnage (Tracearr, à défaut Tautulli, à défaut Plex), puis émet `weekly_digest` avec pour clé le jour de l'échéance (le bus des notifications écarte les répétitions, même après un redémarrage). `GET /api/resume-semaine` calcule le même résumé dans le périmètre du compte, partagé cinq minutes entre les comptes aux mêmes droits.

### Base de données

SQLite en mode WAL dans `HUBARR_DATA_DIR` (`/data/hubarr.db`). Tables principales :

| Table                   | Contenu                                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `user`                  | Comptes : e-mail, empreinte argon2id, rôle, nom, avatar, préférences d'affichage                                                                                                                                               |
| `user_permission`       | Accès d'un compte non administrateur : service, instance Radarr/Sonarr, niveau (`read`, `write`)                                                                                                                               |
| `session`               | Sessions : empreinte SHA-256 du jeton, données, échéance glissante                                                                                                                                                             |
| `oidc_request`          | Comptes de l'authentification unique en attente de la validation d'un admin : émetteur, identifiant, nom, e-mail, dernière tentative                                                                                           |
| `setting`               | Réglages clé-valeur en JSON validé (préférences, tableau de bord, état de l'installation)                                                                                                                                      |
| `service_instance`      | Une ligne par service ou instance : type, slug, nom, URL, identifiants, options, défaut, activation, ordre                                                                                                                     |
| `watchlist_item`        | Watchlist TMDB et ses notes                                                                                                                                                                                                    |
| `anime_mapping`         | Correspondances AniList → TVDB mémorisées depuis l'onglet Saison d'animés (globales, toutes instances Sonarr), avec titres et saison                                                                                           |
| `notification_channel`  | Canaux de notification (ntfy, Discord, Pushover, webhook) : nom, réglages et leurs secrets, événements et priorités                                                                                                            |
| `notification_log`      | Notifications envoyées ces 30 derniers jours, par canal (statut, motif d'un échec)                                                                                                                                             |
| `push_subscription`     | Abonnements web push des navigateurs : compte, adresse de push, clés du navigateur, événements cochés, dernière réception                                                                                                      |
| `service_sample`        | Sondes du monitoring des 48 dernières heures (cible, date, réussite, latence)                                                                                                                                                  |
| `truenas_metric`        | Mesures de TrueNAS (processeur, mémoire, température), une par passage du monitoring, gardées 7 jours                                                                                                                          |
| `host_metric`           | Mesures de la machine qui fait tourner Hubarr (processeur, charge, mémoire, température, réseau, conteneur de Hubarr), une par passage du monitoring, gardées 48 heures                                                        |
| `host_metric_hourly`    | Moyennes horaires de `host_metric`, gardées 30 jours                                                                                                                                                                           |
| `glances_metric`        | Mesures de la machine lue par Glances (processeur, charge, mémoire, température, réseau, ensemble des conteneurs), une par passage du monitoring, gardées 48 heures                                                            |
| `glances_metric_hourly` | Moyennes horaires de `glances_metric`, gardées 30 jours                                                                                                                                                                        |
| `gpu_metric`            | Mesures de chaque carte graphique lue par gpu-dashboard (utilisation, vidéo, mémoire, température, consommation), une par passage du monitoring, gardées 48 heures                                                             |
| `gpu_metric_hourly`     | Moyennes horaires de `gpu_metric`, gardées 30 jours                                                                                                                                                                            |
| `audible_follow`        | Séries et livres Audible suivis par chaque compte : type, ASIN, marché, titre, dernière vérification et son erreur, surveillance, surveillance des nouveaux tomes                                                              |
| `audible_book`          | Tomes connus de chaque suivi : ASIN, numéro, date de sortie, couverture, sortie déjà notifiée, surveillance                                                                                                                    |
| `audiobook_download`    | Chaîne Livres audio : version d'un livre Audible envoyée à un client, identifiant du téléchargement chez lui (hash du torrent, tâche SABnzbd ou NZBGet), état et motif d'échec, import dans BookOrbit (livre, fichiers, motif) |
| `audiobook_search`      | Chaîne Livres audio, recherche automatique : livre (ASIN, marché) cherché sans rien envoyer, nombre d'essais, dernier motif, prochain essai (aucun après 30 jours)                                                             |
| `stalled_download`      | Téléchargements vus bloqués : premier constat, notifié, ignoré, action automatique faite                                                                                                                                       |
| `storage_sample`        | Occupation des volumes (volume, nom, origine, octets utilisés et total), une mesure par heure, gardée 90 jours                                                                                                                 |
| `service_sample_hourly` | Sondes du monitoring de plus de 48 heures, cumulées par heure, gardées 90 jours                                                                                                                                                |
| `audit_log`             | Journal d'activité : compte, action, cible, service, résultat, adresse IP, détails de la liste blanche (90 jours)                                                                                                              |

Les migrations SQL (Drizzle) s'appliquent **au démarrage**, après une copie `hubarr.db.bak`. Le serveur refuse de démarrer sur une base plus récente que lui (retour arrière) ou sur une base étrangère.

## Front

- **Démarrage** : `GET /api/bootstrap` fournit l'utilisateur, le jeton CSRF, la langue et l'état de l'installation. Le thème est fixe (`packages/shared/src/theme/palette.ts`, une variante sombre et une claire) : `public/theme-init.js` pose la variante enregistrée par le navigateur et `GET /api/theme.css` le fond correspondant avant le premier rendu (aucun flash de couleur).
- **Données** : TanStack Query pour toutes les lectures (cache, relectures, invalidation après mutation) ; le client API ajoute le jeton CSRF, rejoue une fois une requête refusée pour jeton expiré et convertit les erreurs.
- **Navigation** : les adresses des pages sont celles affichées dans la barre du navigateur ; des gardes de routeur gèrent l'installation, la connexion, le rôle et les services indisponibles.
- **Interface** : Vuetify 4, mobile d'abord. Menu latéral permanent sur ordinateur, sans barre du haut (entrées construites par `app/drawer.ts` : Accueil, Découvrir, Calendrier, Demandes, puis groupes Bibliothèque et Pipeline ; chaque page porte son titre avec `PageHeader`) ; sur mobile, un dock flottant hors du layout Vuetify (`app/mobile-nav.ts` : Accueil, Films et Séries sur la dernière instance consultée, Calendrier, Plus ; le contenu garde `--hb-dock-space` libre en bas, et une vue peut masquer le dock avec `useHideDock`), une page **Plus** en cartes de navigation (`app/more.ts`, `components/NavCardList.vue`, compteurs partagés avec le menu latéral dans `app/nav-badges.ts`) et un bouton d'action flottant rond au-dessus du dock ; une route déclare les onglets de ses pages (`meta.tabs`, filtrés par une condition `visible` facultative, `app/route-tabs.ts`), affichés sous le titre sur mobile ; les repères de couleur des instances prennent la couleur du service, puis `INSTANCE_COLORS` ; thème unique (sombre par défaut, variante claire choisie par navigateur) avec une seule couleur d'accent ; les couleurs de service (`SERVICE_COLORS`) ne sont que des repères devant un nom. Polices Sora (titres), DM Sans (texte et chiffres tabulaires) et JetBrains Mono (code seulement : journaux, chemins) embarquées (`@fontsource`) ; les rôles du thème, l'échelle typographique et les variables d'espacement sont dans `packages/shared/src/theme/palette.ts` et `app/theme/theme.css` (classes `.num` pour les chiffres, `.code` pour le code, `.micro-label`) ; les mesures des composants sont dans `theme.css` (`--hb-radius-*`, `--hb-*-height` : boutons en pilule de 44 px sur ordinateur et 48 px sur mobile, champs de formulaire de 48/52 px au rayon 14, champs de recherche en pilule de 48 px, puces de filtre de 40 px, badges de 24 px, interrupteurs de 46 × 28, cases à cocher de 22 px dessinées par `components/checkbox-icons.ts`, onglets de 48 px soulignés de 3 px, fenêtres au rayon 28 sur un voile à 60 %), appliquées une fois pour toute l'application par les défauts de Vuetify (`app/plugins/vuetify.ts`) et la couche `vuetify-overrides` de `components/ds/design-system.css` (boutons, champs, interrupteur, case, barres de progression sur le rail `track`, onglets, tableaux, fenêtres, contour de focus commun). Une fenêtre ouverte par `v-model`, sans activateur Vuetify, rend le focus clavier à l'élément qui l'a ouverte à sa fermeture (`useReturnFocus`, `app/return-focus.ts`, intégré à `ResponsiveDialog`). Les composants de base sont dans `components/ds` (`PageHeader`, `StatTile`, `SegmentedControl` pour les groupes de boutons à choix unique avec `aria-pressed` et une taille `large`, `FilterChips` pour les filtres à choix unique, `ToggleChips` pour les puces à choix multiple, `StatusChip` pour les badges d'état à point et libellé, dont le badge clair `overlay` des affiches, `PosterCard`, `ServiceDot` pour les repères de couleur, `StatusDot` pour un point de couleur suivi de son libellé, `progressColor()` pour le remplissage des barres) : les écrans s'en servent plutôt que de variantes locales. Les icônes sont des **Material Symbols** (style Rounded, Apache-2.0) : seuls les tracés utilisés sont conservés dans `apps/web/src/components/symbols.ts`, dessinés par un jeu d'icônes Vuetify (`app/plugins/material-symbols.ts`) qui couvre aussi les icônes internes de Vuetify. Pour ajouter une icône, recopier dans ce fichier le tracé de `rounded/<nom>.svg` (ou `<nom>-fill.svg`) de `@material-symbols/svg-400`.
- **Traductions** : un catalogue JSON par langue (EN, FR, ES, DE, IT, PT-PT) au format ICU dans `packages/shared/src/i18n`, chargés par langue. Une règle ESLint interdit tout texte en dur dans les composants.
- **Cache persistant** : une liste blanche de requêtes TanStack Query (tableau de bord, découverte, calendrier, bibliothèques et fiches Radarr/Sonarr) est enregistrée dans IndexedDB (`app/query-persist.ts`, `@tanstack/query-persist-client-core`) et restaurée avant le montage, puis revalidée ; un fin liseré en haut signale le rafraîchissement. La clé de cache combine `HUBARR_VERSION` et l'identifiant de l'utilisateur, avec une durée maximale de 24 h ; le cache est vidé (mémoire et stockage) dès que la session se ferme ou change d'utilisateur. Journaux, paramètres, profil et flux temps réel ne sont jamais persistés ; les images elles-mêmes ne sont pas stockées (seulement leurs URL : publiques de TMDB, ou du proxy d'images de Hubarr), et aucune adresse des services de l'utilisateur n'est gardée.
- **PWA** : manifeste, icônes et service worker (`public/sw.js`) qui ne met en cache que la coquille de l'application, jamais les données. Il affiche aussi les notifications web push (chiffrées selon le RFC 8291 et signées VAPID par le serveur, avec `node:crypto` seul). En développement (`make dev`), le worker est enregistré en version `dev` : il ne met rien en cache et ne sert qu'aux notifications.

## Sécurité

- **Mots de passe** hachés en argon2id ; **sessions** par jeton aléatoire de 256 bits dont seule l'empreinte est stockée ; cookie `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS, limité au préfixe de chemin. Les droits sont relus à chaque requête, et les flux de mises à jour en direct se ferment à la déconnexion ou quand les droits du compte changent.
- **CSRF** : jeton de synchronisation sur toutes les mutations, connexion comprise, plus contrôle de `Sec-Fetch-Site` et `Origin`.
- **Limitation** de la connexion : 5 tentatives en 15 minutes par compte et IP, 25 par IP, et 50 par compte quelle que soit l'IP (un client reconnu comme proxy peut changer son `X-Forwarded-For` à volonté). Une IP depuis laquelle le compte s'est connecté dans les 30 derniers jours échappe à cette dernière limite : des essais venus d'ailleurs ne peuvent pas bloquer le compte. La vérification du mot de passe actuel depuis le profil a la même limite de 5 essais.
- **Connexion par un serveur média** (Plex, Emby, Jellyfin) : seuls les comptes reliés à un utilisateur du serveur se connectent ; le jeton délivré par le serveur n'est jamais conservé (la session Emby ou Jellyfin est fermée aussitôt), le mot de passe ne part qu'au serveur média, et tout refus d'un nom d'utilisateur et d'un mot de passe reçoit la même réponse `INVALID_CREDENTIALS` après le même appel au serveur, avec la même limitation que la connexion par mot de passe.
- **En-têtes** : CSP stricte (`script-src 'self'`, aucun script inline dans l'application), `frame-ancestors` configurable (`HUBARR_FRAME_ANCESTORS`), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy`.
- **Secrets des services** stockés côté serveur et jamais renvoyés au navigateur ; un import qui change l'origine (schéma, hôte, port) d'un service efface ses secrets enregistrés, et le secret masqué d'un indexeur, d'une application ou d'un client n'est gardé que si sa destination ne change pas.
- **Liaison des comptes** : la connexion unique, la connexion par un serveur média et la liaison Tracearr ne reprennent jamais un compte protégé (administrateur, ou compte à mot de passe) ; ces liaisons se font depuis le profil d'un compte connecté, ou par un administrateur ; un compte Tracearr n'est lié que par un administrateur.
- **Tailles** : les corps JSON des requêtes sont limités à 1 Mio (hors envoi de fichiers), et les réponses des services sont lues jusqu'à une limite fixe.
- **Requêtes sortantes et erreurs** : les abonnements web push ne joignent que des adresses de l'Internet public ; les messages d'erreur envoyés au navigateur ne contiennent ni URL ni adresse interne (le détail va au journal du serveur).
- **Fichiers de données** : les fichiers de `/data` ne sont pas lisibles par les autres utilisateurs de l'hôte (la base et ses sauvegardes sont réservées au compte qui fait tourner Hubarr).
- **Proxy d'images** borné aux chemins attendus de chaque service.
- **Reverse proxy** : `X-Forwarded-*` et `X-Forwarded-Prefix` ne sont pris en compte que depuis les adresses de `HUBARR_TRUST_PROXY`.

## Image Docker et exploitation

Le `docker/Dockerfile` multi-étapes produit l'image finale :

1. **build** : installation des dépendances verrouillées, build du front (Vite), du serveur (tsup) et de la documentation (VitePress) ;
2. **prune** : `pnpm deploy --prod` ne garde que les dépendances d'exécution ; les binaires natifs (SQLite, argon2) sont chargés pendant le build, qui échoue s'ils sont absents ;
3. **runtime** : `node:26-alpine`, `tini`, volume `/data`, port 7070, `HEALTHCHECK` sur `/api/health`. Le point d'entrée attribue `/data` à `PUID:PGID` (1000 par défaut) puis lance Hubarr sous cette identité avec `su-exec` : le serveur ne tourne jamais en root, et le code de l'application appartient à root, en lecture seule pour le serveur.

L'image est publiée sur GitHub Container Registry (`ghcr.io/kilianmahe/hubarr`) sous forme de manifeste multi-architecture, **amd64** et **arm64** ; `make build` la construit depuis les sources pour l'architecture de la machine. Le JavaScript est construit une seule fois sur la plateforme de la machine de build ; better-sqlite3 et argon2 embarquent leurs binaires musl précompilés pour les deux architectures, et l'image ne garde que ceux de la cible : arm64 ne compile rien sous émulation. Toute la configuration passe par des variables d'environnement (voir [Installation](./installation.md#variables-d-environnement)). Les journaux sortent sur la sortie standard (niveau `HUBARR_LOG_LEVEL`), secrets masqués ; les 1 000 dernières entrées sont aussi gardées en mémoire pour la page **Journaux** (`GET /api/admin/logs`, niveau `HUBARR_LOG_BUFFER_LEVEL`).

**Sauvegarde** : tout l'état de Hubarr tient dans le dossier monté sur `/data` (base, sauvegarde automatique, avatars). L'export JSON des paramètres permet aussi de transporter la configuration des services.

## Qualité

- **Vitest** pour le serveur (services, clients HTTP contre des agents simulés, cache, routes via `fastify.inject`) et le front (composants, composables).
- **Playwright** contre l'image de production réelle et un serveur de **faux services** (`e2e/mocks`), en desktop et en mobile, avec contrôles d'accessibilité.
- **ESLint** (règles typées, en-tête de licence SPDX, aucun texte en dur), **Prettier**, `vue-tsc`, et vérification des licences des dépendances.
- Ces contrôles tournent dans Docker via `make check` et `make e2e`, et un hook git lance le lint et les types avant chaque commit.
