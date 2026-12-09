# Connecter Lidarr

Hubarr pilote une ou plusieurs instances [Lidarr](https://lidarr.audio) (v2 ou ultérieure, API v1) dans une page **Musique** : bibliothèque d'artistes, fiches artiste et album, recherche et ajout d'artistes, sorties d'albums et file d'attente.

## Ajouter l'instance

1. Dans Lidarr, copiez la **clé d'API** (_Settings → General → Security_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Lidarr** et cliquez sur **Ajouter une instance**.
3. Saisissez un **nom** (« Musique », « Lidarr »…), l'**URL** telle que Hubarr la joint (par exemple `http://lidarr:8686` quand les deux conteneurs partagent un réseau Docker) et la clé d'API.
4. **Tester** vérifie la connexion ; enregistrez.

L'identifiant d'URL de l'instance (slug) apparaît dans les adresses : `/medias/<slug>/musique`. Avec plusieurs instances, chacune a sa ligne sous **Musique** dans le menu latéral, avec son carré de couleur. Comme pour Radarr et Sonarr, l'accès se donne par instance dans **Paramètres → Utilisateurs** : la lecture pour consulter, l'écriture pour suivre, rechercher, ajouter ou supprimer. Sur mobile, **Musique** est dans la page **Plus**.

::: tip Accès réseau
Hubarr appelle Lidarr depuis son propre conteneur : `localhost` désigne Hubarr lui-même. Utilisez le nom du service Docker ou l'adresse de la machine hôte.
:::

## Bibliothèque

L'en-tête de la page **Musique** montre le nom de l'instance, le nombre d'artistes, la taille de la bibliothèque et l'état de l'instance ; avec plusieurs instances, le sélecteur à côté de **Musique** change d'instance sur la même page.

- **Filtres** (tous, suivis, non suivis, pistes manquantes, complets), en puces avec leurs compteurs, à côté du champ de recherche sur ordinateur.
- **Recherche** sur le nom de l'artiste, sa précision ou ses genres (accents ignorés), et **tri** par nom, date d'ajout, taille, nombre d'albums ou de pistes. Les critères restent dans l'adresse de la page.
- **Affiches carrées** : sous chaque affiche, le point d'état et les pistes présentes sur les pistes attendues (complet, partiel, manquant, non suivi), et le nombre d'albums ; la barre montre la progression des pistes. Le **marque-page** suit ou ne suit plus l'artiste sans l'ouvrir.
- **Ajouter un artiste** (bouton sur ordinateur, bouton flottant **+** sur mobile) : recherche par nom dans le serveur de métadonnées de Lidarr (deux lettres au moins). Un artiste déjà présent ouvre sa fiche ; un autre ouvre le formulaire : dossier racine, profil de qualité, profil de métadonnées, albums suivis (tous, à venir, manquants, présents, dernier, premier ou aucun) et **Rechercher les albums manquants**. La fiche du nouvel artiste s'ouvre après l'ajout.

## Fiche artiste

Un clic sur un artiste ouvre sa fiche, à `/medias/<slug>/musique/<id>` : affiche carrée, image de fond, état des pistes, type, statut, nombre d'albums, taille, genres et liens (MusicBrainz, Discogs…), puis les actions : **Rechercher les albums suivis**, **Suivre**, **Actualiser et scanner** et **Supprimer l'artiste** (avec ou sans ses fichiers, et au besoin ajouté à la liste d'exclusion d'import). Sur mobile, une barre fixe en bas porte ces actions.

Viennent ensuite la biographie, puis les albums groupés par type (**Albums**, **EP**, **Singles**…), du plus récent au plus ancien : pochette, année, pistes présentes et état. Chaque album occupe une ligne d'une carte arrondie, où il se suit ou se recherche ; un clic ouvre sa fiche.

## Fiche album

La fiche d'un album (`/medias/<slug>/musique/albums/<id>`) montre la pochette, l'artiste (lien vers sa fiche, repris dans le fil d'Ariane), la date de sortie, le type, la durée et la taille, puis **Rechercher cet album** et **Suivre**. Suivent les pistes, par disque pour une sortie en plusieurs disques : numéro, titre, durée, et la qualité du fichier présent (**FLAC**, **MP3-320**…) ou **Manquante**.

## Sorties et file d'attente

- **Sorties** (`/medias/<slug>/musique/sorties`) : albums suivis sortis ces 14 derniers jours ou attendus dans les 90 prochains, en deux blocs (**À venir**, puis **Récentes**) avec leur nombre, un album par ligne (pochette, titre et état, puis artiste, type et date). Un album ouvre sa fiche.
- **File d'attente** (`/medias/<slug>/musique/file-attente`) : albums en téléchargement ou en cours d'import, avec avancement, temps restant, client, qualité et messages de Lidarr, relus toutes les 10 secondes, un album par ligne dans une carte arrondie. Un album ouvre sa fiche ; la corbeille retire le téléchargement, au besoin du client et en ajoutant la release à la liste de blocage.

## Administration

Les administrateurs gèrent une partie des réglages de l'instance depuis Hubarr, avec les mêmes écrans que l'[administration de Radarr et Sonarr](administration-arr.md). Ils s'ouvrent depuis **Paramètres → Services → Lidarr**, avec l'icône **Paramètres** (engrenage) de l'instance, ou depuis l'engrenage en haut de la page **Musique**, dont le bouton **Retour à** ramène alors à la page.

- **Profils → Qualité** : profils de qualité (qualités autorisées, seuil, mises à niveau, scores des formats personnalisés) et définitions de qualité (bornes de taille par qualité).
- **Profils → Profils de métadonnées** : les types d'album (Album, EP, Single…), types secondaires (Studio, Live, Compilation…) et statuts de sortie (Official, Bootleg…) que Lidarr retient pour un artiste. Ajoutez un profil (à partir du modèle fourni par Lidarr), cochez les types, modifiez-le ou supprimez-le.
- **Général → Dossiers racine** : les dossiers où Lidarr range la musique. Un dossier racine Lidarr a un **nom** (par défaut, le dernier dossier du chemin) et le **profil de qualité** et le **profil de métadonnées** donnés aux artistes qu'il reçoit ; Hubarr propose le profil de qualité par défaut et le premier profil de métadonnées.

Les autres réglages de Lidarr (indexeurs, clients de téléchargement, nommage, sauvegardes…) restent dans l'interface de Lidarr.

## Ailleurs dans Hubarr

- **[Calendrier](./calendrier.md)** : les sorties d'albums de chaque instance Lidarr, avec le filtre **Albums** ; un album ouvre sa fiche.
- **[Téléchargements bloqués](./telechargements-bloques.md)** : un élément de la file Lidarr en avertissement pendant son téléchargement apparaît dans **À faire** (artiste · album), avec **Supprimer, liste noire et rechercher**.
- **[Fichiers orphelins](./fichiers-orphelins.md#musique-lidarr)** : les dossiers racines de Lidarr sont parcourus à la recherche de fichiers audio qu'aucun artiste ne suit ; ceux que Lidarr identifie peuvent être importés.
- **[Import automatique](./import-automatique.md#musique-lidarr)** : un téléchargement que Lidarr n'a pas importé l'est quand Lidarr en identifie les pistes, de l'album récupéré.

## Dépannage

- **« Impossible de joindre Lidarr »** : l'URL n'est pas joignable depuis le conteneur Hubarr, ou Lidarr est arrêté. Le bandeau de la page donne la cause.
- **Pas d'affiche** : Hubarr montre les images que Lidarr garde en cache (_MediaCover_) ; un artiste tout juste ajouté reçoit ses images quand Lidarr l'a actualisé.
- **Grosse bibliothèque** : la liste est mise en cache et rafraîchie en arrière-plan ; un changement fait dans Hubarr apparaît aussitôt, un changement fait dans Lidarr en moins d'une minute.
