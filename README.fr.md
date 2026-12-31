<p align="center">
  <img src="docs/public/icons/hubarr.svg" width="96" height="96" alt="" />
</p>

<h1 align="center">Hubarr</h1>

<p align="center">
  <strong>Votre stack média, au même endroit.</strong><br />
  Radarr, Sonarr, Prowlarr, Bazarr, Seerr, clients de téléchargement, Tautulli, Emby… pilotés depuis une seule interface, sur mobile comme sur ordinateur.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0--or--later-blue" alt="Licence AGPL-3.0-or-later" /></a>
  <a href="https://github.com/KilianMahe/hubarr/pkgs/container/hubarr"><img src="https://img.shields.io/github/v/release/KilianMahe/hubarr?label=ghcr.io&sort=semver" alt="Image sur ghcr.io" /></a>
  <a href="https://github.com/KilianMahe/hubarr/commits/main"><img src="https://img.shields.io/github/last-commit/KilianMahe/hubarr?label=dernier%20commit" alt="Dernier commit" /></a>
  <img src="https://img.shields.io/badge/langues-FR%20%7C%20EN%20%7C%20ES%20%7C%20DE%20%7C%20IT%20%7C%20PT-6366f1" alt="Français, anglais, espagnol, allemand, italien et portugais" />
</p>

<p align="center"><a href="README.md">English version</a></p>

![Tableau de bord de Hubarr](docs/public/screenshots/desktop-dashboard.png)

> Les captures montrent l'interface en anglais ; Hubarr est entièrement disponible en français.

## Pourquoi Hubarr ?

Une stack média compte vite une dizaine de services, chacun avec son interface, son mot de passe et sa logique, et la plupart se prêtent mal à un téléphone. Hubarr ne remplace aucun d'eux : il les **pilote par leurs API** et les réunit derrière **une seule interface et une seule connexion**.

- **Tout au même endroit** : 22 services, la même navigation partout, une recherche globale (`Ctrl+K`) sur vos bibliothèques et TMDB.
- **Pensé pour le mobile** : dock flottant, appui long pour sélectionner, tirer pour actualiser, installable comme une application (PWA).
- **Vue d'ensemble** : tableau de bord personnalisable, calendrier de toutes vos instances (avec flux iCal), santé des services en continu.
- **Administration complète** : profils de qualité, formats personnalisés, indexeurs, clients, notifications, tâches et journaux de Radarr, Sonarr, Prowlarr, Lidarr et Chaptarr, sans changer d'onglet.
- **Temps réel** : téléchargements, files d'attente et lectures en cours mis à jour en direct, sans surcharger vos services.
- **Sûr à exposer** : le navigateur ne parle qu'à Hubarr ; adresses et clés des services restent côté serveur.
- **Léger** : une image Docker, une base SQLite, aucune dépendance externe.

## Services pris en charge

| Famille | Services |
| --- | --- |
| Bibliothèques | **Radarr**, **Sonarr**, **Lidarr** (plusieurs instances chacun), **Chaptarr** (livres et livres audio), **Audible** (tomes annoncés et sortis des séries suivies), **BookOrbit** (bibliothèque, lectures en cours, séries et auteurs), **Audiobookshelf** (livres audio, écoutes en cours, séries et auteurs) |
| Indexeurs et sous-titres | **Prowlarr**, **Bazarr** |
| Téléchargement | **qBittorrent**, **Transmission**, **Deluge**, **SABnzbd**, **NZBGet**, **Gluetun** (VPN) |
| Demandes | **Seerr** (Jellyseerr, Overseerr) |
| Activité | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex** |
| Découverte | **TMDB** (tendances, fiches, collections, watchlist) |
| Infrastructure | **TrueNAS** (processeur, mémoire, réseau, pools ZFS), **Glances** (ressources et conteneurs d’une machine), [**gpu-dashboard**](https://github.com/KilianMahe/gpu-dashboard) (cartes graphiques d’un serveur) |

## Fonctionnalités

- **Bibliothèques** : plusieurs instances Radarr et Sonarr, grille, liste ou tableau avec filtres et actions groupées, fiches avec fichiers, historique et recherche interactive de releases, ajout rapide depuis n'importe quel écran ; une page **Musique** pour Lidarr (artistes, albums, pistes, sorties, albums dans le calendrier) ; une page **Livres** pour Chaptarr (livres et livres audio, auteurs, sorties) ; administration complète de Radarr, Sonarr et Prowlarr, sous-titres Bazarr. → [Administration Radarr/Sonarr](docs/fr/administration-arr.md), [Lidarr](docs/fr/lidarr.md), [Chaptarr](docs/fr/chaptarr.md)
- **Découverte et recherche** : tendances TMDB, collections et personnes avec l'état de chaque titre dans vos bibliothèques, watchlist partagée, recommandations d'après ce que vous avez regardé, calendrier de toutes les instances avec flux iCal, résumé de la semaine de ce qui a été importé, recherche globale (`Ctrl+K`). → [Découverte](docs/fr/decouverte.md), [Calendrier](docs/fr/calendrier.md), [Résumé de la semaine](docs/fr/resume-de-la-semaine.md)
- **Demandes** : approuver ou refuser les demandes Seerr et gérer ses utilisateurs ; un niveau d'accès **Demande** permet à un compte de demander films et séries depuis la découverte. → [Seerr](docs/fr/seerr.md)
- **Téléchargements** : une seule liste pour tous les clients torrent et Usenet, fiches détaillées, actions groupées, limites de vitesse, état du VPN ; téléchargements bloqués détectés, et ceux que Radarr, Sonarr, Lidarr ou Chaptarr n'ont pas su importer importés automatiquement. → [Téléchargements bloqués](docs/fr/telechargements-bloques.md), [Import automatique](docs/fr/import-automatique.md)
- **Activité et statistiques** : lectures en cours de Plex, Emby, Jellyfin, Tautulli et Tracearr, synthèses de visionnage (spectateurs, titres et clients les plus actifs), reprise de lecture et épisodes suivants ; les choix d'audio et de sous-titres suivent chaque utilisateur Plex d'un épisode à l'autre. → [Plex](docs/fr/plex.md), [Langues automatiques](docs/fr/langues-automatiques.md)
- **Entretien des bibliothèques** : suggestions de nettoyage (titres que personne ne regarde, ou que tout le monde a vus, triés par la place libérée) et fichiers orphelins sur le disque. → [Nettoyage](docs/fr/nettoyage.md), [Fichiers orphelins](docs/fr/fichiers-orphelins.md)
- **Monitoring et notifications** : état, latence et disponibilité de chaque service, prévision du stockage, widgets TrueNAS, alertes de lecture, tâches planifiées (à intervalle ou chaque jour), alertes par ntfy, Discord, Pushover, webhook signé ou notifications du navigateur. → [Monitoring](docs/fr/monitoring.md), [Alertes de lecture](docs/fr/alertes-de-lecture.md), [Notifications](docs/fr/notifications.md)
- **Accueil** : chaque compte dispose ses propres widgets (sorties, files d'attente, demandes, activité, débit, raccourcis…) sur une grille de 12 colonnes (2 sur mobile), sous une liste **À traiter** de ce qui demande votre attention ; un mode édition déplace, redimensionne et ajoute les widgets, puis **Annuler** ou **Enregistrer**. → [Tableau de bord](docs/fr/tableau-de-bord.md)
- **Utilisateurs et accès** : administrateurs et utilisateurs, accès personnel, en lecture, en demande ou en écriture par service et par instance, connexion unique (OpenID Connect), connexion avec Plex, Emby ou Jellyfin et import de leurs utilisateurs, journal d'activité. → [Utilisateurs et accès](docs/fr/utilisateurs.md)
- **Mobile et PWA** : interface pensée pour le mobile, installable comme une application, dock flottant, appui long pour sélectionner, tirer pour actualiser ; thème sombre, clair ou automatique, français, anglais, espagnol, allemand, italien et portugais européen. → [Application mobile](docs/fr/application-mobile.md)

Et par rapport aux projets proches ? Voir le [comparatif avec Prismarr et StreamForge](docs/fr/comparatif.md).

## Aperçu

| | |
| --- | --- |
| ![Accueil, thème sombre](docs/public/screenshots/desktop-dashboard.png) | ![Accueil, thème clair](docs/public/screenshots/desktop-dashboard-light.png) |
| **Accueil** : des widgets disposés à votre goût, en thème sombre… | … ou clair, au choix de chaque navigateur |
| ![Bibliothèque de films](docs/public/screenshots/desktop-movies.png) | ![Fiche d'un film](docs/public/screenshots/desktop-movie.png) |
| **Bibliothèques** : grille, liste ou tableau, filtres, actions groupées | **Fiches** : fichiers, historique, recherche interactive de releases |
| ![Fiche d'une série](docs/public/screenshots/desktop-series.png) | ![Téléchargements](docs/public/screenshots/desktop-downloads.png) |
| **Séries** : saisons, épisodes, suivi | **Téléchargements** : une vue pour tous les clients torrent et Usenet |
| ![Calendrier](docs/public/screenshots/desktop-calendar.png) | ![Découverte](docs/public/screenshots/desktop-discover.png) |
| **Calendrier** : sorties et diffusions de toutes les instances | **Découverte** : tendances TMDB, état dans vos bibliothèques |
| ![Demandes Seerr](docs/public/screenshots/desktop-requests.png) | ![Activité Tautulli](docs/public/screenshots/desktop-activity.png) |
| **Demandes** : approuver, refuser, gérer les utilisateurs | **Activité** : lectures en cours, statistiques, graphiques |
| ![Indexeurs Prowlarr](docs/public/screenshots/desktop-indexers.png) | ![Paramètres](docs/public/screenshots/desktop-settings.png) |
| **Indexeurs** : santé, statistiques, recherche | **Paramètres** : services, affichage, menu |

### Sur mobile

<p align="center">
  <img src="docs/public/screenshots/mobile-dashboard.png" width="18%" alt="Accueil sur mobile, thème sombre" />
  <img src="docs/public/screenshots/mobile-dashboard-light.png" width="18%" alt="Accueil sur mobile, thème clair" />
  <img src="docs/public/screenshots/mobile-movies.png" width="18%" alt="Bibliothèque sur mobile" />
  <img src="docs/public/screenshots/mobile-movie.png" width="18%" alt="Fiche d'un film sur mobile" />
  <img src="docs/public/screenshots/mobile-more.png" width="18%" alt="Page Plus (menu complet) sur mobile" />
</p>

## Installation

L'image est publiée sur GitHub Container Registry : [`ghcr.io/kilianmahe/hubarr`](https://github.com/KilianMahe/hubarr/pkgs/container/hubarr), pour amd64 et arm64 (Raspberry Pi 4/5 avec un système 64 bits, Apple Silicon, NAS arm64). Avec Docker Compose (voir [`docker-compose.example.yml`](docker-compose.example.yml)) :

> **Depuis Docker Hub :** l'image `naroner/hubarr` de Docker Hub s'arrête à la 2.8.1. Remplacez-la par `ghcr.io/kilianmahe/hubarr` dans votre fichier Compose, puis `docker compose pull && docker compose up -d` ; votre volume de données reste tel quel.

```yaml
name: hubarr

services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    container_name: hubarr
    restart: unless-stopped
    environment:
      TZ: Europe/Paris
      PUID: 1000
      PGID: 1000
    volumes:
      - hubarr_data:/data       # base, sauvegarde et avatars
      # - /srv/downloads:/media/downloads:ro   # facultatif : import des livres audio dans BookOrbit
    ports:
      - '7070:7070'

volumes:
  hubarr_data:
```

```sh
docker compose up -d
```

Ouvrez `http://<votre-serveur>:7070` : l'assistant crée le compte administrateur, puis vous connectez vos services depuis **Paramètres**. Pour un accès distant en HTTPS (sous-domaine ou chemin `/hubarr`), voir [Reverse proxy](docs/fr/reverse-proxy.md).

**Mise à jour** : `docker compose pull && docker compose up -d`. Les migrations s'appliquent au démarrage, après une copie de sauvegarde de la base ; l'application installée sur mobile suit la version de l'image. Pour une version modifiée, [construisez l'image depuis les sources](docs/fr/installation.md#construire-l-image-depuis-les-sources) (`make build`).

## Documentation

La documentation est embarquée dans l'image et servie par Hubarr sur **`/docs`** (lien **Aide** dans l'application). Les sources françaises sont dans [`docs/fr/`](docs/fr/) (espagnoles dans [`docs/es/`](docs/es/), allemandes dans [`docs/de/`](docs/de/), italiennes dans [`docs/it/`](docs/it/), portugaises dans [`docs/pt/`](docs/pt/)) :

- [Présentation fonctionnelle](docs/fr/presentation.md) : rôles, notions, modules, règles de gestion ;
- [Comparatif](docs/fr/comparatif.md) avec Prismarr et StreamForge, pour voir lequel convient à votre stack ;
- [Installation](docs/fr/installation.md), [Premier démarrage](docs/fr/premier-demarrage.md), [Paramètres](docs/fr/parametres.md) ;
- [Reverse proxy et accès distant](docs/fr/reverse-proxy.md), [Application mobile](docs/fr/application-mobile.md), [Dépannage](docs/fr/depannage.md) ;
- une fiche par service (où trouver l'URL et la clé, pièges courants) ;
- [Architecture technique](docs/fr/architecture.md) et [Développer Hubarr](docs/fr/developpement.md).

## Sous le capot

Node.js 26, Fastify 5, zod, Drizzle ORM et SQLite côté serveur ; Vue 3, Vuetify 4, TanStack Query et vue-i18n côté interface ; TypeScript strict de bout en bout, contrats partagés entre serveur et interface. Tests Vitest et Playwright (desktop et mobile) contre l'image de production. Détails dans l'[architecture technique](docs/fr/architecture.md).

## Un projet personnel

Hubarr est avant tout un projet que je développe pour mon propre usage : il suit mes besoins et ma propre stack média. Je le partage au cas où il serait utile à d'autres, et je suis ouvert aux retours et aux améliorations : signalements de bugs, suggestions et idées sont les bienvenus dans les [issues](https://github.com/KilianMahe/hubarr/issues).

Hubarr est développé avec l'aide de l'IA ([Claude Code](https://claude.com/claude-code)), sous ma direction : je décide de ce qui est construit, je teste chaque modification à la main, et chacune passe par les mêmes contrôles (typage strict, lint, tests Vitest et Playwright).

## Contribuer

Tout l'outillage tourne dans Docker : `make hooks` puis `make dev`. Le guide est dans [Développer Hubarr](docs/fr/developpement.md) ; les versions sont listées dans le [CHANGELOG](CHANGELOG.md).

## Licence et crédits

Hubarr est un logiciel libre sous licence [GNU AGPL v3.0 ou ultérieure](LICENSE). Il s'inspire de [Prismarr](https://github.com/Shoshuo/Prismarr), dont il reprend et adapte certains éléments : voir [`NOTICE.md`](NOTICE.md).

Les noms des services cités sont des marques de leurs propriétaires respectifs ; Hubarr n'est affilié à aucun de ces projets.
