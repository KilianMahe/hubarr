# Connecter Plex

Hubarr dialogue directement avec votre [Plex Media Server](https://www.plex.tv) : résumé, lectures en cours, statistiques et historique sur la page **Plex** (`/plex`), source du sélecteur **Activité** à côté de Tautulli, Tracearr et Emby, et lien **Ouvrir dans Plex** sur les fiches films et séries. Plex seul suffit pour ce qui est en cours de lecture et pour les statistiques tirées de son historique ; Tautulli ajoute ce que l'historique ne porte pas (plateformes, mode de lecture, flux simultanés).

## Page Plex

La page a des onglets, en haut sur ordinateur et dans la barre du bas sur téléphone. Les onglets **Résumé**, **En cours**, **Statistiques** et **Historique** sont ouverts à tout compte qui lit Plex ; **Utilisateurs** est réservé aux administrateurs. Un compte au niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) n'a que **Mon Plex** : `/plex` l'ouvre, sans onglets.

- **Résumé** (`/plex`) : temps de visionnage, lectures et spectateurs sur 7, 30 ou 90 jours, puis les cinq premiers spectateurs, films et séries, et les dernières lectures avec un lien vers **Historique**.
- **En cours** (`/plex/en-cours`) :
  - **En cours de lecture** : une ligne de résumé (Direct Play, Direct Stream, transcodages, bande passante répartie entre réseau local et Internet), puis une carte par lecture (affiche, titre, utilisateur et lecteur, mode de lecture, codecs et qualité, progression en minutes, **42 / 112 min**), poussées par le flux temps réel ; un clic ouvre son détail.
  - **Derniers ajouts** : les 16 derniers films, épisodes et saisons ajoutés à Plex, avec leur ancienneté (la musique et les photos sont écartées) ; un clic ouvre l'aperçu rapide quand Plex connaît la fiche TMDB. La liste est relue au plus une fois par minute.
  - **Bibliothèques** : chaque bibliothèque avec son nombre d'éléments et, pour les séries, d'épisodes ; relues toutes les 5 minutes.
- **Mon Plex** (`/plex/moi`) : votre suivi de lecture, quand votre compte Hubarr est [relié à un compte Plex](./utilisateurs.md#comptes-plex) qui a accès au serveur : **Reprendre** (films et épisodes commencés, avec une barre d'avancement) et **À suivre** (prochains épisodes des séries que vous suivez) en rangées, puis **Séries en pause** en grille (en rangée défilante sur téléphone) : les séries commencées et pas finies qui ne sont dans aucune des deux rangées (Plex garde une série dans **À suivre** tant que vous la regardez, 16 semaines par défaut). Un clic ouvre l'aperçu rapide. Sans compte relié, un message l'indique.
- **Statistiques** (`/plex/statistiques`) : sur 7, 30 ou 90 jours, pour tous les utilisateurs ou l'un d'eux : le film et la série les plus vus, l'utilisateur le plus actif et le jour le plus chargé, puis les lectures par jour de la semaine, par jour, par heure et par utilisateur, films et épisodes à part.
- **Historique** (`/plex/historique`) : toutes les lectures, les plus récentes d'abord (25 à la fois, **Charger plus**), avec l'utilisateur, la date et la durée du titre ; filtre par utilisateur. Un clic ouvre l'aperçu rapide quand le titre est encore sur le serveur.
- **Utilisateurs** (administrateurs seulement, `/plex/utilisateurs`) : lectures, temps de visionnage et spectateurs des 30 derniers jours, puis une carte par utilisateur Plex (le propriétaire et les utilisateurs avec qui le serveur est partagé) avec ses lectures et son temps de visionnage sur 30 jours, sa dernière activité (sa lecture la plus récente dans l'historique) et le compte relié dans Hubarr. La liste reste légère : la progression d'un utilisateur n'est lue qu'à l'ouverture de sa page. Une carte ouvre la page de l'utilisateur, construite comme la vôtre : les mêmes chiffres avec ses titres en cours et ses séries en pause, puis ses **Reprendre**, **À suivre** et **Séries en pause**. La liste est relue au plus toutes les 5 minutes, la page d'un utilisateur toutes les minutes.

### Ce que donne l'historique

Le résumé, les statistiques et les chiffres des utilisateurs viennent de l'historique des lectures du serveur (films et épisodes ; la musique est écartée), lu sur les 90 derniers jours (les 5 000 dernières lectures au plus) et gardé 10 minutes. Plex n'enregistre ni la durée d'une lecture, ni la plateforme, ni le mode de lecture : le temps de visionnage est estimé d'après la durée de chaque titre vu, et il n'y a ni classement des clients, ni part transcodée. Les jours et les heures suivent le fuseau du serveur Hubarr (`TZ`).

### Comment Hubarr lit la progression de chacun

Plex ne donne que la progression du compte dont le jeton est utilisé. Hubarr se sert du jeton du service pour le propriétaire et, pour les utilisateurs avec qui le serveur est partagé, du jeton que plex.tv donne au propriétaire pour chacun d'eux (comme Tautulli). Ces jetons restent dans la mémoire de Hubarr, sont relus toutes les 15 minutes et n'arrivent jamais au navigateur. Le service doit donc être configuré avec le jeton du **propriétaire**. Les utilisateurs gérés de Plex Home sans compte plex.tv ne sont pas listés.

## Ouvrir dans Plex

Sur la fiche d'un film ou d'une série (Radarr, Sonarr), un lien **Plex** à côté d'IMDb et de TMDB ouvre le titre dans l'application web de Plex (`app.plex.tv`), quand il est dans l'une de vos bibliothèques Plex. Hubarr retrouve les titres par leur identifiant TMDB, TVDB ou IMDb, à partir d'un index de vos bibliothèques de films et de séries relu au plus toutes les 15 minutes : un titre tout juste ajouté à Plex peut attendre quelques minutes son lien. Le lien n'apparaît qu'aux comptes autorisés à lire Plex.

## « Vu »

Les films et les épisodes que vous avez regardés sur Plex sont marqués dans tout Hubarr, comme avec [Tracearr](./tracearr.md#vu), dès que votre compte Hubarr est [relié à un compte Plex](./utilisateurs.md#comptes-plex) qui a accès au serveur et que votre compte peut ouvrir **Mon Plex** (accès **Lecture** ou **Personnel**) :

- un badge **Vu** sur les films, sur leur fiche et dans la bibliothèque Radarr (cartes et liste) ;
- le nombre d'épisodes vus sur les séries (par exemple **7/10 vus**), sur leur fiche et dans la bibliothèque Sonarr, par saison, et une marque **Vu** sur chaque épisode ;
- dans le [calendrier](./calendrier.md#mois-et-liste-du-jour), les sorties déjà vues sont atténuées, avec une coche ;
- les mêmes badges sur les rangées **Tendances de la semaine** et **Ajouts récents à votre bibliothèque** du tableau de bord.

Plex est lu avec votre propre jeton pour le serveur (celui du propriétaire, ou celui que plex.tv donne pour un partage) : ce sont donc vos seules lectures. [Emby](./emby.md) et [Jellyfin](./jellyfin.md) fonctionnent de la même façon avec l'utilisateur qu'un administrateur a relié à votre compte. Avec plusieurs sources (Tracearr, Plex, Emby, Jellyfin), un titre vu sur l'une d'elles compte comme vu. Les films sont reconnus par leur identifiant TMDB, les séries par leur identifiant TVDB ou TMDB : un titre que le serveur média ne connaît que par un autre identifiant n'est pas marqué. La liste de chaque serveur est gardée 5 minutes par compte ; un serveur qui ne répond pas est laissé de côté jusqu'à la lecture suivante, sans masquer les autres sources. Hubarr ne fait que lire cet état : il ne marque jamais un titre comme vu ou non vu sur le serveur.

## Langues automatiques

La piste audio et les sous-titres choisis par un utilisateur sur un épisode peuvent être repris pour les autres épisodes de la série, pour chaque utilisateur Plex. Voir [Langues automatiques](./langues-automatiques.md).

## Métadonnées des derniers ajouts

Un élément ajouté à Plex tôt, avant la publication de ses métadonnées, garde un titre « TBA », un résumé vide ou aucune vignette tant que personne ne l'actualise à la main. La tâche planifiée **Métadonnées des derniers ajouts Plex** (**Paramètres → Automatisations → Tâches**, désactivée par défaut, chaque jour à minuit une fois activée) actualise les métadonnées de chaque film et de chaque épisode ajoutés à Plex depuis son dernier passage réussi : l'épisode seul, ni sa saison ni sa série, un élément après l'autre pour ne pas charger Plex. Le premier passage couvre les dernières 24 heures, et un passage ne remonte jamais plus de 7 jours en arrière. Quand Plex ne répond pas, le passage est signalé en échec et le suivant repart du même point. La tâche est discrète : elle écrit dans le journal du serveur et n'envoie aucune notification ; **Lancer maintenant** affiche le nombre d'éléments actualisés.

## Configurer le service

### Avec votre compte Plex

1. Dans Hubarr, ouvrez **Paramètres → Services → Plex** et cliquez sur **Se connecter à Plex**. Une fenêtre de Plex s'ouvre : connectez-vous avec le compte **propriétaire** du serveur et autorisez Hubarr.
2. Hubarr liste les serveurs dont ce compte est propriétaire (les serveurs seulement partagés avec lui sont écartés : leur jeton ne donne accès ni à l'historique, ni aux lectures, ni aux utilisateurs). Choisissez le serveur, puis l'une de ses adresses : locale d'abord, puis distante ; le relais de Plex est signalé, car il limite le débit.
3. **Utiliser ce serveur** remplit l'URL et le jeton et lance le test ; enregistrez.

Hubarr ne garde que le jeton du serveur, jamais celui de votre compte Plex. Il apparaît dans Plex sous **Appareils autorisés** : si vous y retirez Hubarr, ou si Plex refuse le jeton, la page **Plex** vous invite à vous reconnecter à Plex depuis les paramètres. Se connecter à Hubarr avec Plex ne remplace jamais le jeton du service.

### À la main

1. Trouvez votre **jeton Plex** (`X-Plex-Token`) : dans Plex Web, ouvrez le menu d'un élément, **Obtenir des informations → Afficher le XML** ; l'adresse de la page qui s'ouvre se termine par `X-Plex-Token=…`. Prenez le jeton du propriétaire du serveur : les mises à jour ne sont signalées qu'à lui.
2. Dans Hubarr, ouvrez **Paramètres → Services → Plex**, renseignez l'**URL** du serveur (par exemple `http://plex:32400`) et le jeton.
3. **Tester** vérifie la connexion ; enregistrez.

Une fois Plex configuré, vous pouvez aussi [importer ses utilisateurs et leur permettre de se connecter avec Plex](./utilisateurs.md#comptes-plex).

Plex fait partie du [monitoring](./monitoring.md) : état, latence, version et mise à jour proposée par le serveur.

Les affiches passent par Hubarr et le jeton reste sur le serveur : votre navigateur ne contacte jamais votre serveur Plex directement.
