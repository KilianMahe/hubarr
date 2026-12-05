# Connecter Tracearr

[Tracearr](https://github.com/connorgallopo/Tracearr) suit l'activité de vos serveurs Plex, Jellyfin ou Emby. Hubarr en affiche les lectures en cours, les statistiques, les graphiques, l'historique et les utilisateurs, et compare les utilisateurs. La page est ouverte à tous les utilisateurs de Hubarr.

## Configurer le service

1. Dans Tracearr, créez une **clé d'API publique** (elle commence par `trr_pub_`).
2. Dans Hubarr, ouvrez **Paramètres → Services → Tracearr**, renseignez l'**URL** (par exemple `http://tracearr:3000`) et la clé.
3. **Tester** vérifie la connexion ; enregistrez.

## La page

La page s'intitule **Activité** ; quand Tautulli ou Emby est aussi configuré, un sélecteur **Tautulli · Tracearr · Emby** (selon les services configurés) en haut à droite (sous le titre sur mobile) passe d'une source à l'autre. Un onglet par partie, en haut sur ordinateur et dans la barre du bas sur mobile : **Résumé** (`/tracearr` : compteurs, lectures en cours en lignes, résumé du visionnage, cinq dernières lectures), **En cours**, **Statistiques**, **Historique**, **Utilisateurs** et **Comparaison** (sur mobile, l'onglet **Utilisateurs** ouvre un menu avec la liste et la comparaison).

- **En cours** : une carte par lecture, avec le nom du serveur, relue toutes les 10 secondes. Toucher une lecture ouvre son détail : média, utilisateur et serveur, lecteur et appareil, réseau, qualité, décision de flux et codecs par piste, plage dynamique, débit et progression ; **Voir la fiche** ouvre l'aperçu du titre quand Tracearr le connaît. Les administrateurs disposent aussi de **Arrêter la lecture** : après confirmation, Tracearr interrompt le flux et peut afficher au spectateur un message facultatif (200 caractères au plus).
- **Visionnage** (onglet Résumé), sur **7**, **30** ou **90 jours**, le même bloc que sur la page Tautulli : temps de visionnage, lectures, spectateurs distincts et part des lectures transcodées (parmi celles dont Tracearr connaît le mode de lecture), puis les cinq premiers spectateurs (un nom ouvre sa fiche), films les plus vus, séries les plus vues et clients (plateformes). Comme la comparaison, il est calculé sur l'historique, au plus les 5 000 dernières lectures de la période (la page le signale s'il y en a davantage), et gardé 10 minutes.
- **Statistiques** : lectures et heures regardées aujourd'hui, utilisateurs actifs, lectures sur 30 jours, utilisateurs, violations sur 7 jours.
- **Graphiques** par période (7 jours, 30 jours, 1 an) : lectures dans le temps, par heure, par jour, par plateforme, flux simultanés, et la répartition Direct Play / Direct Stream / transcodage. Chaque graphique a une échelle de valeurs ; le survol d'une barre (ou un appui) donne ses valeurs par série et leur total, avec ce qui est compté (par exemple **00h · 52 lectures**, ou des flux pour les flux simultanés).
- **Historique** : 24 lectures, puis **Charger plus**. Un clic sur une lecture ouvre son détail : utilisateur (lien vers sa fiche), serveur, lecteur et appareil, début et fin, temps regardé sur la durée, progression, **Vu**, et, quand Tracearr les donne, la qualité, le mode de lecture et le débit ; **Voir la fiche** ouvre l'aperçu rapide du titre. La même fenêtre s'ouvre depuis le résumé et depuis la fiche d'un utilisateur.
- **Utilisateurs** : une carte par utilisateur (initiales, serveur, lectures, dernière activité, score de confiance en barre colorée), les plus récemment actifs d'abord, avec une recherche par nom au-delà de six. Toucher une carte ouvre sa **fiche** : lectures, heures regardées, films et épisodes, dernière activité, plateformes, titres les plus vus et ses 50 dernières lectures. L'API publique de Tracearr n'ayant pas d'historique par utilisateur, ces chiffres portent sur les 500 dernières lectures du serveur (la fiche le signale quand l'historique est plus long). L'adresse de la fiche est un jeton propre à Hubarr, renouvelé à chaque redémarrage : l'identifiant Tracearr de l'utilisateur n'est jamais envoyé au navigateur.

- **Comparaison** classe les utilisateurs sur **7 jours**, **30 jours**, **1 an** ou **depuis le début**, par **lectures** ou par **durée** : totaux de la période (lectures, durée de visionnage, utilisateurs actifs), puis une ligne par utilisateur avec une barre proportionnelle au plus actif, découpée par plateforme (les cinq plus utilisées, le reste sous **Autres**), sa part du total, sa durée (ou ses lectures), ses films et épisodes, et le détail par plateforme. Le nom ouvre la fiche de l'utilisateur. L'API publique de Tracearr n'ayant pas de totaux par utilisateur, Hubarr relit l'historique jusqu'au début de la période, dans la limite des 5 000 dernières lectures (la page le signale quand la période en compte davantage) ; le résultat est gardé 10 minutes.

Hubarr utilise l'API v2 de Tracearr quand elle existe et revient à la v1 sinon.

## « Vu »

Hubarr peut marquer les films et les épisodes que vous avez regardés, d'après Tracearr. Plex, Emby et Jellyfin peuvent alimenter les mêmes marques quand votre compte y est relié (voir [Plex](./plex.md#vu)) ; avec plusieurs sources, un titre vu sur l'une d'elles compte comme vu.

1. Un administrateur associe votre compte Hubarr à votre compte Tracearr : **Paramètres → Utilisateurs**, **Modifier**, **Compte Tracearr** (voir [Utilisateurs](./utilisateurs.md#compte-tracearr)). Votre **Profil** (menu sous votre avatar) affiche le compte associé dans sa carte **Tracearr**, qui n'apparaît que si Tracearr est configuré.
2. Hubarr importe vos lectures en arrière-plan (la carte affiche « Import des lectures en cours… », puis la date de la dernière synchronisation et le nombre de lectures), puis les met à jour toutes les 15 minutes.
3. Ensuite :
   - un badge **Vu** marque les films que vous avez regardés, sur leur fiche et dans la bibliothèque Radarr (cartes et liste) ;
   - les séries affichent le nombre d'épisodes vus, par exemple **3/10 vus**, sur leur fiche et dans la bibliothèque Sonarr ; chaque saison affiche son compte et chaque épisode vu est marqué **Vu** ;
   - dans le [calendrier](./calendrier.md#mois-et-liste-du-jour), les sorties déjà vues sont atténuées, avec une coche ;
   - sur le tableau de bord, **Tendances de la semaine** et **Ajouts récents à votre bibliothèque** portent les mêmes badges (pour une série en tendance, le nombre d'épisodes vus) ;
   - la découverte affiche une rangée **Recommandé pour vous**, tirée de vos dernières lectures (voir [Découverte](./decouverte.md#accueil-et-recherche)).

Seules les lectures que Tracearr considère comme terminées comptent. Les épisodes spéciaux sont exclus du compte d'une série. Un compte Tracearr ne s'associe qu'à un seul compte Hubarr : personne ne voit ce qu'un autre regarde ; choisir **Aucun** le dissocie et oublie les lectures importées.

Les administrateurs trouvent sur la carte un bouton **Resynchroniser**, qui réimporte tout l'historique des comptes associés (utile après un changement de bibliothèque dans Tracearr).

Cette fonction demande l'**API v2** de Tracearr : seul son historique porte l'ID TMDB des films et filtre les lectures par utilisateur. Avec un Tracearr plus ancien, la carte le signale. Les films sont reconnus par leur ID TMDB, les séries par leur ID TVDB (celui de Sonarr) ou TMDB. Les lectures sont gardées dans la base de Hubarr (table `tracearr_watch`) ; l'identifiant Tracearr de votre compte n'est jamais envoyé au navigateur.

## Source de l'activité

Si Tautulli et Tracearr sont tous deux configurés, la préférence **Paramètres → Affichage → Source de l'activité** choisit celle qui alimente le widget d'activité ; un service indisponible cède la place à l'autre.
