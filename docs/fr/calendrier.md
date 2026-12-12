# Calendrier

Le calendrier (`/calendrier`, onglet **Calendrier** de l'[**Accueil**](./premier-demarrage.md#accueil)) réunit les sorties de films (cinéma, numérique, physique) de toutes vos instances Radarr, les épisodes de toutes vos instances Sonarr, les sorties d'albums de toutes vos instances [Lidarr](./lidarr.md) et les sorties de livres et de livres audio de [Chaptarr](./chaptarr.md), ainsi que les tomes datés de vos propres suivis [Audible](./audible.md), sur 90 jours avant et après aujourd'hui. Un même film ou épisode suivi par plusieurs instances (1080p et 4K, par exemple) n'apparaît qu'une fois, avec les instances qui le suivent et l'état de la plus avancée (téléchargé avant en cours, manquant, à venir).

## Mois et liste du jour

- La **carte du mois** n'affiche aucun titre : chaque jour porte un point par type présent — **jaune** pour les films, **bleu** pour les épisodes, **vert** pour les albums, **rose** pour les livres — et l'étiquette **Nouv. saison** au-dessus du numéro quand une saison commence ce jour-là, sur téléphone aussi. La grille reste lisible avec des centaines de sorties par mois ; les lecteurs d'écran annoncent le détail de chaque jour. Le numéro du jour actuel est mis en évidence ; le jour choisi est encadré. Une légende sous la grille nomme les couleurs.
- Sur ordinateur, la carte du mois (640 px au plus) est à gauche et la liste du jour occupe le reste de la largeur ; sur un écran plus étroit, la liste passe sous la grille.
- Cliquez sur un jour pour afficher ses sorties dans la **liste du jour**, à droite sur grand écran, sous la grille sur mobile : une carte par sortie avec une barre de la couleur du type, l'affiche, le titre, le type de sortie (cinéma, numérique, physique) ou le code et le titre de l'épisode, l'heure et l'instance (toutes ses instances, avec leur repère de couleur, quand plusieurs la suivent ; sur mobile, les repères seuls ; survolez un nom pour son propre état), et l'état à droite. La carte d'un album montre sa pochette, son titre et l'artiste ; celle d'un livre, sa couverture, son titre, l'auteur et le format (livre ou livre audio). Les films d'abord, puis les albums, puis les livres, puis les épisodes par heure de diffusion, toutes listées. Plusieurs épisodes d'une même série le même jour partagent une carte (plage d'épisodes, par exemple `3x01 – 3x04`, et nombre d'épisodes) : cliquez dessus pour déplier une carte par épisode. Le premier épisode d'une saison porte la mention **Nouvelle saison**.
- Les sorties déjà vues (films et épisodes ; la carte d'une série quand tous ses épisodes sont vus) sont atténuées, avec une coche, quand votre compte est relié à [Tracearr](./tracearr.md#vu), à [Plex](./plex.md#vu), à Emby ou à Jellyfin.
- **Aujourd'hui**, **Précédent** et **Suivant** changent de mois. Une adresse comme `/calendrier?date=2026-11-25` ouvre directement un jour.
- Un clic sur une sortie ouvre son aperçu rapide ; un album ouvre sa [fiche album](./lidarr.md#fiche-album), un livre sa [fiche livre](./chaptarr.md).

## Filtres

- Puces **Tout · Films · Épisodes · Albums · Livres · Audible**, en haut de la page (**Films** quand vous pouvez lire Radarr, **Épisodes** quand vous pouvez lire Sonarr, **Albums** quand une instance Lidarr est configurée, **Livres** quand vous pouvez lire Chaptarr, **Audible** quand vous pouvez lire Audible et suivez au moins un élément).
- **Filtres** ouvre un panneau avec les **statuts**, les **instances** (si vous en avez plusieurs, Chaptarr compris ; une sortie suivie par plusieurs instances prend alors l'état de la plus avancée de celles choisies), **Masquer les non suivis** (interrupteur, activé par défaut) et les **sorties de films** (cinéma, numérique, physique). Le bouton indique le nombre de filtres actifs (**Filtres · 1**) ; **Réinitialiser** revient aux réglages par défaut. Le navigateur mémorise vos filtres.
- Sur mobile, le bouton rond de filtre à côté du titre, avec une pastille qui compte les filtres actifs, ouvre une feuille du bas avec le type, les filtres et l'adresse iCal.

Si une instance ne répond pas, une bannière l'indique sans masquer les autres. Un service que vous n'utilisez pas (aucune instance active) n'affiche jamais de bannière.

## États

Chaque sortie affiche son **statut de téléchargement**, par un badge à son libellé sur fond teinté :

| Couleur | Statut     | Signification                                                                                                                                                                                                           |
| ------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vert    | Téléchargé | Le fichier est présent.                                                                                                                                                                                                 |
| Bleu    | En cours   | Le film, l'épisode, l'album ou le livre est dans la file de l'instance.                                                                                                                                                 |
| Orange  | Manquant   | Sorti (ou diffusé) et suivi, sans fichier. Pour un film, « sorti » suit sa disponibilité minimale dans Radarr : annoncé, en salle, ou sorti (sortie numérique ou physique, à défaut 90 jours après la sortie en salle). |
| Bleu    | À venir    | Suivi, pas encore sorti.                                                                                                                                                                                                |
| Gris    | Non suivi  | Non suivi et sans fichier (masqué par défaut).                                                                                                                                                                          |

### Tomes Audible

Chaque compte voit les tomes de **ses propres** suivis [Audible](./audible.md), lus dans ce que Hubarr connaît déjà (le calendrier n'interroge jamais Audible). Seuls les tomes à date de sortie connue apparaissent ; un tome à date inconnue, non. Une carte donne le titre du tome, la série suivie et le numéro du tome (sinon l'auteur) et le marché, et le badge indique **Annoncé** (bleu, date à venir) ou **Disponible** (vert, date atteinte) ; pour le filtre des statuts, ils comptent comme **À venir** et **Téléchargé**. Un tome suivi deux fois (sa série et lui-même) n'apparaît qu'une fois. Un clic ouvre le suivi sur la page Audible. Rien n'apparaît si le service Audible est désactivé ou si vous ne suivez rien.

## Abonnement iCal

Le bouton **iCal** donne l'adresse du flux : `https://votre-hubarr/calendrier.ics`. Ajoutez-la comme calendrier abonné dans votre application (Apple Calendrier, Thunderbird…). Le flux couvre 30 jours passés et 180 jours à venir, albums, livres et vos tomes Audible compris (avec un lien vers le livre sur Audible) ; chaque événement garde le même identifiant d'une instance à l'autre, l'application le met donc à jour au lieu de le dupliquer.

::: warning Session requise
Le flux exige une session Hubarr : il fonctionne dans un navigateur connecté, mais pas encore dans les applications qui ne transmettent pas le cookie de session.
:::
