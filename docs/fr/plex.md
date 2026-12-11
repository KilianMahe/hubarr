# Connecter Plex

Hubarr dialogue directement avec votre [Plex Media Server](https://www.plex.tv) : ses lectures en cours et son historique alimentent la page [Activité](./activite.md), fusionnés avec les autres sources, et les fiches films et séries ont un lien **Ouvrir dans Plex**. Plex seul suffit pour ce qui est en cours de lecture et pour les statistiques tirées de son historique ; Tautulli ou Tracearr ajoutent ce que l'historique ne porte pas (plateformes, mode de lecture, flux simultanés).

## Dans la page Activité

Plex alimente les onglets fusionnés de la page [Activité](./activite.md) (résumé, en cours, statistiques, historique), pour tout compte qui lit Plex. Le nom de son serveur est celui du filtre par serveur.

- **En cours** : les lectures de Plex, fusionnées avec les mêmes lectures vues par Tracearr ou Tautulli, puis sa rangée **Derniers ajouts** (les 16 derniers films, épisodes et saisons, sans la musique ni les photos ; un clic ouvre l'aperçu rapide quand Plex connaît la fiche TMDB ; relue au plus une fois par minute) et ses **Bibliothèques** (nombre d'éléments et, pour les séries, d'épisodes ; relues toutes les 5 minutes).

### Mon Plex

**Mon Plex** (`/activite/mon-plex`) montre votre suivi de lecture, quand votre compte Hubarr est [relié à un compte Plex](./utilisateurs.md#comptes-plex) qui a accès au serveur : **Reprendre** (films et épisodes commencés, avec une barre d'avancement) et **À suivre** (prochains épisodes des séries que vous suivez) en rangées, puis **Séries en pause** en grille (en rangée défilante sur téléphone) : les séries commencées et pas finies qui ne sont dans aucune des deux rangées (Plex garde une série dans **À suivre** tant que vous la regardez, 16 semaines par défaut). Un clic ouvre l'aperçu rapide. Sans compte relié, un message l'indique. Un compte au niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) n'a que cet onglet.

### Utilisateurs

Dans l'onglet **Utilisateurs** (comptes qui ont l'**Écriture** sur Plex), une section **Plex** montre les lectures, le temps de visionnage et les spectateurs des 30 derniers jours, puis une carte par utilisateur Plex (le propriétaire et les utilisateurs avec qui le serveur est partagé) avec ses lectures et son temps de visionnage sur 30 jours, sa dernière activité (sa lecture la plus récente dans l'historique) et le compte relié dans Hubarr. La liste reste légère : la progression d'un utilisateur n'est lue qu'à l'ouverture de sa page. Une carte ouvre la page de l'utilisateur (`/activite/utilisateurs/plex/…`), construite comme la vôtre : les mêmes chiffres avec ses titres en cours et ses séries en pause, puis ses **Reprendre**, **À suivre** et **Séries en pause**. La liste est relue au plus toutes les 5 minutes, la page d'un utilisateur toutes les minutes.

### Ce que donne l'historique

L'historique des lectures de Plex (films et épisodes ; la musique est écartée) est lu sur les 365 derniers jours, dans la limite des 5 000 dernières lectures, et recopié dans la base de Hubarr : ensuite, seules les nouvelles lectures sont lues, et l'historique est relu en entier une fois par jour (voir [Activité](./activite.md)). La durée de chaque titre est lue une fois, à la recopie de sa lecture : elle reste connue quand le titre quitte Plex. Plex n'enregistre ni la durée d'une lecture, ni la plateforme, ni le mode de lecture : le temps de visionnage est estimé d'après la durée de chaque titre vu, et le début d'une lecture d'après sa fin et cette durée. Quand Tracearr ou Tautulli ont aussi vu la lecture, leurs chiffres l'emportent. Les jours et les heures suivent le fuseau du serveur Hubarr (`TZ`).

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

## Épisodes restés en TBA

Un épisode encore en « TBA » au-delà des 7 jours couverts par la tâche précédente n'est plus jamais repris. La tâche planifiée **Épisodes Plex restés en TBA** (**Paramètres → Automatisations → Tâches**, désactivée par défaut, chaque lundi à 03:00 une fois activée) parcourt tous les épisodes des bibliothèques de séries Plex, quelle que soit leur date de diffusion, et actualise les métadonnées de chacun de ceux dont le titre est encore « TBA » ou « TBD » (casse et espaces ignorés) : l'épisode seul, un après l'autre pour ne pas charger Plex. Les titres par défaut de Plex (« Episode 5 ») ne comptent pas. La tâche est discrète : elle écrit dans le journal du serveur et n'envoie aucune notification ; **Lancer maintenant** affiche le nombre d'épisodes actualisés.

## Configurer le service

### Avec votre compte Plex

1. Dans Hubarr, ouvrez **Paramètres → Services → Plex** et cliquez sur **Se connecter à Plex**. Une fenêtre de Plex s'ouvre : connectez-vous avec le compte **propriétaire** du serveur et autorisez Hubarr.
2. Hubarr liste les serveurs dont ce compte est propriétaire (les serveurs seulement partagés avec lui sont écartés : leur jeton ne donne accès ni à l'historique, ni aux lectures, ni aux utilisateurs). Choisissez le serveur, puis l'une de ses adresses : locale d'abord, puis distante ; le relais de Plex est signalé, car il limite le débit.
3. **Utiliser ce serveur** remplit l'URL et le jeton et lance le test ; enregistrez.

Hubarr ne garde que le jeton du serveur, jamais celui de votre compte Plex. Il apparaît dans Plex sous **Appareils autorisés** : si vous y retirez Hubarr, ou si Plex refuse le jeton, la page **Activité** vous invite à vous reconnecter à Plex depuis les paramètres. Se connecter à Hubarr avec Plex ne remplace jamais le jeton du service.

### À la main

1. Trouvez votre **jeton Plex** (`X-Plex-Token`) : dans Plex Web, ouvrez le menu d'un élément, **Obtenir des informations → Afficher le XML** ; l'adresse de la page qui s'ouvre se termine par `X-Plex-Token=…`. Prenez le jeton du propriétaire du serveur : les mises à jour ne sont signalées qu'à lui.
2. Dans Hubarr, ouvrez **Paramètres → Services → Plex**, renseignez l'**URL** du serveur (par exemple `http://plex:32400`) et le jeton.
3. **Tester** vérifie la connexion ; enregistrez.

Une fois Plex configuré, vous pouvez aussi [importer ses utilisateurs et leur permettre de se connecter avec Plex](./utilisateurs.md#comptes-plex).

Plex fait partie du [monitoring](./monitoring.md) : état, latence, version et mise à jour proposée par le serveur.

Les affiches passent par Hubarr et le jeton reste sur le serveur : votre navigateur ne contacte jamais votre serveur Plex directement.
