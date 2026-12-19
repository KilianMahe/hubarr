# Présentation fonctionnelle

Cette page décrit **ce que fait Hubarr** : à qui il s'adresse, les notions qu'il manipule, ce que chaque module permet et les règles qui encadrent son usage. Pour l'installation, voir [Installation](./installation.md) ; pour le fonctionnement interne, voir [Architecture technique](./architecture.md).

## En une phrase

Hubarr est une **application web self-hosted** qui réunit, derrière une seule interface et une seule connexion, les outils d'une stack média domestique : gestion des bibliothèques de films et de séries, indexeurs, sous-titres, clients de téléchargement, demandes, statistiques de lecture et découverte de nouveaux titres.

## Le problème qu'il résout

Une stack média typique compte une dizaine de services (Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, SABnzbd, Seerr, Tautulli…), chacun avec son interface, son mot de passe, son port et sa logique de navigation. Suivre un film « de la demande au visionnage » oblige à passer de l'un à l'autre, et la plupart de ces interfaces se prêtent mal à un téléphone.

Hubarr ne remplace aucun de ces services : il les **pilote** par leurs API. Il apporte :

- **un point d'entrée unique**, une seule session, la même navigation partout ;
- **une vue transversale** : tableau de bord, calendrier, recherche globale et santé des services agrègent toutes les sources ;
- **une interface pensée pour le mobile**, installable comme une application (PWA) ;
- **la sécurité de l'exposition** : le navigateur ne parle qu'à Hubarr, jamais directement aux services, dont les adresses et les clés restent côté serveur.

## Fonctionnalités en bref

<!-- Même liste que la section « Fonctionnalités » de README.fr.md : garder les deux à jour ensemble. -->

- **Bibliothèques** : plusieurs instances Radarr et Sonarr, grille, liste ou tableau avec filtres et actions groupées, fiches avec fichiers, historique et recherche interactive de releases, ajout rapide depuis n'importe quel écran ; une page **Musique** pour Lidarr (artistes, albums, pistes, sorties) ; une page **Livres** pour Chaptarr (livres et livres audio, auteurs, sorties) ; administration complète de Radarr, Sonarr et Prowlarr, sous-titres Bazarr. → [Administration Radarr/Sonarr](./administration-arr.md), [Lidarr](./lidarr.md), [Chaptarr](./chaptarr.md)
- **Découverte et recherche** : tendances TMDB, collections et personnes avec l'état de chaque titre dans vos bibliothèques, watchlist partagée, calendrier de toutes les instances avec flux iCal, recherche globale (`Ctrl+K`). → [Découverte](./decouverte.md), [Calendrier](./calendrier.md)
- **Demandes** : approuver ou refuser les demandes Seerr et gérer ses utilisateurs ; un niveau d'accès **Demande** permet à un compte de demander films et séries depuis la découverte. → [Seerr](./seerr.md)
- **Téléchargements** : une seule liste pour tous les clients torrent et Usenet, fiches détaillées, actions groupées, limites de vitesse, état du VPN ; téléchargements bloqués détectés, et ceux que Radarr ou Sonarr n'ont pas su importer importés automatiquement. → [Téléchargements bloqués](./telechargements-bloques.md), [Import automatique](./import-automatique.md)
- **Activité et statistiques** : une page Activité qui fusionne lectures en cours et historique de Plex, Emby, Jellyfin, Tautulli et Tracearr (une lecture vue par plusieurs d'entre eux ne compte qu'une fois), filtre par serveur, synthèses de visionnage (spectateurs, titres et clients les plus actifs), reprise de lecture et épisodes suivants ; les choix d'audio et de sous-titres suivent chaque utilisateur Plex d'un épisode à l'autre ; alertes quand les lectures transcodent trop ou consomment trop de bande passante. → [Activité](./activite.md), [Plex](./plex.md), [Langues automatiques](./langues-automatiques.md), [Alertes de lecture](./alertes-de-lecture.md)
- **Entretien des bibliothèques** : suggestions de nettoyage (titres que personne ne regarde, ou que tout le monde a vus, triés par la place libérée) et fichiers orphelins sur le disque. → [Nettoyage](./nettoyage.md), [Fichiers orphelins](./fichiers-orphelins.md)
- **Monitoring et notifications** : état, latence et disponibilité de chaque service, widgets TrueNAS, alertes par ntfy, Discord, Pushover, webhook signé ou notifications du navigateur. → [Monitoring](./monitoring.md), [Notifications](./notifications.md)
- **Accueil** : chaque compte dispose ses propres widgets (sorties, files d'attente, demandes, activité, débit, raccourcis…) sur une grille, sous une liste **À faire** de ce qui demande votre attention. → [Tableau de bord](./tableau-de-bord.md)
- **Utilisateurs et accès** : administrateurs et utilisateurs, accès en lecture, demande ou écriture par service et par instance, connexion avec Plex et import des utilisateurs Plex, journal d'activité. → [Utilisateurs et accès](./utilisateurs.md)
- **Mobile et PWA** : interface pensée pour le mobile, installable comme une application, dock flottant, appui long pour sélectionner, tirer pour actualiser ; thèmes sombre et clair, français, anglais, espagnol, allemand, italien et portugais européen. → [Application mobile](./application-mobile.md)

## Utilisateurs et rôles

| Rôle               | Qui                                 | Ce qu'il peut faire                                                                                                                                     |
| ------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrateur** | Créé par l'assistant d'installation | Tout : configuration des services, paramètres, administration de Radarr/Sonarr/Prowlarr/Bazarr/Seerr, clients de téléchargement, ajouts et suppressions |
| **Utilisateur**    | Créé par un administrateur          | Les services que l'administrateur lui ouvre, en lecture seule, en demande (Seerr) ou en lecture et écriture, par service et par instance Radarr/Sonarr  |

Les comptes et leurs accès se gèrent dans **Paramètres → Utilisateurs** ([Utilisateurs et accès](./utilisateurs.md)). Chaque compte gère son **profil** (nom affiché, e-mail, mot de passe, avatar) et ses **préférences d'affichage** : la vue d'ouverture des bibliothèques Radarr et Sonarr et des pages de livres (Chaptarr, BookOrbit, Audiobookshelf, Audible), la vue et le filtre de la liste des torrents, le tri de la page Téléchargements, le **rafraîchissement** et les entrées du **dock** mobile. Ces préférences suivent le compte sur tous ses appareils.

Le **rafraîchissement** règle la fréquence de relecture des données en direct de chaque page :

| Cadence     | Vitesses et files | Système (TrueNAS) | Lectures en cours | Monitoring et santé |
| ----------- | ----------------- | ----------------- | ----------------- | ------------------- |
| **Économe** | toutes les 9 s    | toutes les 30 s   | toutes les 30 s   | toutes les 90 s     |
| **Normal**  | toutes les 3 s    | toutes les 10 s   | toutes les 10 s   | toutes les 30 s     |
| **Rapide**  | chaque seconde    | toutes les 2 s    | toutes les 5 s    | toutes les 15 s     |

Ce sont les valeurs des pages principales (liste des torrents, page TrueNAS, page Activité, page Monitoring) : chaque relecture d'une famille suit la même règle (Économe : trois fois moins souvent ; Rapide : jusqu'au plancher de la famille). Plusieurs onglets ou comptes en **Rapide** ne font jamais appeler un service par Hubarr plus d'une fois par seconde pour la même donnée. Un onglet caché plus de 15 secondes ne relit plus rien jusqu'à son retour.

## Notions clés

| Notion                       | Définition                                                                                                                                                                                                                                                      |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Service**                  | Une application tierce que Hubarr pilote (17 au total, voir ci-dessous). Un service est _configuré_ (URL et identifiants enregistrés), _activé_ ou non, et _visible dans le menu_ ou non.                                                                       |
| **Instance**                 | Une installation d'un service. Radarr, Sonarr et Lidarr acceptent **plusieurs instances** (par exemple « Films » et « Films 4K ») ; l'une est l'instance _par défaut_. Chaque instance a un **slug** qui apparaît dans les adresses (`/medias/films-4k/films`). |
| **Bibliothèque**             | L'ensemble des films (Radarr) ou des séries (Sonarr) d'une instance, avec leur état : suivi, téléchargé, manquant, sous le seuil de qualité.                                                                                                                    |
| **File d'attente**           | Les téléchargements en cours vus par Radarr ou Sonarr, avec leurs problèmes éventuels (import bloqué, échec).                                                                                                                                                   |
| **Release**                  | Une version téléchargeable d'un film ou d'un épisode, trouvée par les indexeurs, que l'on peut récupérer (_grab_) manuellement.                                                                                                                                 |
| **Indexeur**                 | Une source de releases, gérée par Prowlarr et synchronisée vers Radarr et Sonarr.                                                                                                                                                                               |
| **Client de téléchargement** | qBittorrent, Transmission, Deluge (torrent) ou SABnzbd, NZBGet (Usenet).                                                                                                                                                                                        |
| **Demande**                  | Une demande de film ou de série faite dans Seerr par un utilisateur du serveur multimédia, à approuver ou refuser.                                                                                                                                              |
| **Watchlist**                | Une liste de titres TMDB à garder en tête, commune à l'installation, avec des notes.                                                                                                                                                                            |
| **Santé**                    | L'état de joignabilité de chaque service et instance, vérifié en continu.                                                                                                                                                                                       |

## Services pris en charge

| Famille                | Services                                                              | Rôle dans Hubarr                                                                          |
| ---------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Bibliothèques          | **Radarr**, **Sonarr** (multi-instances)                              | Films et séries : parcourir, ajouter, suivre, rechercher, gérer les fichiers, administrer |
| Indexeurs              | **Prowlarr**                                                          | Indexeurs, recherche manuelle, applications, système                                      |
| Sous-titres            | **Bazarr**                                                            | Sous-titres manquants, recherche manuelle et automatique, historique                      |
| Téléchargement torrent | **qBittorrent**, **Transmission**, **Deluge**, plus **Gluetun** (VPN) | Liste, détail, actions groupées, ajout, limites, état du VPN                              |
| Téléchargement Usenet  | **SABnzbd**, **NZBGet**                                               | File, historique, pause et reprise, limite de vitesse, ajout de NZB                       |
| Demandes               | **Seerr** (Jellyseerr / Overseerr)                                    | Demandes, utilisateurs, réglages                                                          |
| Activité               | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex**   | Lectures en cours, historique, statistiques, graphiques                                   |
| Métadonnées            | **TMDB**                                                              | Découverte, fiches, tendances, recommandations, watchlist                                 |
| Infrastructure         | **TrueNAS**                                                           | Processeur, mémoire, réseau et pools ZFS, monitoring                                      |

## Les modules

### Tableau de bord

Page d'accueil par défaut. Un bandeau (salutation, mise en avant d'un titre), des compteurs, puis des sections indépendantes : prochaines sorties sur 7 jours, files d'attente, demandes en attente, santé des services, activité de lecture, transferts, watchlist, tendances, derniers ajouts. Chaque section se charge seule : un service en panne n'empêche pas les autres de s'afficher. Chaque compte dispose sa propre page d'accueil en widgets (position, taille, visibilité). Détails : [Tableau de bord](./tableau-de-bord.md).

### Films et séries

Pour chaque instance Radarr ou Sonarr : bibliothèque filtrable et triable (grille, liste, tableau), fiche détaillée (fichiers, historique, distribution, épisodes par saison pour les séries), recherche interactive de releases, actions groupées (suivi, profil de qualité, étiquettes, suppression), pages annexes (file d'attente, historique, manquants, seuil de qualité, blocklist, collections, calendrier). Un administrateur ajoute un titre depuis n'importe quel écran (ajout rapide). L'administration complète de Radarr et Sonarr (profils, formats personnalisés, indexeurs, clients, listes, notifications, nommage, tâches, journaux, sauvegardes…) est intégrée : voir [Administration Radarr/Sonarr](./administration-arr.md). Pour les administrateurs, la page **Nettoyage** propose les titres à retirer : pas regardés depuis des mois, ou vus par tous les comptes choisis, d'après Plex et Tracearr, triés par place libérée (voir [Suggestions de nettoyage](./nettoyage.md)). La page **Fichiers orphelins** liste les fichiers des dossiers racines qu'aucune application n'utilise (vidéos non suivies, vidéos absentes de Plex ou d'Emby, annexes isolées, dossiers vides), avec import et rafraîchissement du serveur média (voir [Fichiers orphelins](./fichiers-orphelins.md)).

### Téléchargements

La page **Téléchargements** (`/telechargements`) rassemble tous les clients dans une seule liste, au gabarit de la page d'un client : une carte de statistiques en tête avec les débits de réception et d'envoi, l'espace libre (avec une jauge de la capacité du disque quand Radarr ou Sonarr voient le disque du dossier de téléchargement), le ratio, le VPN et **Limite de vitesse**, puis des filtres par client (masqué quand un seul client est configuré), état (dont **Actifs** : ce qui envoie ou reçoit) et catégorie, tous avec compteurs, dans un panneau à gauche à partir de 1600 px de large ou en puces en dessous, et un tri (actifs d'abord, ajout récent, nom, progression, taille, débits, fin la plus proche), puis un tableau (une carte par élément sur mobile) avec le nom de la release, l'état, le client, la progression, la taille, les débits, la fin estimée et la date d'ajout (torrents et SABnzbd ; NZBGet ne la donne pas), un bouton pause ou reprise par ligne et, pour un téléchargement récupéré par Radarr ou Sonarr (torrent, ou élément SABnzbd), un bouton qui ouvre la page de la release sur son indexeur dans un nouvel onglet (l'_URL d'informations_ de Radarr et Sonarr, aussi en **Lecture**). Le filtre d'état et le tri partent des choix de votre **profil** (filtre d'état des torrents, tri des téléchargements). Un clic sur un torrent ouvre sa fiche (fichiers, trackers, pairs, actions, suppression) ; sur mobile, il ouvre d'abord un écran de détail : nom, progression en grand avec l'état, débits et fin estimée, film ou série lié (catégorie Radarr ou Sonarr), taille, seeds et pairs, ratio, catégorie, date d'ajout et dossier, avec une barre en bas pour mettre en pause ou reprendre, forcer le démarrage (qBittorrent), ouvrir la fiche complète et supprimer ; **Ajouter** (bouton flottant au-dessus du dock sur mobile, avec le choix du client s'il y en a plusieurs) et **Limite de vitesse** ouvrent les mêmes fenêtres que la page du client, pour le client filtré ou celui choisi dans un menu (**Ajouter** couvre aussi SABnzbd et NZBGet : liens NZB et fichiers `.nzb`, avec une catégorie) ; un élément Usenet ouvre sa fiche (état, tailles, progression, débit, fin, motif d'échec) avec **Supprimer** ; à l'ajout, le dossier de destination est proposé comme dans l'interface web du client (son dossier par défaut, ou celui de la catégorie choisie). **Tout mettre en pause** et **Tout reprendre** agissent sur le client filtré, ou sur tous les clients. Chaque client garde sa page, avec une vue pour les trois clients torrent et une pour les deux clients Usenet : compteurs par état, vitesses, liste paginée et filtrée côté serveur, sélection multiple, actions groupées, fiche détaillée (fichiers, trackers, pairs), ajout par lien ou fichier, limites de vitesse. Le nom d'un torrent lié à un film ou une série renvoie vers sa fiche. La carte VPN (Gluetun) affiche l'IP publique et le port transféré. Sur toutes les pages, l'entrée **Téléchargements** du menu latéral affiche en vert le débit de réception total de tous les clients pendant un téléchargement, poussé par le flux temps réel (sans requête supplémentaire).

### Indexeurs et sous-titres

Prowlarr : liste des indexeurs avec statistiques, tests, actions groupées, recherche manuelle et récupération d'une release, applications et paramètres. Bazarr : sous-titres manquants, recherche par fournisseur, téléchargement, historique.

### Demandes

Seerr : liste des demandes avec approbation, refus, relance et suppression ; gestion des utilisateurs (permissions, quotas, import) ; réglages du service.

### Activité

Une page pour Tautulli, Tracearr, Emby, Jellyfin et Plex : lectures en cours (qualité, transcodage, débit), historique et statistiques recalculés sur toutes les sources, une lecture vue par plusieurs sources comptée une fois, filtre par serveur ; puis les onglets propres à chaque application (votre suivi de lecture, utilisateurs, comparaison, statistiques détaillées de Tautulli). Voir [Activité](./activite.md).

### Découverte, calendrier et recherche

- **Découverte** (TMDB) : sections thématiques, filtres, fiches, collections, personnes, et pour chaque titre son état dans vos bibliothèques. **Watchlist** commune avec notes.
- **Calendrier** : sorties de films et diffusions d'épisodes de toutes les instances, vues mois, semaine et liste, et flux iCal à importer dans un agenda.
- **Recherche globale** (`Ctrl+K`) : vos bibliothèques de films, séries, musique et livres d'abord, tolérante aux fautes, avec filtres de type, d'état et d'année, puis TMDB, avec historique des recherches.

### Paramètres

Réservés à l'administrateur : connexion et test des services, instances Radarr/Sonarr, préférences d'affichage (page d'accueil, formats, fuseau), mise en page du tableau de bord, langues des services, export et import de la configuration. Détails : [Paramètres](./parametres.md).

## Parcours types

**Ajouter un film demandé.** Une demande arrive dans Seerr → elle apparaît dans _Demandes en attente_ du tableau de bord → l'administrateur l'approuve → Seerr la transmet à Radarr → le téléchargement apparaît dans la _file d'attente_ et dans la vue du client → une fois importé, le film rejoint _Derniers ajouts_ et la bibliothèque.

**Remplacer une mauvaise version.** Fiche du film → _Recherche interactive_ → choix d'une release (qualité, taille, indexeur, score) → _Récupérer_ → suivi dans la file d'attente ; l'ancienne release peut être ajoutée à la blocklist.

**Diagnostiquer une panne.** L'icône de santé passe à l'orange → le menu indique le service injoignable → sa page affiche un bandeau avec la cause (délai dépassé, identifiants refusés…) et un bouton _Réessayer_ ; le test de connexion des paramètres précise le diagnostic.

## Règles de gestion

- **Installation** : tant que le premier administrateur n'existe pas, toutes les pages renvoient vers l'assistant. Une fois le compte créé, il guide l'administrateur dans la connexion des services et les premières préférences, puis ses premières étapes se ferment définitivement.
- **Connexion** : 5 échecs en 15 minutes bloquent la connexion pour ce compte et cette adresse IP jusqu'à la fin de la fenêtre ; après 10 tentatives sur un compte depuis n'importe où, chaque tentative attend un délai qui double, sauf depuis les adresses où il s'est connecté récemment. Une session dure 7 jours après la dernière visite.
- **Mot de passe** : au moins 8 caractères. Pas de réinitialisation par e-mail : une commande en ligne de commande s'en charge, et ferme toutes les sessions du compte.
- **Secrets** : une clé d'API ou un mot de passe enregistré n'est jamais renvoyé au navigateur ; un champ laissé vide conserve la valeur existante.
- **Adresses des services** : les schémas autres que `http`/`https` et les adresses de lien local (métadonnées des clouds) sont refusés ; les adresses du réseau local sont acceptées.
- **Services indisponibles** : un service non configuré ou désactivé disparaît du menu et sa page renvoie vers les paramètres ; un service injoignable affiche un bandeau, sans bloquer le reste de l'application.
- **Mutations** : toute action qui modifie un état (ajout, suppression, approbation…) exige une session valide et un jeton anti-CSRF.
- **Données** : Hubarr ne stocke que sa propre configuration, ses comptes et la watchlist, plus une copie des historiques de lecture de Plex, Tautulli et Tracearr (365 jours), pour ne redemander que les lectures récentes. Les bibliothèques, files et autres historiques restent dans les services et sont relus (avec un cache court) à chaque consultation.

## Langues, thème et accessibilité

L'interface est disponible en **français**, en **anglais**, en **espagnol**, en **allemand**, en **italien** et en **portugais européen**. Hubarr a un thème unique, sombre par défaut, avec une variante claire : **Paramètres → Affichage** (administrateurs) propose **Clair**, **Sombre** ou **Auto** (suit le système), le bouton clair/sombre du bas du menu latéral (de la page **Plus** sur mobile) passe de l'une à l'autre, et le choix est mémorisé par chaque navigateur. Chaque service est repéré par un petit carré de couleur devant son nom. L'interface utilise Sora pour les titres et DM Sans pour le texte et les chiffres, avec JetBrains Mono seulement pour le code (journaux, chemins), toutes servies par Hubarr lui-même. L'interface se manipule au clavier et respecte les contrastes recommandés.

## Origine

Hubarr s'inspire de [Prismarr](https://github.com/Shoshuo/Prismarr), dont il reprend et adapte certains éléments. Il est distribué sous licence AGPL-3.0-or-later ; voir le fichier `NOTICE.md` du dépôt.

Ce qui distingue Hubarr de Prismarr et de StreamForge, un autre projet du même genre : voir le [comparatif](./comparatif.md).
