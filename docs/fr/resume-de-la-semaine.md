# Résumé de la semaine

Le résumé de la semaine (`/resume-semaine`, **Résumé de la semaine** dans le menu latéral, sur la page **Plus** sur mobile) fait le point sur les sept derniers jours : ce qui est arrivé dans vos bibliothèques et ce qui a été le plus regardé. Il est ouvert à tous les comptes et ne montre que les services et les instances que le compte peut lire ; l'entrée apparaît dès que l'un de Radarr, Sonarr, Lidarr, Chaptarr, Tracearr, Tautulli ou Plex est configuré.

## Imports de la semaine

Les tuiles du haut comptent les **films**, **épisodes**, **albums** et **livres** importés dans la semaine, puis une rangée d'affiches par type :

- **Films** : les films importés par Radarr depuis un téléchargement, sur toutes les instances ;
- **Séries** : les séries qui ont reçu de nouveaux épisodes, avec le nombre d'épisodes importés (un nouvel épisode d'une série déjà suivie compte) ;
- **Albums** : les albums dont Lidarr a importé des pistes, avec l'artiste ;
- **Livres** : les livres et livres audio importés par Chaptarr, avec l'auteur.

Hubarr lit l'historique des imports de chaque instance (Radarr et Sonarr _download imported_, Lidarr _track file imported_, Chaptarr _book file imported_) : un titre seulement ajouté à une bibliothèque, encore sans fichier, ne compte pas. Un film ou une série ouvre son aperçu rapide ; un album sa [fiche album](./lidarr.md#fiche-album), un livre sa [page de livre](./chaptarr.md). Quand une instance ne répond pas, un bandeau la nomme et le reste de la section demeure. Chaque rangée montre jusqu'à 24 titres, les plus récents d'abord ; la tuile les compte tous.

## Les plus regardés

Temps de visionnage, lectures et les cinq films et séries les plus regardés des sept derniers jours, d'une seule source pour qu'une lecture ne compte jamais deux fois : [Tracearr](./tracearr.md), à défaut [Tautulli](./tautulli.md), à défaut [Plex](./plex.md) (son propre historique de lecture). La page nomme la source retenue. Ni spectateurs ni clients ici : tous les comptes peuvent ouvrir la page.

## Sur l'accueil

Le widget **Bilan de la semaine** (**Ajouter un widget** sur l'[accueil](./tableau-de-bord.md#widgets-supplementaires)) résume le résumé : imports et heures regardées, les tuiles, puis les affiches des imports de la semaine, selon sa taille.

## Notification hebdomadaire

Les administrateurs reçoivent le résumé par la notification **Résumé de la semaine** : la cocher dans les **Événements** d'un canal (décochée par défaut), ou dans **Profil → Notifications** pour les notifications du navigateur. Elle donne le nombre de films, d'épisodes, d'albums et de livres importés et le titre le plus regardé, et ouvre la page au clic.

Le jour et l'heure se règlent dans la carte **Résumé de la semaine** de **Paramètres → Notifications** (lundi, 9 h par défaut, dans le fuseau horaire du serveur Hubarr, `TZ`) ; la carte affiche le prochain envoi. Si Hubarr redémarre moins de six heures après l'heure du résumé, celui-ci part au démarrage ; il n'est jamais envoyé deux fois pour la même semaine. Sans canal ni appareil qui l'a coché, Hubarr ne le calcule pas.
