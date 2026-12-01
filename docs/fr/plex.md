# Connecter Plex

Hubarr dialogue directement avec votre [Plex Media Server](https://www.plex.tv) : lectures en cours, derniers ajouts et bibliothèques sur la page **Plex** (`/plex`), source du sélecteur **Activité** à côté de Tautulli, Tracearr et Emby, et lien **Ouvrir dans Plex** sur les fiches films et séries. Tautulli reste la source des statistiques et de l'historique ; Plex seul suffit pour ce qui est en cours de lecture.

## Page Plex

- **Votre suivi de lecture**, en haut de la page, quand votre compte Hubarr est [relié à un compte Plex](./utilisateurs.md#comptes-plex) qui a accès au serveur : **Reprendre** (films et épisodes commencés, avec une barre d'avancement) et **À suivre** (prochains épisodes des séries que vous suivez) en rangées, puis **Séries en pause** en grille : les séries commencées et pas finies qui ne sont dans aucune des deux rangées (Plex garde une série dans **À suivre** tant que vous la regardez, 16 semaines par défaut). Un clic ouvre l'aperçu rapide.
- **En cours de lecture** : une ligne de résumé (Direct Play, Direct Stream, transcodages, bande passante répartie entre réseau local et Internet), puis une carte par lecture (affiche, titre, utilisateur et lecteur, mode de lecture, codecs et qualité, progression en minutes, **42 / 112 min**), poussées par le flux temps réel ; un clic ouvre son détail.
- **Derniers ajouts** : les 16 derniers films, épisodes et saisons ajoutés à Plex, avec leur ancienneté (la musique et les photos sont écartées) ; un clic ouvre l'aperçu rapide quand Plex connaît la fiche TMDB. La liste est relue au plus une fois par minute.
- **Bibliothèques** : chaque bibliothèque avec son nombre d'éléments et, pour les séries, d'épisodes ; relues toutes les 5 minutes.
- **Suivi des utilisateurs** (administrateurs seulement, second onglet, `/plex/suivi`) : lectures, temps de visionnage et spectateurs des 30 derniers jours, puis une carte par utilisateur Plex (le propriétaire et les utilisateurs avec qui le serveur est partagé) avec ses lectures et son temps de visionnage sur 30 jours, ses titres en cours, ses séries en pause et le compte relié dans Hubarr. Une carte ouvre la page de l'utilisateur, construite comme la vôtre : les mêmes chiffres, puis ses **Reprendre**, **À suivre** et **Séries en pause**. Les lectures viennent de l'historique du serveur (les 5 000 dernières au plus) ; Plex n'enregistre pas la durée d'une lecture : le temps de visionnage est estimé d'après la durée de chaque titre vu. La liste est relue au plus toutes les 5 minutes, la page d'un utilisateur toutes les minutes.

### Comment Hubarr lit la progression de chacun

Plex ne donne que la progression du compte dont le jeton est utilisé. Hubarr se sert du jeton du service pour le propriétaire et, pour les utilisateurs avec qui le serveur est partagé, du jeton que plex.tv donne au propriétaire pour chacun d'eux (comme Tautulli). Ces jetons restent dans la mémoire de Hubarr, sont relus toutes les 15 minutes et n'arrivent jamais au navigateur. Le service doit donc être configuré avec le jeton du **propriétaire**. Les utilisateurs gérés de Plex Home sans compte plex.tv ne sont pas listés.

## Ouvrir dans Plex

Sur la fiche d'un film ou d'une série (Radarr, Sonarr), un lien **Plex** à côté d'IMDb et de TMDB ouvre le titre dans l'application web de Plex (`app.plex.tv`), quand il est dans l'une de vos bibliothèques Plex. Hubarr retrouve les titres par leur identifiant TMDB, TVDB ou IMDb, à partir d'un index de vos bibliothèques de films et de séries relu au plus toutes les 15 minutes : un titre tout juste ajouté à Plex peut attendre quelques minutes son lien. Le lien n'apparaît qu'aux comptes autorisés à lire Plex.

## Langues automatiques

La piste audio et les sous-titres choisis par un utilisateur sur un épisode peuvent être repris pour les autres épisodes de la série, pour chaque utilisateur Plex. Voir [Langues automatiques](./langues-automatiques.md).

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
