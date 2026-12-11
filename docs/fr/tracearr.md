# Connecter Tracearr

[Tracearr](https://github.com/connorgallopo/Tracearr) suit l'activité de vos serveurs Plex, Jellyfin ou Emby. Hubarr fusionne ses lectures en cours et son historique dans la page [Activité](./activite.md), avec ceux des autres sources, et y ajoute ses utilisateurs, leur fiche et leur comparaison. La page est ouverte à tout utilisateur de Hubarr qui peut lire Tracearr ; les utilisateurs et leur fiche demandent l'**Écriture** sur Tracearr, et un compte au niveau **Personnel** sur un serveur média n'a aucun accès à Tracearr (voir [Activité](./activite.md#droits)).

## Configurer le service

1. Dans Tracearr, créez une **clé d'API publique** (elle commence par `trr_pub_`).
2. Dans Hubarr, ouvrez **Paramètres → Services → Tracearr**, renseignez l'**URL** (par exemple `http://tracearr:3000`) et la clé.
3. **Tester** vérifie la connexion ; enregistrez.

## Dans la page Activité

Tracearr alimente les onglets fusionnés de la page [Activité](./activite.md) (résumé, en cours, statistiques, historique) et en est la source la plus riche : quand il voit une lecture, ses informations l'emportent (lecteur, qualité, mode de lecture, débit). Il apporte aussi :

- **L'arrêt d'une lecture** : sur une lecture que Tracearr voit, les comptes qui ont l'écriture sur Tracearr disposent de **Arrêter la lecture** dans son détail ; après confirmation, Tracearr interrompt le flux et peut afficher au spectateur un message facultatif (200 caractères au plus).
- **Les alertes** : l'onglet Résumé montre le nombre d'alertes Tracearr des 7 derniers jours.
- **L'onglet Utilisateurs** : une carte par utilisateur Tracearr (initiales, serveur, lectures, dernière activité, score de confiance en barre colorée), les plus récemment actifs d'abord, avec une recherche par nom au-delà de six. Toucher une carte ouvre sa **fiche** (`/activite/utilisateurs/tracearr/…`) : lectures, heures regardées, films et épisodes, dernière activité, plateformes, titres les plus vus et ses 50 dernières lectures. L'API publique de Tracearr n'ayant pas d'historique par utilisateur, ces chiffres portent sur les 500 dernières lectures du serveur (la fiche le signale quand l'historique est plus long). L'adresse de la fiche est un jeton propre à Hubarr, renouvelé à chaque redémarrage : l'identifiant Tracearr de l'utilisateur n'est jamais envoyé au navigateur.

### Comparaison

L'onglet **Comparaison** classe les utilisateurs sur **7 jours**, **30 jours**, **1 an** ou **depuis le début**, par **lectures** ou par **durée** : totaux de la période (lectures, durée de visionnage, utilisateurs actifs), puis une ligne par utilisateur avec une barre proportionnelle au plus actif, découpée par plateforme (les cinq plus utilisées, le reste sous **Autres**), sa part du total, sa durée (ou ses lectures), ses films et épisodes, et le détail par plateforme. Le nom ouvre la fiche de l'utilisateur. L'API publique de Tracearr n'ayant pas de totaux par utilisateur, Hubarr les calcule sur sa copie de l'historique de Tracearr (les 365 derniers jours, gardés dans sa base et complétés des nouvelles lectures au plus une fois par minute, voir [Activité](./activite.md)) ; la page le signale quand la copie s'arrête avant le début de la période. **Depuis le début** remonte plus loin que la copie : Hubarr relit alors l'historique de Tracearr, dans la limite des 5 000 dernières lectures, et garde le résultat 10 minutes.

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
