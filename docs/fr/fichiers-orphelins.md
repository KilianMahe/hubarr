# Fichiers orphelins

Avec le temps, les dossiers médias accumulent des fichiers qu'aucune application n'utilise plus : une vidéo que Radarr ou Sonarr n'a jamais importée, une ancienne version oubliée, un sous-titre dont la vidéo a disparu, un dossier de saison vide. La page **Fichiers orphelins** (`/fichiers-orphelins`, administrateurs) les liste, triés par taille.

La page est l'onglet **Fichiers orphelins** de la page **Maintenance**, en fin de section **Bibliothèque** du menu latéral (sur mobile : **Plus › Bibliothèque › Maintenance**), pour les administrateurs qui ont Radarr ou Sonarr. L'autre onglet est [Suggestions de nettoyage](./nettoyage.md).

## Comment Hubarr les trouve

Tout passe par les API : rien à monter dans le conteneur Hubarr.

- **Dossiers** : Hubarr parcourt chaque dossier racine de chaque instance Radarr et Sonarr avec leur explorateur de dossiers (une requête par dossier, quelques-unes à la fois), jusqu'à `Série/Saison/Subs`. Radarr et Sonarr écartent déjà les dossiers système (`@eaDir`, `$RECYCLE.BIN`, `lost+found`…). Les fichiers cachés (`.xxx`), `Thumbs.db` et `desktop.ini` sont ignorés.
- **Fichiers suivis** : le fichier de chaque film de Radarr et les fichiers d'épisodes de chaque série de Sonarr.
- **Serveurs média** : les fichiers des bibliothèques de films et de séries de Plex et d'Emby, s'ils sont configurés.

Hubarr ne voit que ce que voit le conteneur de Radarr ou de Sonarr.

## Ce qui est listé

| Nature                      | Sens                                                                                                                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Non suivi**               | Une vidéo que Radarr ou Sonarr ne suit pas. Un dossier du dossier racine qui ne correspond à aucun film ni série est listé une seule fois, avec ses fichiers. La page indique si le serveur média connaît la vidéo. |
| **Absent du serveur média** | Une vidéo suivie par Radarr ou Sonarr, mais qu'un serveur média qui couvre son dossier n'a pas : la bibliothèque est à analyser.                                                                                    |
| **Annexe isolée**           | Un sous-titre sans vidéo du même nom, ou une image ou un `.nfo` dans le dossier d'un film ou d'une série sans vidéo.                                                                                                |
| **Fichier inattendu**       | Tout autre fichier : texte, archive, reste de téléchargement…                                                                                                                                                       |
| **Dossier vide**            | Un sous-dossier sans fichier (le dossier d'un film manquant lui-même n'est pas listé).                                                                                                                              |

Non listés : les sous-titres d'une vidéo (même début de nom, ou dans un dossier `Subs`), les images et `.nfo` d'un dossier qui a une vidéo, et les bonus au format Plex (dossiers `Trailers`, `Featurettes`, `Behind The Scenes`…, ou noms finissant par `-trailer`, `-featurette`…).

## Chemins vus par le serveur média

Plex ou Emby voient souvent les mêmes fichiers sous un autre chemin que Radarr et Sonarr (`/data/movies` et `/movies`, par exemple), parce que leurs conteneurs montent les dossiers autrement. Dans **Paramètres › Automatisations › Fichiers orphelins**, une **correspondance de chemins** donne, pour un serveur, le préfixe qu'il voit et le préfixe que voient Radarr et Sonarr.

Sans correspondance réglée pour un serveur, Hubarr **la détecte** d'après les fichiers connus des deux côtés (même dossier et même nom de fichier) ; les correspondances détectées s'affichent dans les réglages, et un clic en garde une. Quand aucune bibliothèque d'un serveur ne recoupe les dossiers racines de Radarr et Sonarr, un bandeau demande de régler la correspondance ; la présence des vidéos sur ce serveur reste alors inconnue.

## Calcul

Le calcul tourne en tâche de fond : tâche planifiée **Fichiers orphelins** (**Paramètres › Automatisations › Tâches**, désactivée par défaut), ou **Recalculer** sur la page. Sur une grosse bibliothèque, il prend quelques minutes. Le résultat est gardé jusqu'au calcul suivant. Une instance Radarr ou Sonarr injoignable est écartée et nommée dans un bandeau ; un dossier illisible est sauté, jamais compté comme vide ; un serveur média injoignable laisse sa présence inconnue.

## La page

- En-tête : date du calcul et nombre de dossiers parcourus, **Recalculer**, et un bouton vers les réglages.
- Indicateurs : place occupée, vidéos non suivies, vidéos absentes du serveur média, et annexes, autres fichiers et dossiers vides (les trois derniers filtrent la liste). Le filtre **Tout / Films / Séries** choisit Radarr ou Sonarr. **Masquer les non suivis** et **Masquer les dossiers vides**, activés par défaut, retirent ces entrées de la liste et des totaux (choix mémorisé par le navigateur ; l'indicateur des vidéos non suivies garde son nombre et les réaffiche). La liste montre 50 entrées par page.
- Une ligne par entrée : son chemin depuis le dossier racine, l'instance, le film ou la série dont le dossier la contient, le nombre de fichiers d'un dossier, sa date de modification, sa présence sur le serveur média, sa nature et sa taille.

## Actions

Depuis le menu d'une ligne :

- **Copier le chemin** : copie le chemin complet, tel que le voient Radarr ou Sonarr.
- **Importer…** (vidéos non suivies) : ouvre l'import manuel de Radarr ou de Sonarr, limité aux fichiers de l'entrée ; choisissez le film, ou la série et les épisodes, puis importez. Radarr ou Sonarr rangent le fichier dans leur bibliothèque.
- **Rafraîchir le serveur média** (vidéos qui en sont absentes) : demande à Plex ou à Emby d'analyser le dossier de l'entrée.
- **Ignorer** : l'entrée, et le contenu d'un dossier, n'est plus listée. Les chemins ignorés sont dans les réglages, d'où on peut les retirer.

**Hubarr ne supprime pas ces fichiers** : aucune API de Radarr, Sonarr, Plex ou Emby ne supprime un fichier quelconque. Copiez le chemin pour le supprimer à la main.

Chaque action est consignée au [journal d'activité](./parametres.md#journal-d-activite) (**Fichier orphelin ignoré**, **Serveur média rafraîchi (fichier orphelin)**, **Fichier orphelin importé**), avec le chemin et l'instance.
