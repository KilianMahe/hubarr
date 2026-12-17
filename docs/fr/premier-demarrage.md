# Premier démarrage

Au premier lancement, Hubarr ouvre son assistant d'installation : tant que le compte administrateur n'existe pas, toutes les pages y renvoient. L'assistant compte cinq étapes, affichées en haut de l'écran.

## 1. Bienvenue

L'écran d'accueil présente ce que couvre Hubarr : bibliothèques (Radarr, Sonarr, Lidarr, Chaptarr), découverte et demandes (TMDB, Seerr), téléchargements (clients torrent et Usenet, Gluetun), indexeurs et sous-titres (Prowlarr, Bazarr), activité (Plex, Emby, Jellyfin, Tautulli, Tracearr) et surveillance (disponibilité des services, TrueNAS, notifications, résumé de la semaine).

L'assistant s'ouvre dans la langue du navigateur quand Hubarr la prend en charge, en anglais sinon. Choisissez la langue de l'interface en haut à droite, chaque langue étant nommée dans sa propre langue : elle devient la langue par défaut de l'instance. Tant qu'aucune langue n'est choisie, chaque navigateur reçoit la sienne.

## 2. Compte administrateur

Renseignez une adresse e-mail, un nom d'affichage (facultatif) et un mot de passe d'au moins 8 caractères, à saisir deux fois. Le compte est créé, et vous êtes connecté aussitôt.

Dès lors, les deux premières étapes sont fermées définitivement : les suivantes sont des pages d'administration ordinaires.

## 3. Services

Connectez les services que vous utilisez : c'est la liste des services des [paramètres](./parametres.md), avec l'adresse et la clé de chaque service, un test de connexion avant l'enregistrement, et plusieurs instances pour Radarr, Sonarr et Lidarr. L'étape est facultative : **Passer cette étape** avance tant que rien n'est connecté, **Continuer** dès qu'un service l'est.

## 4. Préférences

Choisissez la page ouverte à l'arrivée, le fuseau horaire (celui du serveur par défaut) et les formats de date et d'heure ; un aperçu montre le résultat. Rien n'est enregistré si rien ne change. Le thème reste un choix de chaque navigateur (bouton en haut à droite), et le reste de l'affichage (menu, dock, rafraîchissements, disposition de l'accueil) se règle dans **Paramètres → Affichage**.

## 5. Terminé

Un récapitulatif liste les services connectés (avec le nombre d'instances quand il y en a plusieurs), puis **Aller à l'accueil** ou **Ouvrir les paramètres** (utilisateurs, notifications, sauvegarde…).

Les étapes **Services**, **Préférences** et **Terminé** restent accessibles aux administrateurs à `/setup/services`, `/setup/preferences` et `/setup/fin`.

## Menu latéral

Sur ordinateur, le menu latéral est toujours affiché ; il n'y a plus de barre du haut, chaque page porte son titre. De haut en bas :

- le logo et la version, puis côte à côte la loupe de la **recherche globale** (`Ctrl+K`) et la cloche des notifications ;
- **Accueil**, **Découvrir**, **Calendrier**, **Résumé de la semaine** et **Demandes** ;
- **Bibliothèque** (**Bibliothèques** quand elle regroupe plusieurs entrées) : **Films** et **Séries**, une ligne par instance Radarr ou Sonarr, chacune avec son carré de couleur (un lien direct s'il n'y a qu'une instance), **Musique**, **Livres** et **Maintenance** (administrateurs) ;
- **Pipeline** : **Téléchargements** (la page qui rassemble tous les clients), **Indexeurs** (Prowlarr), **Sous-titres** (Bazarr) et **Activité** (Tautulli, Tracearr, Plex, Emby, Jellyfin) ;
- **Infrastructure** : **TrueNAS** et **Services** (administrateurs : combien de services répondent, lien vers **Monitoring**) ;
- en bas, votre compte (avatar, nom et rôle), puis le bouton **Paramètres** (administrateurs) et le bouton clair/sombre.

L'entrée de la page affichée est mise en avant. Les compteurs sont dans une petite pastille à droite de leur entrée : demandes en attente, téléchargements actifs et débit de réception en direct (**↓ 22 Mo/s**), lectures en cours (avec un point vert), nombre de films ou de séries de chaque instance, et services qui répondent. Un service ou une instance injoignable, ou un compteur **Services** avec un incident, passe en rouge. Un service désactivé, ou décoché **Dans le menu** dans **Paramètres → Affichage**, n'apparaît pas.

Chaque compte peut aussi arranger son propre menu dans **Dans le menu** (**Profil → Préférences d'affichage**, ou **Personnaliser le menu** dans la page **Plus** sur mobile) : réordonner les sections **Bibliothèque**, **Pipeline** et **Infrastructure**, et les entrées dans chaque section (une entrée reste dans sa section), en glissant une ligne par sa poignée ou avec les boutons Monter/Descendre ; masquer une entrée ou une section entière avec son bouton en forme d'œil. **Accueil** reste toujours en tête. **Menu par défaut** rétablit l'ordre par défaut, tout affiché. Le choix suit le compte sur tous ses appareils et ne change rien pour les autres comptes. Il ne porte que sur les entrées que le compte voit : une entrée masquée dans **Paramètres → Affichage** ou que le compte ne peut pas lire ne revient jamais, et un service activé plus tard apparaît à sa place par défaut. La même disposition vaut pour le menu latéral sur ordinateur et pour la page **Plus** sur mobile.

Un clic sur votre compte ouvre son menu : **Mon profil**, **À propos** (la [page À propos](#page-a-propos), avec une pastille quand une nouvelle version est publiée), **Réduire la barre latérale** et **Se déconnecter**.

Le menu se replie en une colonne étroite d'icônes, depuis le menu du compte ou avec la touche `[` : le nom de chaque entrée s'affiche au survol, les compteurs et les incidents deviennent une pastille sur l'icône, et **Films**, **Séries** ou **Activité** ouvrent leurs instances dans un petit menu. Chaque navigateur mémorise ce choix. Dans une fenêtre de moins de 1280 px, le menu se replie de lui-même ; `[` le déplie pour la session sans changer le choix enregistré.

Les fenêtres à onglets (fiche d'un torrent, fiche d'un indexeur) gardent la même taille d'un onglet à l'autre : seul leur contenu défile. Derrière une fenêtre, la page est assombrie et légèrement floutée (sans flou quand le système demande de réduire la transparence).

## Accueil

**Accueil** regroupe cinq pages : **Tableau de bord**, **Découverte**, **Explorer**, **Watchlist** et **Calendrier**. Sur ordinateur, le menu latéral mène au tableau de bord, à la découverte et au calendrier, et la découverte, l'explorateur et la watchlist sont reliés par des onglets ; sur mobile, le tableau de bord et le calendrier sont dans le dock, et la découverte dans la page **Plus**. Chaque page garde son adresse (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). La découverte, l'explorateur et la watchlist s'affichent quand TMDB est configuré, le calendrier quand Radarr ou Sonarr l'est ; la découverte (avec l'explorateur et la watchlist) et le calendrier peuvent être masqués dans **Paramètres → Affichage**. La page d'accueil choisie dans les paramètres (`/`, ouverte aussi par le logo) ne change pas.

## Sur mobile

L'interface s'adapte aux écrans étroits :

- **Dock**, une barre flottante en bas de tous les écrans : jusqu'à quatre entrées épinglées, puis **Plus**. Par défaut **Accueil**, **Films** et **Séries** (la dernière instance consultée), **Calendrier** ; chaque compte choisit les siennes dans **Dans le dock** (**Profil → Préférences d'affichage**, aussi dans **Paramètres → Affichage** pour les administrateurs) : n'importe quelle entrée du menu, dans l'ordre voulu (glisser une ligne par sa poignée, ou boutons Monter/Descendre). Le choix suit le compte sur tous ses appareils. La page courante y est une pilule colorée avec son nom, les autres des icônes. Une entrée épinglée dont le service n'est pas configuré, ou masquée du menu, sort du dock mais reste épinglée, signalée **Indisponible**, jusqu'à ce qu'on la retire. Le dock s'efface pendant une sélection multiple et sur la fiche d'un film ou d'une série, qui a sa propre barre d'actions.
- Page **Plus** : notifications et recherche globale à côté du titre, une carte avec votre compte (profil, **Paramètres** pour les administrateurs, déconnexion), puis des cartes avec leurs compteurs : **Explorer** (Découvrir, Résumé de la semaine, Demandes), **Bibliothèques** (Films, Séries, Musique, Livres, une ligne par instance, et Maintenance pour les administrateurs), **Pipeline** (Téléchargements, Indexeurs, Sous-titres, Activité) et **Infrastructure** (TrueNAS, Services pour les administrateurs). Les administrateurs voient combien de services ne sont pas activés, avec **Gérer** qui mène à **Paramètres → Services**. En bas, **Application** (À propos, clair/sombre) et la version. Une page ouverte depuis Plus a un bouton retour à côté de son titre. Les cartes suivent votre menu (**Dans le menu**) : sections et entrées dans l'ordre choisi, sans celles masquées ; **Explorer** reprend la tête du menu (sans Accueil ni Calendrier, qui sont dans le dock). **Personnaliser le menu**, sous les cartes, ouvre la même fenêtre que le profil, en plein écran. Une entrée épinglée dans le dock y reste même si vous la masquez de votre menu.
- **Titre et onglets de la page** : il n'y a plus de barre du haut ; chaque page affiche son titre, et un service à plusieurs pages (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) les présente en onglets sous le titre, qui défilent latéralement. L'action principale (ajouter un film, une série, un indexeur, un NZB) est un bouton rond flottant au-dessus du dock.
- **Paramètres** : sur la page **Paramètres**, les onglets portent ses groupes et la section affichée est nommée sous le titre. Sur les pages de paramètres d'un service, les onglets portent les groupes (profils, intégrations, général, système…) : un appui sur un groupe liste ses pages.
- **Onglet Serveur** (Radarr, Sonarr) : version du service, compteurs de la bibliothèque, autres pages de l'instance et commandes. La configuration des services s'ouvre depuis **Paramètres → Services**.
- **Recherche** : dans une bibliothèque, son champ de recherche est sous le titre ; la recherche globale est sur le tableau de bord (loupe) et sur la page **Plus**.
- **Appui long** sur un film, une série ou un torrent : il est sélectionné ; une barre en haut affiche le nombre d'éléments sélectionnés, « tout sélectionner » et la sortie de la sélection, les actions restent en bas. Un appui court ajoute ou retire ensuite un élément.
- **Tirer vers le bas** en haut d'une bibliothèque ou d'une liste de téléchargements l'actualise.
- **Fiche d'un film ou d'une série** : les recherches et l'actualisation restent dans la page, sous le bouton de suivi ; le bouton flottant modifie le film, et sur une série le bouton éclair regroupe le renommage, les fichiers et la modification.
- Les messages de confirmation s'affichent en haut de l'écran.

## Page À propos

La page **À propos** (`/a-propos`), ouverte à tous les comptes par **À propos** dans le menu du compte, en bas du menu latéral (**À propos** dans la page **Plus** sur mobile), rassemble la version, le lien **Aide** (cette documentation, dans la langue de l'interface), le **Code source**, la **Licence** (AGPL-3.0-or-later), les mentions et crédits (Hubarr s'inspire de Prismarr) et les principales bibliothèques libres sur lesquelles Hubarr est construit. L'écran de connexion garde son propre lien **Code source**.

### Avis de nouvelle version

Les administrateurs voient en plus une carte **Mises à jour** sur la page À propos. Quand une nouvelle version de Hubarr est publiée, une pastille apparaît sur votre compte en bas du menu latéral et sur **À propos** dans son menu (sur l'entrée **À propos** de la page **Plus** sur mobile), et la carte montre la nouvelle version, sa date de publication, ses notes de version et un lien vers la release sur GitHub ; la [notification](./notifications.md) **Nouvelle version de Hubarr** part une fois par version. Sinon, la carte indique si Hubarr est à jour ou pourquoi il n'est pas vérifié.

Hubarr lit la dernière release de son dépôt GitHub public avec les [mises à jour des services](./monitoring.md#versions-et-mises-a-jour), toutes les 6 heures, et seulement si **Vérifier les mises à jour sur GitHub** est coché (**Paramètres → Automatisations → Monitoring**) : décoché, Hubarr ne contacte jamais GitHub. Les préversions ne sont jamais proposées, et une version de développement ou une image construite en local n'est jamais vérifiée. La mise à jour reste entre vos mains : récupérez la nouvelle image (voir [Installation](./installation.md)).

## Se connecter

L'écran de connexion, comme l'assistant d'installation, est une carte centrée sur le dégradé indigo de la salutation de l'accueil, avec le bouton clair/sombre en haut à droite, la licence et le lien **Code source** en dessous. Il demande l'adresse e-mail et le mot de passe. Après **5 échecs en 15 minutes**, la connexion est bloquée pour ce compte et cette adresse IP jusqu'à la fin de la fenêtre. Après 10 tentatives sur le même compte, depuis n'importe quelle adresse, chaque nouvelle tentative attend un délai qui double (jusqu'à 1 minute), sauf depuis les adresses où le compte s'est connecté dans les 30 derniers jours (voir [Dépannage](./depannage.md)).

« Se souvenir de moi » garde la session ouverte 7 jours après la dernière visite, même après la fermeture du navigateur.

## Mot de passe oublié

Il n'y a pas de réinitialisation par e-mail. Depuis la machine qui héberge Hubarr :

```sh
docker exec -it hubarr hubarr user:reset-password admin@exemple.fr
```

La commande demande le nouveau mot de passe deux fois, sans l'afficher, puis ferme toutes les sessions du compte.
