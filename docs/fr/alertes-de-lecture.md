# Alertes de lecture

Hubarr surveille les lectures en cours sur vos serveurs média et envoie une notification quand elles chargent trop le serveur ou la connexion : trop de transcodages à la fois, bande passante totale trop élevée, ou fichier 4K transcodé.

Le réglage est dans **Paramètres → Automatisations → Alertes de lecture** (`/admin/settings/automation/playback-alerts`, administrateurs). Il vaut pour tous les comptes.

## Sources

Chaque minute, tant qu'au moins une règle est active, Hubarr lit les lectures de chaque service configuré parmi [Plex](./plex.md), [Emby](./emby.md), [Jellyfin](./jellyfin.md), [Tautulli](./tautulli.md) et [Tracearr](./tracearr.md). Un service qui ne répond pas est laissé de côté pour ce relevé.

Une lecture vue par plusieurs sources n'est **comptée qu'une fois**. Hubarr lit d'abord les serveurs média (Plex, Emby, Jellyfin), puis Tautulli et Tracearr, et écarte une lecture qui correspond à une lecture déjà comptée :

- même session Plex (Plex et Tautulli) ;
- ou même titre (casse, accents, ponctuation et code d'épisode ignorés) regardé par le même utilisateur ou sur le même lecteur.

## Règles

| Règle                               | Alerte quand                                                                                             | Par défaut             |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------- |
| **Trop de transcodages simultanés** | le nombre de lectures transcodées dépasse le seuil (1 à 50)                                              | désactivée, 3          |
| **Bande passante totale dépassée**  | le débit cumulé des lectures dépasse le seuil (1 à 10 000 Mbit/s)                                        | désactivée, 100 Mbit/s |
| **Fichier 4K transcodé**            | la vidéo d'un fichier 4K est transcodée (une conversion de l'audio ou des sous-titres seuls est ignorée) | désactivée             |

La règle 4K a besoin de la définition du fichier source : Plex, Emby et Jellyfin la donnent toujours ; Tautulli et Tracearr dans leurs versions récentes.

## Notifications

Les alertes partent avec l'événement **Alerte de lecture** (coché par défaut) vers les [canaux de notification](./notifications.md) qui l'ont coché, et vers les navigateurs des administrateurs qui s'y sont abonnés.

- Un seuil est notifié **à son franchissement** : rien de plus tant qu'il reste franchi, et de nouveau une fois repassé sous le seuil puis franchi encore, au plus une fois par heure.
- Un fichier 4K transcodé est notifié **une fois par lecture**, avec l'utilisateur, le titre et le lecteur.

## Dernier relevé

La carte **Dernier relevé** montre les lectures, les transcodages, la bande passante totale et les fichiers 4K transcodés trouvés au dernier relevé, son heure, les sources lues et les règles franchies. **Vérifier maintenant** lance un relevé tout de suite, même avec toutes les règles désactivées : pratique pour régler les seuils d'après ce que fait vraiment votre serveur.
