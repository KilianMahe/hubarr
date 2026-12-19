# Activité

La page **Activité** (`/activite`) réunit tout ce que rapportent vos serveurs multimédias : [Tracearr](./tracearr.md), [Tautulli](./tautulli.md), [Plex](./plex.md), [Emby](./emby.md) et [Jellyfin](./jellyfin.md). Elle a une seule entrée dans le menu, le dock et la page **Plus**, affichée dès que l'un de ces services est configuré et affiché dans le menu. Son compteur indique les lectures en cours. Elle montre aussi vos statistiques de lecture sur [BookOrbit](./bookorbit.md#statistiques-de-lecture) et vos statistiques d'écoute sur [Audiobookshelf](./audiobookshelf.md#statistiques-d-ecoute), dans ses onglets **Mon BookOrbit** et **Mon Audiobookshelf**.

## Une page, des données fusionnées

La page a des onglets, en haut sur ordinateur et en rangée sous le titre sur téléphone. Quatre d'entre eux fusionnent toutes les sources que votre compte peut lire :

- **Résumé** (`/activite`) : six tuiles (lectures, temps de visionnage et spectateurs du jour, lectures et spectateurs des 30 derniers jours, puis les alertes Tracearr des 7 derniers jours, ou les lectures en cours sans Tracearr), les lectures en cours avec **Tout voir**, le résumé du visionnage sur une **semaine**, un **mois** ou une **année** (temps de visionnage, lectures, spectateurs, part transcodée, spectateurs, films, séries et clients les plus actifs) et les dernières lectures avec **Tout voir**.
- **En cours** (`/activite/en-cours`) : une carte par lecture, relue toutes les 10 secondes, puis les derniers ajouts de chaque serveur multimédia (et les bibliothèques de Plex).
- **Statistiques** (`/activite/statistiques`) : sur une semaine, un mois ou une année, pour tous les spectateurs ou l'un d'eux. Six tuiles (lectures, temps de visionnage, spectateurs, part transcodée, pic de lectures simultanées, jour le plus chargé), puis les lectures par jour (par semaine sur une année), par heure, par jour de la semaine, par plateforme, le pic quotidien de lectures simultanées, les lectures par spectateur, la répartition Direct Play, Direct Stream et transcodage, et les classements des spectateurs, films, séries et clients.
- **Historique** (`/activite/historique`) : toutes les lectures, les plus récentes d'abord, 25 à la fois avec **Charger plus**. Une lecture ouvre son détail : spectateur (lien vers sa fiche Tracearr quand Tracearr le connaît), sources, serveur, lecteur et appareil, début et fin, temps vu sur la durée, progression, **Vu**, qualité, mode de lecture et débit quand une source les donne ; **Voir la fiche** ouvre son aperçu.

Les autres onglets appartiennent à une application et n'apparaissent que si elle est là. **Mon Plex**, **Mon Emby**, **Mon Jellyfin**, **Mon BookOrbit** et **Mon Audiobookshelf** viennent juste après **En cours**, les autres après **Historique** :

- **Mon Plex**, **Mon Emby**, **Mon Jellyfin** : votre propre suivi de lecture sur chaque serveur (voir [Plex](./plex.md#mon-plex)).
- **Mon BookOrbit** (`/activite/mon-bookorbit`) : vos statistiques de lecture sur BookOrbit, du moment et sur les 12 derniers mois ou l'année de votre choix, vos livres en cours, la suite de vos séries et votre historique de lecture, lues avec la clé d'API personnelle de votre profil (voir [BookOrbit](./bookorbit.md#statistiques-de-lecture)). Quand c'est le seul onglet, la page l'affiche seul.
- **Mon Audiobookshelf** (`/activite/mon-audiobookshelf`) : vos statistiques d'écoute sur Audiobookshelf, du moment et sur les 12 derniers mois ou l'année de votre choix, vos livres en cours et les livres que vous avez terminés, lues avec la clé d'API personnelle de votre profil (voir [Audiobookshelf](./audiobookshelf.md#statistiques-d-ecoute)). Quand c'est le seul onglet, la page l'affiche seul.
- **Utilisateurs** : les utilisateurs de Tracearr, avec leur fiche, puis le suivi de lecture de chaque utilisateur de Plex, d'Emby et de Jellyfin, pour les comptes qui ont l'**Écriture** sur cette source.
- **Comparaison** : la comparaison des utilisateurs de Tracearr (voir [Tracearr](./tracearr.md#comparaison)).
- **Tautulli** : les statistiques détaillées, graphiques, historique, bibliothèques et utilisateurs de Tautulli (voir [Tautulli](./tautulli.md#l-onglet-tautulli)).

## Filtre par serveur

Quand les sources connaissent plus d'un serveur, un sélecteur **Tous · Plex · Emby…** en haut à droite (sous le titre sur téléphone) limite les quatre onglets fusionnés à un serveur ; le choix vous suit d'un onglet à l'autre. Les serveurs sont reconnus par leur nom : le serveur que Tracearr nomme « Salon » et le serveur Plex nommé « Salon » sont le même.

## Fusion des lectures

Une même lecture est souvent rapportée plusieurs fois : Tracearr, Tautulli et Plex voient tous un film regardé sur Plex. Hubarr ne la montre qu'une fois, avec chaque source qui l'a vue en pastille (et **3 sources** sur la ligne). Deux lectures sont la même quand :

- elles portent sur le même titre (film, ou série et épisode) ;
- elles viennent du même serveur, quand les deux sources le nomment ;
- leurs plages horaires se chevauchent, à 10 minutes près (Plex ne date que la fin d'une lecture : son début est estimé par la durée du titre) ;
- le spectateur a le même nom (sans tenir compte de la casse) ; quand les noms diffèrent, les lectures ne sont fusionnées que s'il n'y a pas d'autre candidate.

Deux lectures d'une même source ne sont jamais fusionnées. La lecture fusionnée prend chaque information de la source la plus riche : Tracearr, puis Tautulli, puis Plex, puis Emby et Jellyfin.

Les lectures en cours sont fusionnées de la même façon. Seul Tracearr sait **arrêter une lecture** : le bouton apparaît, pour les comptes qui ont l'écriture sur Tracearr, sur une lecture que Tracearr voit.

## Profondeur et fraîcheur

Statistiques, résumé et historique sont calculés par Hubarr sur l'historique de chaque source des **365 derniers jours**, dans la limite des **5 000 dernières lectures par source** (la page le signale quand une source en a davantage). L'historique de chaque source est recopié dans la base de Hubarr : la première visite lit toute la période, puis seules les lectures depuis la plus récente sont redemandées (au plus une fois par minute), et chaque source est relue en entier une fois par jour en tâche de fond pour retirer les lectures qu'on y a supprimées. L'historique fusionné est gardé une minute. Une source qui ne répond pas garde sa dernière copie ; une source qui n'a jamais répondu est écartée jusqu'à la lecture suivante, la page la nomme, et ses lectures manquent entre-temps. Jours et heures suivent le fuseau du serveur Hubarr (`TZ`).

Emby et Jellyfin ne gardent pas d'historique de lecture sans greffon : ils alimentent les lectures en cours, pas les statistiques.

## Droits

Chaque onglet n'utilise que les sources que le compte peut lire. Un compte au niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) sur Plex, Emby ou Jellyfin n'a que son onglet **Mon Plex**, **Mon Emby** ou **Mon Jellyfin**, quels que soient ses droits sur Tracearr et Tautulli, qui observent ces serveurs ; les autres onglets le ramènent au premier qu'il peut ouvrir. **Utilisateurs** et les fiches utilisateur demandent l'**Écriture** : sur Tracearr pour les fiches Tracearr, sur Plex, Emby ou Jellyfin pour le suivi des utilisateurs de ce serveur ; les liens vers une fiche (statistiques, résumé, comparaison, détail d'une lecture) n'apparaissent qu'avec ce droit. **Comparaison** demande seulement la lecture de Tracearr. **Mon BookOrbit** demande au moins le niveau d'accès **Personnel** sur BookOrbit et une clé BookOrbit personnelle enregistrée dans le profil. De même, **Mon Audiobookshelf** demande au moins le niveau d'accès **Personnel** sur Audiobookshelf et une clé Audiobookshelf personnelle.

## Anciennes adresses

Les anciennes pages de chaque service mènent à l'onglet équivalent : `/tracearr…`, `/tautulli…`, `/plex…`, `/emby…`, `/jellyfin…` (y compris `…/moi` et `…/suivi`) ; les favoris restent valables.
