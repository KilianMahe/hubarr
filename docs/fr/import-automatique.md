# Import automatique

Radarr, Sonarr, Lidarr et Chaptarr terminent parfois un téléchargement sans l'importer : « Unknown Movie », « Unknown Series », « Unable to parse », « Found matching movie via grab history, but release was matched by ID »… Le téléchargement attend alors dans la file que quelqu'un ouvre l'import manuel. Hubarr peut retrouver ces téléchargements et les importer seul, quand la correspondance est sûre.

## Réglage

Tout se règle dans **Paramètres › Automatisations › Tâches**, sur la tâche **Import automatique Radarr, Sonarr, Lidarr et Chaptarr** (administrateurs) :

- **Activée** allume l'import automatique dans son ensemble, et **Fréquence** règle le rythme des passages (toutes les heures par défaut) ;
- **Instances traitées** liste chaque instance Radarr, Sonarr et Lidarr active, et Chaptarr s'il est configuré : cochez celles à traiter. Aucune n'est cochée par défaut.

Tâche activée, Hubarr passe sur les instances cochées à la fréquence choisie, et aussi peu après qu'un téléchargement reste bloqué à l'import dans leur file (repéré par la surveillance des [téléchargements bloqués](./telechargements-bloques.md), toutes les 2 minutes ; une fois par téléchargement, les essais suivants suivent la tâche).

## Correspondance d'un fichier

Pour chaque fichier d'un téléchargement, Hubarr interroge plusieurs sources et retient la première réponse :

1. la correspondance de Radarr ou Sonarr lui-même (aperçu de l'import manuel) ;
2. ce pour quoi la release a été récupérée (historique du grab) ;
3. l'analyseur de noms de release de Radarr ou Sonarr, sur le nom du fichier puis celui de la release ;
4. le titre exact d'un film ou d'une série de la bibliothèque, titres alternatifs compris (sans tenir compte des accents, de la casse ni de la ponctuation) ; un film doit aussi correspondre sur l'**année**.

Pour Sonarr, les épisodes viennent de l'aperçu, sinon de l'analyseur (saison et épisode, numérotation absolue ou date de diffusion), rapprochés des épisodes de la série ; un téléchargement d'un seul fichier peut se rabattre sur les épisodes du grab.

Un fichier est **laissé de côté** quand :

- deux sources désignent des films, séries ou épisodes différents ;
- l'année de la release diffère de celle du film ;
- c'est un échantillon (`sample`) ;
- un téléchargement de film contient plusieurs fichiers vidéo ;
- Radarr ou Sonarr le refuserait encore une fois la correspondance donnée (« Not an upgrade for existing movie file(s) »…) : Hubarr fait vérifier chaque fichier par l'application avant l'import.

## Musique (Lidarr)

Pour [Lidarr](./lidarr.md), la règle est plus stricte, sans analyseur ni titre exact : un fichier n'est importé que si

- Lidarr l'identifie lui-même dans l'aperçu de son import manuel : artiste, album, édition et pistes, **sans aucun refus** (Hubarr ne passe jamais outre un refus de Lidarr comme « Album match is not close enough ») ;
- et que cet album est celui pour lequel la release a été **récupérée** (historique du grab).

Sinon le fichier est laissé de côté : **Aucune correspondance sûre** (non identifié), **Album trouvé, pistes non identifiées**, **Refusé par l'application**, **Les indices se contredisent** (un autre album que celui du grab) ou **Aucun grab auquel comparer l'album**. Juste avant l'import, Hubarr relit l'aperçu de Lidarr : un fichier dont l'identification a changé entre-temps, ou que Lidarr refuse désormais, n'est pas importé. L'import reprend telle quelle l'identification de Lidarr (commande `ManualImport`).

## Livres (Chaptarr)

Pour [Chaptarr](./chaptarr.md), la règle est celle de Lidarr : un fichier n'est importé que si

- Chaptarr l'identifie lui-même dans l'aperçu de son import manuel : auteur, livre et édition, **sans aucun refus** (Hubarr ne passe jamais outre un refus de Chaptarr) ;
- et que ce livre est celui pour lequel la release a été **récupérée** (historique du grab).

Sinon le fichier est laissé de côté : **Aucune correspondance sûre** (non identifié), **Livre trouvé, édition non identifiée**, **Refusé par l'application**, **Les indices se contredisent** (un autre livre que celui du grab) ou **Aucun grab auquel comparer l'album ou le livre**. Juste avant l'import, Hubarr relit l'aperçu de Chaptarr : un fichier dont le livre a changé entre-temps, ou que Chaptarr refuse désormais, n'est pas importé. L'import reprend telle quelle l'identification de Chaptarr (commande `ManualImport`).

## Commande d'import

L'import passe par le même chemin que l'import manuel de la file (commande `ManualImport`, Radarr ou Sonarr choisit copie, lien physique ou déplacement).

## Aperçu et passage immédiat

Chaque ligne d'**Instances traitées** montre le service de l'instance et son dernier passage (téléchargements importés), et un bouton **Aperçu**. L'aperçu s'ouvre en fenêtre, sans quitter les paramètres : chaque téléchargement bloqué à l'import avec, pour chaque fichier, le film ou la série et les épisodes retenus et l'origine de la correspondance, ou la raison de l'écart. Rien n'est modifié avant **Lancer maintenant**, qui passe sur cette instance (même non cochée) puis montre ce qui a été importé ; **Actualiser** relit la file.

## Journal d'activité et notifications

Chaque import est consigné au [journal d'activité](./parametres.md#journal-d-activite) comme une action de **Hubarr (automatique)**, avec l'instance, la release et les sources utilisées ; **Lancer maintenant** est consigné au nom de l'administrateur. Avec les [notifications](./notifications.md) configurées, chaque import envoie une notification **Action automatique** qui ouvre **Paramètres › Automatisations › Tâches**.
