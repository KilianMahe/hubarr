# Téléchargements bloqués

Hubarr repère les téléchargements qui ne progressent plus et les place dans le bloc **À traiter** du [tableau de bord](./tableau-de-bord.md#a-traiter), avec de quoi les régler.

## Ce qui est considéré comme bloqué

Hubarr interroge les clients de téléchargement et les files de Radarr, Sonarr, Lidarr et Chaptarr toutes les 2 minutes, en arrière-plan :

- **qBittorrent** : un torrent que qBittorrent signale lui-même comme bloqué (`stalledDL`) ;
- **Transmission et Deluge** : un torrent en téléchargement, incomplet, sans source ni débit ;
- **Radarr, Sonarr, Lidarr et Chaptarr** : un élément de file en avertissement pendant son téléchargement (pour Lidarr, la ligne indique l'artiste et l'album ; pour Chaptarr, l'auteur et le livre). Les imports bloqués après le téléchargement gardent leur propre ligne d'**À traiter** (**Voir la file**).

Un torrent et l'élément de file qui le suit (même téléchargement) ne forment qu'une ligne. Les échecs Usenet sont gérés par Radarr, Sonarr, Lidarr et Chaptarr eux-mêmes (gestion des téléchargements échoués).

Un téléchargement devient **bloqué** après **30 minutes** sans progression (réglable). Le premier constat est gardé en base : le délai survit à un redémarrage. Une ligne disparaît d'elle-même dès que le téléchargement repart. Tant qu'un client ou une instance ne répond pas, ses lignes sont gardées telles quelles.

## Dans À traiter

Chaque ligne indique le téléchargement, sa progression, le client ou l'instance, depuis quand il est bloqué et, s'il y en a un, l'avertissement de Radarr, Sonarr, Lidarr ou Chaptarr. Son menu propose, selon vos droits :

| Action                                   | Effet                                                                                                                                                                                                                     | Droit nécessaire                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Relancer**                             | Demande au client de recontacter les trackers (reannounce). Le délai repart de zéro.                                                                                                                                      | Écriture sur le client torrent                                 |
| **Supprimer, liste noire et rechercher** | Pour un téléchargement suivi par Radarr, Sonarr, Lidarr ou Chaptarr : le supprime du client, met la release en liste noire et lance une nouvelle recherche. Une confirmation est demandée (le focus est sur **Annuler**). | Écriture sur l'instance Radarr, Sonarr ou Lidarr, sur Chaptarr |
| **Ignorer**                              | Masque la ligne jusqu'à ce que le téléchargement ne soit plus bloqué.                                                                                                                                                     | L'un des deux droits ci-dessus                                 |

Un compte ne voit que les lignes des clients ou des instances qu'il peut lire.

## Réglages

**Paramètres → Automatisations → Téléchargements bloqués** (administrateurs) :

| Réglage                       | Défaut  | Usage                                                                                                                                                                                                     |
| ----------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bloqué après**              | 30 min  | Durée sans progression avant de signaler le téléchargement (1 à 1 440 minutes).                                                                                                                           |
| **Remplacer automatiquement** | décoché | Pour un téléchargement suivi par Radarr, Sonarr, Lidarr ou Chaptarr : suppression, liste noire et nouvelle recherche, seul, après le délai supplémentaire. Chaque remplacement est journalisé et notifié. |
| **Délai supplémentaire**      | 60 min  | Temps laissé après le signalement avant le remplacement automatique (15 à 1 440 minutes).                                                                                                                 |

**Vérifier maintenant** lance tout de suite une vérification.

## Notifications

Si les [notifications](./notifications.md) sont configurées, un téléchargement est signalé une fois quand il devient bloqué (**Téléchargement bloqué**), et chaque remplacement automatique part en **Action automatique**.
