# Tableau de bord

Le tableau de bord rassemble les signaux de tous vos services sur un seul écran. Il s'ouvre à l'adresse `/tableau-de-bord`, dans le premier onglet de l'[**Accueil**](./premier-demarrage.md#accueil) ; c'est aussi la page d'accueil par défaut (modifiable dans **Paramètres → Affichage**).

## En-tête et indicateurs

Le titre de la page est la salutation, sous le jour et l'heure (fuseau des préférences d'affichage) ; un administrateur y trouve **Modifier la disposition**. Sur mobile, la cloche et un champ de recherche globale s'y ajoutent. Quatre indicateurs suivent, chacun affiché quand son service est utilisable :

- **Débit actuel** : débits descendant et montant cumulés des clients torrent, avec le nombre de torrents actifs (administrateurs, relu toutes les 10 secondes) et, avec Gluetun, l'état du VPN (**VPN · France**, ou **VPN coupé**) poussé par le flux temps réel chaque minute ;
- **Files d'attente** : téléchargements Radarr et Sonarr, et combien demandent une intervention (en orange) ;
- **Sorties sous 7 jours**, avec le jour de la prochaine ;
- **Lectures en cours**, avec les transcodages et la source d'activité (Tautulli ou Tracearr).

## À traiter

Le bloc **À traiter** passe avant le reste : une ligne par problème qui vous attend, avec une icône de la couleur de son état et un bouton pour le régler — imports bloqués ou en erreur dans les files d'attente (**Voir la file**), demandes Seerr en attente (**Examiner**), services injoignables (**Vérifier**, administrateurs), films et épisodes manquants surveillés de chaque instance (**Voir les manquants**) et indexeurs Prowlarr en erreur (**Examiner**, indexeurs activés seulement) ; ces deux derniers sont relus toutes les cinq minutes, et les indexeurs aussitôt après une action dans Prowlarr (désactivation d'un indexeur, test…). S'il n'y a rien à faire, il l'indique. Sur mobile, toute la ligne mène à l'action.

## Sections

| Section              | Contenu                                                                                                                                                                                                                                                                                                                                  | Service requis              |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Cette semaine        | Grille de 7 jours (films et épisodes), 3 titres par jour puis un lien vers le calendrier                                                                                                                                                                                                                                                 | Radarr ou Sonarr            |
| Files d'attente      | Téléchargements Radarr et Sonarr de toutes les instances, problèmes d'abord, relus toutes les 10 s (**Actualiser la liste** à la demande) ; le titre d'un téléchargement en cours ou en attente d'import ouvre la file de l'instance, les autres titres leur fiche ; chaque ligne propose **Actualiser & scanner** et **Gérer l'import** | Radarr ou Sonarr            |
| Téléchargés par jour | Volume téléchargé par jour sur les 30 derniers jours, avec le total et la moyenne par jour (administrateurs)                                                                                                                                                                                                                             | Un client de téléchargement |
| Espace disque        | Occupation des disques qui portent les dossiers racines de Radarr et Sonarr, alerte au-delà de 90 % (administrateurs)                                                                                                                                                                                                                    | Radarr ou Sonarr            |
| Demandes en attente  | Les 5 dernières demandes Seerr en attente                                                                                                                                                                                                                                                                                                | Seerr                       |
| Santé des services   | Une pastille par instance Radarr/Sonarr et par service configuré, relue toutes les 30 s                                                                                                                                                                                                                                                  | —                           |
| Activité en cours    | Lectures en cours et récemment vues, relues toutes les 10 s ; une lecture ouvre la même fenêtre que la page Tracearr (détail du flux, avec **Arrêter la lecture** pour les administrateurs) ou Tautulli (métadonnées Plex) ; **Ouvrir** mène à la page de ce service                                                                     | Tautulli ou Tracearr        |
| Activité Emby        | Lectures en cours sur Emby                                                                                                                                                                                                                                                                                                               | Emby                        |
| Transmission         | Vitesses, compteurs et téléchargements actifs                                                                                                                                                                                                                                                                                            | Transmission                |
| Ma watchlist         | Les 16 derniers titres ajoutés à la watchlist                                                                                                                                                                                                                                                                                            | TMDB                        |
| Tendances            | Titres tendance de la semaine                                                                                                                                                                                                                                                                                                            | TMDB                        |
| Derniers ajouts      | Les 16 derniers titres ajoutés à vos bibliothèques                                                                                                                                                                                                                                                                                       | Radarr ou Sonarr            |
| Mise en avant        | Un film de votre bibliothèque Radarr au hasard (avec une image de fond), à défaut un titre tendance de TMDB, et les compteurs de films et de séries                                                                                                                                                                                      | —                           |

Chaque section se charge seule : un service lent ou en panne n'empêche pas les autres de s'afficher, et une section dont le service n'est pas configuré n'apparaît pas. Les bibliothèques sont partagées avec les pages Films et Séries (aucun appel en double) et les agrégats coûteux sont gardés 45 secondes.

## Statistiques

Deux sections réservées aux administrateurs résument les téléchargements et le stockage. Leurs chiffres sont relus au plus toutes les 5 minutes.

- **Téléchargés par jour** additionne la taille des téléchargements terminés chaque jour (fuseau d'affichage) sur les 30 derniers jours, pour chaque client configuré : qBittorrent, Transmission et Deluge (torrents terminés), SABnzbd et NZBGet (historique réussi). Le survol d'un jour (ou un appui sur mobile) donne sa date, le volume téléchargé, le nombre de téléchargements terminés et la répartition par client ; sur ordinateur, les flèches du clavier passent d'un jour à l'autre. Hubarr ne stocke rien : le graphique part de ce que les clients listent encore, donc un torrent ou un élément d'historique supprimé de son client n'est plus compté. Un client qui ne répond pas est nommé et laissé hors du total.
- **Espace disque** affiche une barre par disque portant un dossier racine de Radarr ou de Sonarr, avec l'espace libre, la taille totale et les dossiers qu'il porte. Un disque vu par plusieurs instances n'apparaît qu'une fois, même monté à des chemins différents dans leurs conteneurs (reconnu à sa taille et à son espace libre identiques). Un disque occupé à plus de 90 % est signalé **Presque plein**.

## Imports bloqués

Dans la section **Files d'attente**, chaque ligne a deux boutons, pour les comptes qui ont le droit d'écriture sur l'instance :

- **Actualiser & scanner** (flèche circulaire) : Radarr ou Sonarr relit les informations du film ou de la série et analyse ses fichiers sur le disque.
- **Gérer l'import** (icône de clé, en orange sur une ligne à problème) : ouvre la fenêtre de gestion décrite ci-dessous.

Un téléchargement dont l'import est bloqué, ou que Radarr ou Sonarr signalent en avertissement ou en erreur, affiche aussi son motif sous son titre. La fenêtre de gestion propose :

- **Motif** : les messages donnés par Radarr ou Sonarr.
- **Fichiers du téléchargement** : les fichiers du téléchargement tels que Radarr ou Sonarr les lisent, avec les raisons pour lesquelles ils refusent de les importer. Pour chaque fichier, vous pouvez corriger le **film** (Radarr) ou la **série, la saison et les épisodes** (Sonarr), cherchés dans la bibliothèque de l'instance, ainsi que la **qualité**, les **langues** et le **groupe de release**. Les fichiers reconnus et non refusés sont cochés ; cochez les autres vous-même pour les importer malgré tout.
- **Importer** envoie les fichiers cochés à Radarr ou Sonarr (import manuel, dans le mode d'import de l'instance : un torrent encore en partage est copié ou lié, pas déplacé). La fenêtre suit l'import jusqu'à sa fin, puis le téléchargement quitte la file.
- **Retirer de la file** sort le téléchargement de la file, en le supprimant aussi du client de téléchargement et en ajoutant la release à la liste de blocage si vous le souhaitez.

Les mêmes boutons figurent sur les lignes des pages **File d'attente** de [Radarr](./radarr#file-d-attente) et de [Sonarr](./sonarr#file-d-attente).

Le bouton **Actualiser la liste** (flèche circulaire) de l'en-tête de la section demande à chaque instance de relire ses clients de téléchargement, puis relit les files.

## Aperçu rapide

Un clic sur une affiche ouvre un **aperçu rapide** : synopsis, genres, note, état dans la bibliothèque, dates de sortie (cinéma, numérique, physique ou diffusion), plateformes de streaming et distribution. Le bouton principal ouvre la fiche dans Radarr ou Sonarr si le titre y est déjà (instance exacte), sinon la fiche de la découverte ; un administrateur peut aussi l'**ajouter** directement.

## Mise en page

Un administrateur peut **modifier la mise en page** : glisser une section par sa poignée (à la souris ou au doigt) ou boutons Monter/Descendre pour l'ordre, interrupteur pour masquer une section, puis **Enregistrer**. Le même réglage existe dans **Paramètres → Affichage**. L'en-tête, les indicateurs et **À traiter** restent toujours en haut. Par défaut, les files d'attente viennent d'abord, à côté d'**À traiter**, puis la semaine, les tendances et les téléchargés par jour ; la mise en avant est à la fin.

## Centre de notifications

La cloche en haut du menu latéral (sur mobile, sur le tableau de bord et la page **Plus**) garde les 50 dernières notifications, la plus récente en tête, avec le nombre de non lues sur sa pastille. Les fins et erreurs de téléchargement torrent n'arrivent que là ; les autres résultats d'action et les erreurs affichent aussi un toast bref. Les confirmations d'enregistrement (« Enregistré », « Profil mis à jour »…) et de lancement (« Commande lancée », « Vérification lancée », « Passage terminé » d'une tâche…) ne sont qu'un toast et ne restent pas dans le centre ; l'échec d'une commande y reste. Les notifications non lues sont mises en évidence tant que le menu est ouvert, puis marquées comme lues à sa fermeture. Chacune peut être supprimée, ou la liste entière effacée. L'historique est conservé dans le navigateur, par compte, et partagé entre les onglets ouverts.

## Carte Services

La carte **Services** du bas du menu latéral résume l'état des services : combien répondent, un segment par service (vert : répond, rouge : injoignable) et le premier incident. Un clic liste les seuls services configurés, une ligne par instance Radarr et Sonarr, avec un lien vers **Paramètres → Services** pour les administrateurs. Sur mobile, la même carte est sur la page **Plus**.
