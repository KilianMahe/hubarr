# Connecter Jellyfin

Hubarr lit les sessions de votre serveur [Jellyfin](https://jellyfin.org) : lectures en cours, Direct Play ou transcodage, bande passante répartie entre réseau local et Internet. Elles s'affichent dans le widget **Activité Jellyfin** du tableau de bord et sur la page **Jellyfin** (`/jellyfin`), une source du sélecteur **Activité** à côté de Tautulli, Tracearr, Emby et Plex. Jellyfin 10.9 ou suivant est requis.

## Page Jellyfin

La page a des onglets : **En cours** (`/jellyfin`), **Mon Jellyfin** et, pour les administrateurs, **Utilisateurs**. Un compte au niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) n'a que **Mon Jellyfin** : `/jellyfin` l'ouvre, sans onglets.

- **En cours de lecture** : une ligne de résumé, puis une carte par lecture (affiche, titre, utilisateur et lecteur, mode de lecture, codecs et qualité, progression en minutes, **42 / 112 min**), poussées par le flux temps réel ; un clic ouvre son détail.
- **Derniers ajouts** : les 16 derniers films et épisodes ajoutés à Jellyfin, avec leur ancienneté ; un clic ouvre l'aperçu rapide quand Jellyfin connaît la fiche TMDB. La liste est relue au plus une fois par minute.
- **Mon Jellyfin** (`/jellyfin/moi`) : votre suivi de lecture, une fois que l'administrateur a [relié votre compte Hubarr à un utilisateur Jellyfin](./utilisateurs.md#utilisateurs-emby-et-jellyfin) : **Reprendre** (avec une barre d'avancement) et **À suivre** en rangées, puis **Séries en pause** en grille (en rangée défilante sur téléphone) : les séries commencées et pas finies qui ne sont dans aucune des deux rangées. Un clic ouvre l'aperçu rapide. Sans compte relié, un message l'indique.
- **Utilisateurs** (administrateurs seulement, `/jellyfin/utilisateurs`) : une carte par utilisateur Jellyfin actif, avec sa dernière activité et le compte Hubarr qui lui est relié ; une carte ouvre la page de l'utilisateur, construite comme la vôtre, avec ses titres en cours et ses séries en pause (lus seulement à l'ouverture de la page). Jellyfin ne garde pas d'historique des lectures sans greffon : pour le temps de visionnage, voir [Tracearr](./tracearr.md) ou [Tautulli](./tautulli.md). La liste est relue au plus toutes les 5 minutes, la page d'un utilisateur toutes les minutes.

Vos titres en cours s'affichent aussi dans le widget **Reprendre** du tableau de bord, dans une rangée Jellyfin. Les bibliothèques de Jellyfin sont vérifiées par les [Fichiers orphelins](./fichiers-orphelins.md), comme celles de Plex et d'Emby.

## « Vu »

Une fois votre compte relié à un utilisateur Jellyfin, les films et les épisodes que cet utilisateur a regardés sont marqués dans tout Hubarr (bibliothèque, fiches des films et des séries, saisons et épisodes, calendrier, rangées du tableau de bord), comme pour [Plex](./plex.md#vu).

## Configurer le service

1. Dans Jellyfin, créez une **clé d'API** (_Tableau de bord → Clés API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Jellyfin**, renseignez l'**URL** (par exemple `http://jellyfin:8096`, avec le chemin de base si Jellyfin en a un) et la clé.
3. **Tester** vérifie la connexion ; enregistrez.

Hubarr envoie la clé dans l'en-tête `Authorization: MediaBrowser Token="…"`, accepté par tout Jellyfin ; l'ancien en-tête `X-Emby-Token` n'est pas utilisé. Les affiches passent par Hubarr : votre navigateur ne contacte jamais Jellyfin directement.
