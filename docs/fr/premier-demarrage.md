# Premier démarrage

Au premier lancement, Hubarr ouvre son assistant d'installation : tant qu'il n'est pas terminé, toutes les pages y renvoient.

## 1. Langue

Choisissez la langue de l'interface (français ou anglais). Elle devient la langue par défaut de l'instance.

## 2. Compte administrateur

Renseignez une adresse e-mail, un nom d'affichage (facultatif) et un mot de passe d'au moins 8 caractères, à saisir deux fois. Le compte est créé, et vous êtes connecté aussitôt.

L'assistant se ferme dès que ce compte existe : il ne peut plus être rouvert.

## 3. Services

Il reste à connecter vos services (Radarr, Sonarr, qBittorrent…) depuis les [paramètres](./parametres.md). Chaque service se teste avant d'être enregistré.

## Menu latéral

Sur ordinateur, le menu latéral est toujours affiché ; il n'y a plus de barre du haut, chaque page porte son titre. De haut en bas :

- le logo, la version et la cloche des notifications, puis **Rechercher…** (`Ctrl+K`) ;
- **Accueil**, **Découvrir**, **Calendrier** et **Demandes** (avec le nombre de demandes en attente) ;
- **Bibliothèque** : **Films** et **Séries**, une ligne par instance Radarr ou Sonarr, chacune avec son carré de couleur (un lien direct s'il n'y a qu'une instance) ;
- **Pipeline** : **Téléchargements** (la page qui rassemble tous les clients, avec le nombre de téléchargements actifs), **Indexeurs** (Prowlarr), **Sous-titres** (Bazarr) et **Activité** (Tautulli, Tracearr, avec le nombre de lectures en cours) ;
- la carte **Services** : combien de services répondent, un segment par service et le premier incident ; un clic liste chaque service, avec un lien vers **Paramètres → Services** pour les administrateurs ;
- votre compte, les boutons Paramètres et Déconnexion, puis le bouton **ⓘ**, qui ouvre la [page À propos](#page-a-propos), le bouton clair/sombre et le bouton qui replie le menu.

Un service ou une instance injoignable porte une pastille rouge à côté de son nom.

Le menu se replie en une colonne étroite d'icônes, avec le bouton de son pied ou la touche `[` : le nom de chaque entrée s'affiche au survol, les compteurs et les incidents deviennent une pastille sur l'icône, et **Films**, **Séries** ou **Activité** ouvrent leurs instances dans un petit menu. Chaque navigateur mémorise ce choix.

Les fenêtres à onglets (fiche d'un torrent, fiche d'un indexeur) gardent la même taille d'un onglet à l'autre : seul leur contenu défile. Derrière une fenêtre, la page est assombrie et légèrement floutée (sans flou quand le système demande de réduire la transparence).

## Accueil

**Accueil** regroupe cinq pages : **Tableau de bord**, **Découverte**, **Explorer**, **Watchlist** et **Calendrier**. Sur ordinateur, le menu latéral mène au tableau de bord, à la découverte et au calendrier, et la découverte, l'explorateur et la watchlist sont reliés par des onglets ; sur mobile, les cinq pages forment la barre du bas. Chaque page garde son adresse (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). La découverte, l'explorateur et la watchlist s'affichent quand TMDB est configuré, le calendrier quand Radarr ou Sonarr l'est ; la découverte (avec l'explorateur et la watchlist) et le calendrier peuvent être masqués dans **Paramètres → Affichage**. La page d'accueil choisie dans les paramètres (`/`, ouverte aussi par le logo) ne change pas.

## Sur mobile

L'interface s'adapte aux écrans étroits :

- **Barre du bas**, sur tous les écrans : **Accueil**, **Films** et **Séries** (la dernière instance consultée), **Calendrier** et **Plus**. Une entrée dont le service n'est pas configuré est masquée.
- Page **Plus** : votre compte (profil, notifications, déconnexion), la recherche globale, la carte **Services**, puis **Explorer** (Découvrir, Demandes), **Pipeline** (Téléchargements, Indexeurs, Sous-titres, Activité) et **Application** (Réglages, À propos, clair/sombre). Une page ouverte depuis Plus a un bouton retour à côté de son titre.
- **Titre et onglets de la page** : il n'y a plus de barre du haut ; chaque page affiche son titre, et un service à plusieurs pages (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) les présente en onglets sous le titre, qui défilent latéralement. L'action principale (ajouter un film, une série, un indexeur, un NZB) est un bouton flottant au-dessus de la barre du bas.
- **Paramètres** : sur la page **Paramètres**, les onglets portent ses groupes et la section affichée est nommée sous le titre. Sur les pages de paramètres d'un service, les onglets portent les groupes (profils, intégrations, général, système…) : un appui sur un groupe liste ses pages.
- **Onglet Serveur** (Radarr, Sonarr) : version du service, compteurs de la bibliothèque, autres pages de l'instance et commandes. La configuration des services s'ouvre depuis **Paramètres → Services**.
- **Recherche** : dans une bibliothèque, son champ de recherche est sous le titre ; la recherche globale est sur le tableau de bord (loupe) et sur la page **Plus**.
- **Appui long** sur un film, une série ou un torrent : il est sélectionné ; une barre en haut affiche le nombre d'éléments sélectionnés, « tout sélectionner » et la sortie de la sélection, les actions restent en bas. Un appui court ajoute ou retire ensuite un élément.
- **Tirer vers le bas** en haut d'une bibliothèque ou d'une liste de téléchargements l'actualise.
- **Fiche d'un film ou d'une série** : les recherches et l'actualisation restent dans la page, sous le bouton de suivi ; le bouton flottant modifie le film, et sur une série le bouton éclair regroupe le renommage, les fichiers et la modification.
- Les messages de confirmation s'affichent en haut de l'écran.

## Page À propos

La page **À propos** (`/a-propos`), ouverte à tous les comptes par le bouton **ⓘ** en bas du menu latéral (**À propos** dans la page **Plus** sur mobile), rassemble la version, le lien **Aide** (cette documentation, dans la langue de l'interface), le **Code source**, la **Licence** (AGPL-3.0-or-later), les mentions et crédits (Hubarr s'inspire de Prismarr) et les principales bibliothèques libres sur lesquelles Hubarr est construit. L'écran de connexion garde son propre lien **Code source**.

### Avis de nouvelle version

Les administrateurs voient en plus une carte **Mises à jour** sur la page À propos. Quand une nouvelle version de Hubarr est publiée, une pastille apparaît sur le bouton **ⓘ** (sur l'entrée **À propos** de la page **Plus** sur mobile), et la carte montre la nouvelle version, sa date de publication, ses notes de version et un lien vers la release sur GitHub ; la [notification](./notifications.md) **Nouvelle version de Hubarr** part une fois par version. Sinon, la carte indique si Hubarr est à jour ou pourquoi il n'est pas vérifié.

Hubarr lit la dernière release de son dépôt GitHub public avec les [mises à jour des services](./monitoring.md#versions-et-mises-a-jour), toutes les 6 heures, et seulement si **Vérifier les mises à jour sur GitHub** est coché (**Paramètres → Automatisations → Monitoring**) : décoché, Hubarr ne contacte jamais GitHub. Les préversions ne sont jamais proposées, et une version de développement ou une image construite en local n'est jamais vérifiée. La mise à jour reste entre vos mains : récupérez la nouvelle image (voir [Installation](./installation.md)).

## Se connecter

L'écran de connexion demande l'adresse e-mail et le mot de passe. Après **5 échecs en 15 minutes**, la connexion est bloquée pour ce compte et cette adresse IP jusqu'à la fin de la fenêtre. Après 10 tentatives sur le même compte, depuis n'importe quelle adresse, chaque nouvelle tentative attend un délai qui double (jusqu'à 1 minute), sauf depuis les adresses où le compte s'est connecté dans les 30 derniers jours (voir [Dépannage](./depannage.md)).

« Se souvenir de moi » garde la session ouverte 7 jours après la dernière visite, même après la fermeture du navigateur.

## Mot de passe oublié

Il n'y a pas de réinitialisation par e-mail. Depuis la machine qui héberge Hubarr :

```sh
docker exec -it hubarr hubarr user:reset-password admin@exemple.fr
```

La commande demande le nouveau mot de passe deux fois, sans l'afficher, puis ferme toutes les sessions du compte.
