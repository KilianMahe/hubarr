# Découverte et watchlist

La découverte (`/decouverte`, onglet **Découverte** de l'[**Accueil**](./premier-demarrage.md#accueil)) explore le catalogue de [TMDB](https://www.themoviedb.org/) et indique, sur chaque affiche, si le titre est déjà dans une de vos bibliothèques : un point et un libellé en bas de l'affiche (en bibliothèque, manquant, annoncé, en salles, partiel, non suivi, ou **Absent**). Sous l'affiche : le titre, puis l'année et la note TMDB.

## Configurer TMDB

1. Créez une clé d'API sur [themoviedb.org](https://www.themoviedb.org/settings/api) (gratuite).
2. Dans Hubarr, ouvrez **Paramètres → Services → TMDb**, collez la clé, **Tester**, puis enregistrez.
3. La langue des titres et des synopsis se règle dans **Paramètres → Langues**.

## Accueil et recherche

Sous le champ de recherche, quatre chips partagent l'accueil de la découverte ; seules les rangées de la chip affichée sont chargées. La chip est gardée dans l'adresse (`/decouverte?onglet=tendances`) : elle se met en favori et survit au rechargement. Sans elle, **Pour vous** s'ouvre, ou **Tendances** quand Pour vous n'a encore rien à montrer.

- **Pour vous** :
  - **D'après votre bibliothèque** : recommandations tirées de vos derniers ajouts ;
  - **D'après ce que tu as regardé** : recommandations tirées des derniers titres regardés, quand votre compte est associé à Tracearr (voir [Tracearr](./tracearr.md#vu)). Les titres déjà vus sont écartés ; ceux d'une bibliothèque restent, marqués, car posséder un titre ne veut pas dire l'avoir vu ;
  - **Pour « dossier »** : une rangée par dossier racine de chaque instance Radarr et Sonarr par exemple **Pour « Enfants »**, avec l'instance en sous-titre (« dossier de Films »). Elle réunit les recommandations TMDB des derniers titres ajoutés au dossier (20 au plus), place d'abord ceux que plusieurs d'entre eux recommandent, et écarte les titres déjà en bibliothèque. Les rangées sont calculées en arrière-plan et rafraîchies toutes les 6 heures ; un titre que vous ajoutez en disparaît aussitôt ;
  - **Consultés récemment** (gardés dans le navigateur).
- **Tendances** : le **n° 1 des tendances de la semaine** dans un bloc compact (affiche, titre, type, année, note, synopsis), avec **Ajouter à [instance]** : la flèche voisine liste vos instances Radarr (ou Sonarr), celle par défaut marquée, et la fenêtre d'ajout s'ouvre sur l'instance choisie ; **Ajouter à la watchlist** est à côté. Puis les tendances de la semaine, films et séries populaires, prochaines sorties ciné, séries en cours de diffusion.
- **Les mieux notés** : films et séries les mieux notés.
- **Par année** : **Populaires en [année]**, les films ou les séries les plus populaires d'une année, choisie dans le sélecteur de la rangée (l'année en cours par défaut), avec les titres déjà en bibliothèque marqués.

Chaque affiche porte son état en bibliothèque ; un titre demandé dans Seerr et pas encore en bibliothèque est marqué **Demandé** (les demandes Seerr sont relues au plus une fois par minute, et aussitôt après une action sur Seerr depuis Hubarr). **Tout voir**, au bout d'une rangée de Tendances ou des mieux notés, ouvre la liste TMDB entière en grille (`/decouverte/section/popular-movies`…), avec **Charger plus**.

Pendant une recherche, les résultats remplacent les chips.

Les rangées n'ont pas de barre de défilement : des flèches à leurs bords les font défiler, sur ordinateur comme sur mobile, et chaque flèche disparaît en bout de rangée ; sur écran tactile, une rangée se fait aussi glisser au doigt.

- La **recherche** (touche `/` pour y aller) classe les résultats par pertinence : titre exact, titre qui commence par la requête, popularité ; une année tapée (« dune 1984 ») choisit la bonne version. Elle corrige les fautes de frappe (« interstelar » → _Interstellar_) et propose « Vouliez-vous dire… » quand elle trouve peu ; le lien **Chercher plutôt** revient à la requête exacte. Une personne connue prend la première place quand on tape son nom.
- Filtres : type (tous, films, séries ou **Animés**), genre, note minimale et tri, à côté du champ de recherche ; sur mobile, le bouton de filtre les ouvre dans une feuille du bas, avec un badge qui compte ceux qui sont actifs. Sans texte, les filtres parcourent le catalogue (« Charger plus »).
- **Masquer ce que j'ai** n'est pas un filtre de recherche : il garde la vue affichée (sous-onglet de l'accueil ou résultats) et en retire seulement les titres déjà dans une bibliothèque.

## Fiche d'un titre

Une affiche ouvre la fiche : synopsis, distribution, équipe, saisons, plateformes de streaming, classification, critiques, galerie et titres similaires. Son adresse (`/decouverte?detail=movie/603`) se partage. La bande-annonce s'ouvre sur YouTube.

## Ajout rapide

Les administrateurs ajoutent un titre à Radarr ou Sonarr depuis une affiche, une fiche, un aperçu rapide ou la recherche globale : instance cible (celles qui l'ont déjà sont signalées), profil de qualité (celui de l'instance est présélectionné), dossier racine, puis disponibilité minimale et recherche automatique (film), ou type de série, épisodes suivis, dossiers de saison et recherche des manquants (série).

## Demander avec Seerr

Quand [Seerr](./seerr.md) est configuré, un compte avec la **Demande** (ou l'**Écriture**) sur Seerr a un bouton **Demander** sur la fiche d'un titre absent des bibliothèques. La fenêtre indique au nom de qui la demande part dans Seerr (voir [Utilisateur Seerr des demandes](./utilisateurs.md#utilisateur-seerr-des-demandes)) et le quota de cet utilisateur, puis :

- pour un film, envoie la demande ;
- pour une série, liste les saisons (hors épisodes spéciaux) : celles déjà disponibles ou demandées sont affichées sans pouvoir être cochées, les autres sont cochées par défaut.

Les **Options** proposent ensuite le serveur Radarr ou Sonarr de Seerr (hors serveurs 4K ; celui par défaut est présélectionné, et le choix n'apparaît que si Seerr en a plusieurs), puis son profil de qualité, son dossier racine et ses étiquettes, préremplis avec les valeurs par défaut du serveur : choisir un autre serveur charge les siennes. Seerr ne retient ces choix que si l'utilisateur Seerr a la permission **Demandes avancées** (ou **Gérer les demandes**) : sinon, la fenêtre indique que Seerr applique ses réglages par défaut. Une demande envoyée avec la clé d'API de Seerr (sans utilisateur lié) peut toujours choisir.

Seerr décide de la suite : la demande est approuvée aussitôt ou attend une approbation, selon les droits de l'utilisateur Seerr. Un quota atteint, un titre déjà demandé ou un droit Seerr manquant est expliqué dans la fenêtre. L'affiche indique ensuite **Demandé**.

## Explorateur

TMDB n'a pas de type « animé » : Hubarr considère comme animés les titres du genre Animation dont la langue originale est le japonais, comme lorsqu'il règle le type d'une série sur « anime » avant de l'ajouter à Sonarr.

`/decouverte/explorer` (onglet **Explorer** de l'accueil) filtre TMDB par type (films, séries, ou **Animés** avec un choix séries / films), genres, décennie ou **année** précise (choisir l'une efface l'autre) et tri (populaires, mieux notés, plus récents, box-office) ; **Masquer ce que j'ai** retire aussitôt des résultats les titres déjà dans une bibliothèque. Il recherche aussi une **collection** ou un **acteur** pour afficher tous ses titres.

## Collections

`/decouverte/collections` (onglet **Collections** de l'accueil) liste les collections TMDB (sagas) de vos films : **Vos collections**, celles qui comptent le plus de films de vos bibliothèques Radarr, puis **Collections tendance**, celles des films tendance de la semaine. Chaque tuile indique combien de ses films vous avez (**2 / 3 films**) ; un clic ouvre la collection, avec l'état en bibliothèque de chaque film et l'ajout rapide. La liste est relue au plus toutes les heures.

## Watchlist

L'étoile d'une affiche (au survol de l'affiche sur ordinateur ; sur mobile, dans la fiche du titre) ajoute le titre à la **watchlist**, commune à tous les utilisateurs. La page `/decouverte/watchlist` (onglet **Watchlist** de l'accueil) la filtre (films, séries, texte), la trie, permet d'y noter un commentaire et d'en retirer un titre.

## Recherche globale

Pour les administrateurs, **Rechercher…** dans le menu latéral (raccourci `Ctrl+K` ; sur mobile, la loupe du tableau de bord ou la page **Plus**, en plein écran) cherche dans toutes vos bibliothèques puis en ligne via Radarr et Sonarr, avec le statut des sous-titres quand Bazarr est relié. Un résultat ouvre son aperçu rapide ; un titre absent s'ajoute en deux clics. Les dernières recherches sont gardées dans le navigateur.
