# Langues automatiques (Plex)

Plex retient la piste audio et les sous-titres choisis par chaque utilisateur, mais épisode par épisode : passer une série en anglais sous-titré français sur un épisode laisse les suivants sur les pistes par défaut. Avec les **langues automatiques**, Hubarr applique le même choix aux autres épisodes de la série, pour cet utilisateur seulement. L'idée vient de [Plex-Auto-Languages](https://github.com/JourneyDocker/Plex-Auto-Languages) (MIT) ; Hubarr en a sa propre réalisation.

Le réglage est dans **Paramètres → Automatisations → Langues automatiques** (`/admin/settings/automation/plex-languages`, administrateurs). La fonction demande le service [Plex](./plex.md) et est **désactivée par défaut**.

## Fonctionnement

- **Lecture** : quand quelqu'un lit un épisode, Hubarr lit les pistes choisies dessus avec le jeton Plex de cette personne, et règle les pistes correspondantes sur les autres épisodes de la série. Un changement de piste pendant la lecture est aussi repris. Un choix déjà appliqué ne l'est pas de nouveau.
- **Nouveaux épisodes** (facultatif, activé par défaut) : quand Plex ajoute un épisode, chaque utilisateur retrouve les pistes du dernier épisode de la série qu'il a vu, si le nouvel épisode est dans la portée choisie. Les utilisateurs qui n'ont pas regardé la série ne sont pas touchés.
- **Utilisateurs** : le propriétaire du serveur et tous les utilisateurs avec qui le serveur Plex est partagé, chacun avec son propre jeton (lu sur plex.tv, jamais envoyé au navigateur). Les choix d'un utilisateur ne changent que ses propres pistes.

Hubarr écoute les événements de Plex par une connexion WebSocket. Quand elle n'est pas disponible, il vérifie à la place les lectures en cours toutes les 30 secondes ; les nouveaux épisodes sont alors réglés à la lecture suivante. L'état s'affiche sous le titre de la section : **À l'écoute de Plex**, **Connexion à Plex indisponible**, ou **Arrêté**.

## Choix des pistes

Pour chaque épisode, Hubarr retient la piste la plus proche de celle choisie :

- **Audio** : même langue ; une audiodescription ou un commentaire seulement si c'est ce qui a été choisi ; puis le même codec, la même disposition des canaux et le même titre l'emportent. Quand toutes les pistes portent le même titre, une stéréo choisie préfère une piste multicanal.
- **Sous-titres** : même langue, forcés si des forcés ont été choisis, pour malentendants (SDH) si des SDH ont été choisis ; puis le même titre et le même codec. Sous-titres coupés : seuls des sous-titres forcés dans la langue de l'audio sont gardés, sinon les sous-titres sont coupés.

Un épisode sans piste correspondante garde les siennes.

## Réglages

| Réglage                      | Rôle                                                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Épisodes mis à jour          | **Épisodes suivants de la série** (par défaut), **Toute la saison** ou **Toute la série**                              |
| Suivre aussi les sous-titres | Désactivé : seule la piste audio est reprise                                                                           |
| Régler les nouveaux épisodes | Applique aux épisodes ajoutés les pistes du dernier épisode vu                                                         |
| Notifier chaque changement   | Envoie une [notification](./notifications.md) **Action automatique** à chaque série mise à jour (désactivé par défaut) |
| Utilisateurs                 | Un interrupteur par utilisateur Plex : désactivé, ses pistes ne sont jamais changées                                   |

Un compte Hubarr relié à Plex (voir [Comptes Plex](./utilisateurs.md#comptes-plex)) peut aussi couper la fonction pour lui-même dans **Profil → Langues automatiques** ; son interrupteur apparaît alors désactivé dans la liste des utilisateurs.

**Derniers changements** liste les 20 derniers changements : série, utilisateur, pistes choisies, épisode de référence, déclencheur (lecture ou nouvel épisode) et nombre d'épisodes modifiés.
