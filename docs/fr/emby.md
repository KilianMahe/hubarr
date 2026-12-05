# Connecter Emby

Hubarr lit les sessions de votre serveur [Emby](https://emby.media) : lectures en cours, Direct Play ou transcodage, bande passante répartie entre réseau local et Internet. Elles s'affichent dans le widget d'activité du tableau de bord et sur la page **Emby** (`/emby`), troisième source du sélecteur **Activité** à côté de Tautulli et Tracearr.

## Page Emby

La page a des onglets : **En cours** (`/emby`), **Mon Emby** et, pour les administrateurs, **Utilisateurs**. Un compte au niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) n'a que **Mon Emby** : `/emby` l'ouvre, sans onglets.

- **En cours de lecture** : une ligne de résumé, puis une carte par lecture (affiche, titre, utilisateur et lecteur, mode de lecture, codecs et qualité, progression en minutes, **42 / 112 min**), poussées par le flux temps réel ; un clic ouvre son détail.
- **Derniers ajouts** : les 16 derniers films et épisodes ajoutés à Emby, avec leur ancienneté ; un clic ouvre l'aperçu rapide quand Emby connaît la fiche TMDB. La liste est relue au plus une fois par minute.
- **Mon Emby** (`/emby/moi`) : votre suivi de lecture, une fois que l'administrateur a [relié votre compte Hubarr à un utilisateur Emby](./utilisateurs.md#utilisateurs-emby-et-jellyfin) : **Reprendre** (avec une barre d'avancement) et **À suivre** en rangées, puis **Séries en pause** en grille (en rangée défilante sur téléphone) : les séries commencées et pas finies qui ne sont dans aucune des deux rangées. Un clic ouvre l'aperçu rapide. Sans compte relié, un message l'indique.
- **Utilisateurs** (administrateurs seulement, `/emby/utilisateurs`) : une carte par utilisateur Emby actif, avec sa dernière activité et le compte Hubarr qui lui est relié ; une carte ouvre la page de l'utilisateur, construite comme la vôtre, avec ses titres en cours et ses séries en pause (lus seulement à l'ouverture de la page). Emby ne garde pas d'historique des lectures sans greffon : pour le temps de visionnage, voir [Tracearr](./tracearr.md) ou [Tautulli](./tautulli.md). La liste est relue au plus toutes les 5 minutes, la page d'un utilisateur toutes les minutes.

## « Vu »

Une fois votre compte relié à un utilisateur Emby, les films et les épisodes que cet utilisateur a regardés sont marqués dans tout Hubarr (bibliothèque, fiches des films et des séries, saisons et épisodes, calendrier, rangées du tableau de bord), comme pour [Plex](./plex.md#vu).

## Configurer le service

1. Dans Emby, créez une **clé d'API** (_Tableau de bord → Avancé → Clés d'API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Emby**, renseignez l'**URL** (par exemple `http://emby:8096`) et la clé. Le préfixe `/emby` est ajouté s'il manque.
3. **Tester** vérifie la connexion ; enregistrez.

Les affiches passent par Hubarr : votre navigateur ne contacte jamais Emby directement.
