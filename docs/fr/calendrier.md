# Calendrier

Le calendrier (`/calendrier`, onglet **Calendrier** de l'[**Accueil**](./premier-demarrage.md#accueil)) réunit les sorties de films (cinéma, numérique, physique) de toutes vos instances Radarr et les épisodes de toutes vos instances Sonarr, sur 90 jours avant et après aujourd'hui. Un même film suivi par deux instances (1080p et 4K, par exemple) n'apparaît qu'une fois.

## Mois et liste du jour

- La **carte du mois** n'affiche aucun titre : chaque jour porte un point par type présent — **jaune** pour les films, **bleu** pour les épisodes — et l'étiquette **Nouv. saison** quand une saison commence ce jour-là. La grille reste lisible avec des centaines de sorties par mois ; les lecteurs d'écran annoncent le détail de chaque jour. Le numéro du jour actuel est en couleur d'accent ; le jour choisi est encadré.
- Cliquez sur un jour pour afficher ses sorties dans la **liste du jour**, à droite sur grand écran, sous la grille sur mobile : une carte par sortie avec une barre de la couleur du type, l'affiche, le titre, le type de sortie (cinéma, numérique, physique) ou le code et le titre de l'épisode, l'heure et l'instance, et l'état à droite. Les films d'abord, puis les épisodes par heure de diffusion, toutes listées. Plusieurs épisodes d'une même série le même jour partagent une carte (plage d'épisodes, par exemple `3x01 – 3x04`, et nombre d'épisodes) : cliquez dessus pour déplier une carte par épisode. Le premier épisode d'une saison porte la mention **Nouvelle saison**.
- **Aujourd'hui**, **Précédent** et **Suivant** changent de mois. Une adresse comme `/calendrier?date=2026-11-25` ouvre directement un jour.
- Un clic sur une sortie ouvre son aperçu rapide.

## Filtres

- **Tout · Films · Épisodes**, en haut de la page.
- **Filtres** ouvre un panneau avec les **statuts**, les **instances** (si vous en avez plusieurs), **Masquer les non suivis** (coché par défaut) et les **sorties de films** (cinéma, numérique, physique). Le bouton compte les filtres actifs ; **Réinitialiser** revient aux réglages par défaut. Le navigateur mémorise vos filtres.
- Sur mobile, le bouton de filtre à côté du titre ouvre une feuille du bas avec le type, les filtres et l'adresse iCal.

Si une instance ne répond pas, une bannière l'indique sans masquer les autres. Un service que vous n'utilisez pas (aucune instance active) n'affiche jamais de bannière.

## États

Chaque sortie affiche son **statut de téléchargement**, par un point de couleur et son libellé :

| Couleur | Statut     | Signification                                                                                                                                                                                                           |
| ------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vert    | Téléchargé | Le fichier est présent.                                                                                                                                                                                                 |
| Accent  | En cours   | Le film ou l'épisode est dans la file de l'instance.                                                                                                                                                                    |
| Orange  | Manquant   | Sorti (ou diffusé) et suivi, sans fichier. Pour un film, « sorti » suit sa disponibilité minimale dans Radarr : annoncé, en salle, ou sorti (sortie numérique ou physique, à défaut 90 jours après la sortie en salle). |
| Bleu    | À venir    | Suivi, pas encore sorti.                                                                                                                                                                                                |
| Gris    | Non suivi  | Non suivi et sans fichier (masqué par défaut).                                                                                                                                                                          |

## Abonnement iCal

Le bouton **iCal** donne l'adresse du flux : `https://votre-hubarr/calendrier.ics`. Ajoutez-la comme calendrier abonné dans votre application (Apple Calendrier, Thunderbird…). Le flux couvre 30 jours passés et 180 jours à venir ; chaque événement garde le même identifiant d'une instance à l'autre, l'application le met donc à jour au lieu de le dupliquer.

::: warning Session requise
Le flux exige une session Hubarr : il fonctionne dans un navigateur connecté, mais pas encore dans les applications qui ne transmettent pas le cookie de session.
:::
