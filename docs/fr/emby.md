# Connecter Emby

Hubarr lit les sessions de votre serveur [Emby](https://emby.media) : lectures en cours, Direct Play ou transcodage, bande passante répartie entre réseau local et Internet. Elles s'affichent dans le widget d'activité du tableau de bord et dans la page [Activité](./activite.md), fusionnées avec les autres sources.

## Dans la page Activité

Emby alimente l'onglet **En cours** de la page [Activité](./activite.md) : ses lectures (affiche, titre, utilisateur et lecteur, mode de lecture, codecs et qualité, progression en minutes, **42 / 112 min**), fusionnées avec les mêmes lectures vues par Tracearr, puis sa rangée **Derniers ajouts** : les 16 derniers films et épisodes ajoutés à Emby, avec leur ancienneté ; un clic ouvre l'aperçu rapide quand Emby connaît la fiche TMDB (relue au plus une fois par minute). Emby ne garde pas d'historique des lectures sans greffon : pour les statistiques et l'historique, voir [Tracearr](./tracearr.md) ou [Tautulli](./tautulli.md).

- **Mon Emby** (`/activite/mon-emby`) : votre suivi de lecture, une fois que l'administrateur a [relié votre compte Hubarr à un utilisateur Emby](./utilisateurs.md#utilisateurs-emby-et-jellyfin) : **Reprendre** (avec une barre d'avancement) et **À suivre** en rangées, puis **Séries en pause** en grille (en rangée défilante sur téléphone) : les séries commencées et pas finies qui ne sont dans aucune des deux rangées. Un clic ouvre l'aperçu rapide. Sans compte relié, un message l'indique. Un compte au niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) n'a que cet onglet.
- **Utilisateurs** (comptes qui ont l'**Écriture** sur Emby) : une section **Emby** avec une carte par utilisateur Emby actif, sa dernière activité et le compte Hubarr qui lui est relié ; une carte ouvre la page de l'utilisateur (`/activite/utilisateurs/emby/…`), construite comme la vôtre, avec ses titres en cours et ses séries en pause (lus seulement à l'ouverture de la page). La liste est relue au plus toutes les 5 minutes, la page d'un utilisateur toutes les minutes.

## « Vu »

Une fois votre compte relié à un utilisateur Emby, les films et les épisodes que cet utilisateur a regardés sont marqués dans tout Hubarr (bibliothèque, fiches des films et des séries, saisons et épisodes, calendrier, rangées du tableau de bord), comme pour [Plex](./plex.md#vu).

## Configurer le service

1. Dans Emby, créez une **clé d'API** (_Tableau de bord → Avancé → Clés d'API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Emby**, renseignez l'**URL** (par exemple `http://emby:8096`) et la clé. Le préfixe `/emby` est ajouté s'il manque.
3. **Tester** vérifie la connexion ; enregistrez.

Les affiches passent par Hubarr : votre navigateur ne contacte jamais Emby directement.
