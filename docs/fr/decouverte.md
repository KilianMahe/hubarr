# Découverte et watchlist

La découverte (`/decouverte`, onglet **Découverte** de l'[**Accueil**](./premier-demarrage.md#accueil)) explore le catalogue de [TMDB](https://www.themoviedb.org/) et indique, sur chaque affiche, si le titre est déjà dans une de vos bibliothèques : un point et un libellé en bas de l'affiche (en bibliothèque, manquant, annoncé, en salles, partiel, non suivi, ou **Absent**). Sous l'affiche : le titre, puis l'année et la note TMDB.

## Configurer TMDB

1. Créez une clé d'API sur [themoviedb.org](https://www.themoviedb.org/settings/api) (gratuite).
2. Dans Hubarr, ouvrez **Paramètres → Services → TMDb**, collez la clé, **Tester**, puis enregistrez.
3. La langue des titres et des synopsis se règle dans **Paramètres → Langues**.

## Accueil et recherche

Sous le champ de recherche, quatre chips partagent l'accueil de la découverte ; seules les rangées de la chip affichée sont chargées. La chip est gardée dans l'adresse (`/decouverte?onglet=tendances`) : elle se met en favori et survit au rechargement. Sans elle, **Pour vous** s'ouvre, ou **Tendances** quand Pour vous n'a encore rien à montrer.

- **Pour vous** :
  - **Recommandé pour vous**, en premier : recommandations TMDB des 20 derniers titres que vous avez regardés, sur toutes les sources reliées à votre compte : Tracearr (voir [Tracearr](./tracearr.md#vu)), et Plex, Emby ou Jellyfin quand vous pouvez ouvrir votre onglet **Mon Plex / Mon Emby / Mon Jellyfin**. Une série compte une fois, quel que soit le nombre d'épisodes vus. Les titres recommandés par plusieurs d'entre eux passent devant, puis les plus populaires ; les titres déjà vus sont écartés, ceux d'une bibliothèque restent, marqués, car posséder un titre ne veut pas dire l'avoir vu. Le survol d'une affiche dit pourquoi elle est proposée (**Parce que vous avez regardé…**). La rangée montre les 20 premières ; **Tout voir** ouvre la page [Recommandé pour vous](#recommande-pour-vous). La liste est calculée à l'ouverture et gardée 3 heures pour votre compte ; l'état en bibliothèque de chaque titre est toujours à jour. La même liste fait le widget **Recommandé pour vous** du [tableau de bord](./tableau-de-bord.md#widgets-supplementaires) ;
  - **D'après votre bibliothèque** : recommandations tirées de vos derniers ajouts ;
  - **Pour « dossier »** : une rangée par dossier racine de vos instances Radarr et Sonarr, par exemple **Pour « Enfants »**, avec l'instance en sous-titre (« dossier de Films »). Les dossiers de même nom dans Radarr, ou dans Sonarr, partagent une seule rangée, avec toutes les instances concernées en sous-titre. Elle réunit les recommandations TMDB des derniers titres ajoutés au dossier (20 au plus), place d'abord ceux que plusieurs d'entre eux recommandent, et écarte les titres déjà en bibliothèque. Les rangées sont calculées en arrière-plan et rafraîchies toutes les 6 heures ; un titre que vous ajoutez en disparaît aussitôt ;
  - **Consultés récemment** (gardés dans le navigateur).
- **Tendances** : le **n° 1 des tendances de la semaine** dans un bloc compact (affiche, titre, type, année, note, synopsis), avec **Ajouter à [instance]** : la flèche voisine liste vos instances Radarr (ou Sonarr), celle par défaut marquée, et la fenêtre d'ajout s'ouvre sur l'instance choisie ; **Ajouter à la watchlist** est à côté. Puis les tendances de la semaine, films et séries populaires, prochaines sorties ciné, séries en cours de diffusion.
- **Les mieux notés** : films et séries les mieux notés.
- **Par année** : **Populaires en [année]**, les films ou les séries les plus populaires d'une année, choisie dans le sélecteur de la rangée (l'année en cours par défaut), avec les titres déjà en bibliothèque marqués.

Chaque affiche porte son état en bibliothèque ; un titre demandé dans Seerr et pas encore en bibliothèque est marqué **Demandé** (les demandes Seerr sont relues au plus une fois par minute, et aussitôt après une action sur Seerr depuis Hubarr). **Tout voir**, au bout d'une rangée de Tendances ou des mieux notés, ouvre la liste TMDB entière en grille (`/decouverte/section/popular-movies`…), avec **Charger plus**.

Pendant une recherche, les résultats remplacent les chips.

Sur ordinateur, les affiches suivent la même grille partout dans Découvrir (huit par ligne sur un écran de 1920 px, six à 1440 px) ; une rangée qui a **Tout voir →** s'arrête à une ligne, la suite étant sur sa page. Sur mobile, les rangées défilent de côté jusqu'aux bords de l'écran. Les rangées n'ont pas de barre de défilement : des flèches à leurs bords les font défiler, sur ordinateur comme sur mobile, et chaque flèche disparaît en bout de rangée ; sur écran tactile, une rangée se fait aussi glisser au doigt.

- La **recherche** (touche `/` pour y aller) classe les résultats par pertinence : titre exact, titre qui commence par la requête, popularité ; une année tapée (« dune 1984 ») choisit la bonne version. Elle corrige les fautes de frappe (« interstelar » → _Interstellar_) et propose « Vouliez-vous dire… » quand elle trouve peu ; le lien **Chercher plutôt** revient à la requête exacte. Une personne connue prend la première place quand on tape son nom.
- Filtres : type (tous, films, séries ou **Animés**), genre, note minimale et tri, à côté du champ de recherche ; sur mobile, le bouton de filtre les ouvre dans une feuille du bas, avec un badge qui compte ceux qui sont actifs. Sans texte, les filtres parcourent le catalogue (« Charger plus »).
- **Masquer ce que j'ai** n'est pas un filtre de recherche : il garde la vue affichée (sous-onglet de l'accueil ou résultats) et en retire seulement les titres déjà dans une bibliothèque.

## Fiche d'un titre

Une affiche ouvre la fiche : synopsis, distribution, équipe, saisons, plateformes de streaming, classification, critiques, galerie et titres similaires. Son adresse (`/decouverte?detail=movie/603`) se partage. La bande-annonce s'ouvre sur YouTube. Comme la fiche d'un film, elle montre l'état en bibliothèque en badge sur son bandeau, le type, la note, la classification et les genres sur une ligne, l'action principale (**Ajouter à Radarr**, **Demander** ou **Voir dans Films**) en bouton plein et les autres en contour, ses sections en cartes arrondies et les titres similaires en rangée d'affiches.

## Recommandé pour vous

`/decouverte/recommandations` (**Tout voir** sur la rangée de Découvrir ou sur le widget de l'accueil) montre toutes vos recommandations personnelles, 100 au plus, en grille, avec le nombre de titres retenus. Filtres, sur une ligne au-dessus de la grille (sur mobile, dans la feuille **Filtres**, avec le nombre de filtres actifs sur son bouton) :

- **Type** : tout, films ou séries ;
- **Genre** : seulement les genres des titres recommandés ;
- **Année** : une décennie (« Années 2020 ») ou une année précise, parmi celles des recommandations ;
- **D'après** : l'un des titres que vous avez regardés, pour ne garder que ce qu'il recommande ;
- **Note** : note TMDB minimale ;
- **Tri** : **Plus pertinents** (titres recommandés par le plus de titres regardés d'abord, puis les plus populaires : l'ordre de la rangée), **Plus populaires**, **Mieux notés** ou **Plus récents** ;
- **Masquer ce que j'ai** : écarte les titres déjà en bibliothèque.

**Réinitialiser** efface les filtres. Sans source reliée à votre compte, la page indique comment obtenir des recommandations.

Les administrateurs ajoutent un titre à Radarr ou Sonarr depuis une affiche, une fiche, un aperçu rapide ou la recherche globale : instance cible (celles qui l'ont déjà sont signalées), profil de qualité (celui de l'instance est présélectionné), dossier racine, puis disponibilité minimale et recherche automatique (film), ou type de série, épisodes suivis, dossiers de saison et recherche des manquants (série).

## Demander avec Seerr

Quand [Seerr](./seerr.md) est configuré, un compte avec la **Demande** (ou l'**Écriture**) sur Seerr a un bouton **Demander** sur la fiche d'un titre absent des bibliothèques. La fenêtre indique au nom de qui la demande part dans Seerr (voir [Utilisateur Seerr des demandes](./utilisateurs.md#utilisateur-seerr-des-demandes)) et le quota de cet utilisateur, puis :

- pour un film, envoie la demande ;
- pour une série, liste les saisons (hors épisodes spéciaux) : celles déjà disponibles ou demandées sont affichées sans pouvoir être cochées, les autres sont cochées par défaut.

Sur ordinateur, l'affiche d'un tel titre propose aussi **Demander** au survol quand le compte ne peut pas l'ajouter lui-même à Radarr ou Sonarr.

Les **Options** proposent ensuite le serveur Radarr ou Sonarr de Seerr (hors serveurs 4K ; celui par défaut est présélectionné, et le choix n'apparaît que si Seerr en a plusieurs), puis son profil de qualité, son dossier racine et ses étiquettes, préremplis avec les valeurs par défaut du serveur : choisir un autre serveur charge les siennes. Seerr ne retient ces choix que si l'utilisateur Seerr a la permission **Demandes avancées** (ou **Gérer les demandes**) : sinon, la fenêtre indique que Seerr applique ses réglages par défaut. Une demande envoyée avec la clé d'API de Seerr (sans utilisateur lié) peut toujours choisir. Une permission changée dans Seerr vaut dès la prochaine ouverture de la fenêtre.

Seerr décide de la suite : la demande est approuvée aussitôt ou attend une approbation, selon les droits de l'utilisateur Seerr. Un quota atteint, un titre déjà demandé ou un droit Seerr manquant est expliqué dans la fenêtre. L'affiche indique ensuite **Demandé**.

## Explorateur

TMDB n'a pas de type « animé » : Hubarr considère comme animés les titres du genre Animation dont la langue originale est le japonais, comme lorsqu'il règle le type d'une série sur « anime » avant de l'ajouter à Sonarr.

`/decouverte/explorer` (onglet **Explorer** de l'accueil) filtre TMDB, depuis une carte de filtres (à gauche sur ordinateur), par type (films, séries, ou **Animés** avec un choix séries / films), genres, décennie ou **année** précise (choisir l'une efface l'autre) et tri (populaires, mieux notés, plus récents, box-office), en puces cochées quand elles sont choisies ; **Masquer ce que j'ai** retire aussitôt des résultats les titres déjà dans une bibliothèque. Il recherche aussi une **collection** ou un **acteur** pour afficher tous ses titres.

## Collections

`/decouverte/collections` (onglet **Collections** de l'accueil) liste les collections TMDB (sagas) de vos films : **Vos collections**, celles qui comptent le plus de films de vos bibliothèques Radarr, puis **Collections tendance**, celles des films tendance de la semaine. Chaque affiche indique combien de ses films vous avez, en badge (**2/3**, vert quand elle est complète) et sous son titre (**2 / 3 films**) ; un clic ouvre la collection, avec l'état en bibliothèque de chaque film et l'ajout rapide. La liste est relue au plus toutes les heures.

## Saison d'animés

`/decouverte/animes` (onglet **Saison d'animés** de l'accueil, affiché quand votre compte peut lire une instance Sonarr) importe dans Sonarr toute une saison d'animés d'[AniList](https://anilist.co). Choisissez la saison (**Hiver** : janvier à mars, **Printemps** : avril à juin, **Été** : juillet à septembre, **Automne** : octobre à décembre, période rappelée sous les saisons), l'année et, s'il y en a plusieurs, l'instance Sonarr, puis appuyez sur **Rechercher** : rien n'est chargé avant, ni à l'ouverture de l'onglet (sur la saison en cours), ni quand vous changez un choix. Pendant le chargement, la page affiche l'étape en cours (lecture d'AniList, de la bibliothèque Sonarr et de la table de correspondance, puis recherche des séries dans Sonarr) et le nombre d'animés déjà traités. La saison cherchée reste dans l'adresse : recharger la page ou ouvrir un favori relance sa recherche. Seules les séries TV sont listées, en quatre groupes :

- **Nouvelles séries** : rapprochées d'une série TVDB et absentes de l'instance, cochées par défaut. Les ids TVDB, IMDb et TMDB de la table de correspondance [anime-lists](https://github.com/Fribb/anime-lists) ne sont que des indices : l'un d'eux est retenu quand la bibliothèque de l'instance contient cette série, ou quand la série TVDB qu'il désigne a un titre proche ou une première diffusion à 7 jours au plus de celle d'AniList. Sinon, une recherche Sonarr par titre (anglais d'abord, puis sans numéro de saison ni sous-titre, et enfin tous les autres synonymes d'AniList en lettres latines si rien n'est retenu) retient un résultat au titre identique ou proche et à la première diffusion à 7 jours au plus.
- **À vérifier** : pas de correspondance sûre. La ligne indique combien de séries Sonarr propose (ou que la recherche Sonarr n'a rien trouvé ou a échoué : réessayez plus tard) et reste décochée jusqu'à ce que vous en choisissiez une. **Rapprochement manuel**, sous la ligne, ouvre la fenêtre du choix : **Proposées par Sonarr** liste les candidats de Sonarr avec leur affiche, leur année, leur id TVDB et s'ils sont déjà dans Sonarr ; dessous, **Chercher une autre série** interroge **Sonarr** ou **TMDB** (si TMDB est configuré et lisible par votre compte), par titre (celui d'AniList, cherché dans Sonarr dès l'ouverture quand Sonarr n'a rien proposé) ou par **identifiant TVDB** ou **TMDB**, et montre aussi le titre d'origine. **Choisir** fait d'une série le choix de la ligne (une série trouvée par une recherche rejoint les propositions), coche la ligne et garde la fenêtre ouverte ; la série choisie est marquée **Choisie**, et **Retirer** annule le choix. Une série TMDB est importée par son id TVDB : celle qui n'en a pas est affichée sans pouvoir être choisie. **Mémoriser**, en bas de la fenêtre, garde cette correspondance : aux aperçus suivants, l'animé est directement rapproché de cette série (ligne **Nouvelle** ou **Déjà dans Sonarr**, badge **Mémorisée** et bouton **Oublier**). **Correspondances mémorisées**, à côté des filtres, les liste pour toutes les saisons et toutes les instances Sonarr, et permet d'en oublier une.
- **Déjà dans Sonarr** et **Suites** (nouvelle saison d'une série que vous suivez peut-être déjà) : affichées ; les premières ne sont jamais importées. Une suite dont la série d'origine n'est pas dans Sonarr peut être cochée (décochée par défaut) pour ajouter cette série entière, toutes saisons surveillées ; si sa série d'origine est inconnue, choisissez-la parmi les candidats de Sonarr, comme pour une ligne à vérifier. **Masquer ce qui est déjà dans Sonarr**, à côté de l'année, retire de la liste le premier de ces groupes et les suites d'une série déjà suivie (choix gardé dans l'adresse). Chaque suite indique si sa série d'origine est dans Sonarr (**Série suivie** ou **Série absente de Sonarr**), quand ses ids sont connus. Chaque ligne a un bouton pour copier le titre de l'animé et un lien vers sa page AniList. Une série est reconnue comme déjà présente par son id TVDB, IMDb ou TMDB, même quand la table de correspondance donne un id TVDB périmé.

La carte **Options d'ajout** (à droite sur ordinateur) règle le profil de qualité, le dossier racine et **Rechercher les épisodes tout de suite** ; les séries sont ajoutées avec le type animé. **Importer** (dans la barre flottante sur mobile) ajoute les lignes cochées en une fois, puis un compte rendu liste chaque série importée avec son issue (ajoutée, déjà présente, ou en échec avec la raison) et une notification le résume. Avec l'accès **Lecture** à Sonarr, la page ne montre que l'aperçu.

## Watchlist

L'étoile d'une affiche (au survol de l'affiche sur ordinateur ; sur mobile, dans la fiche du titre) ajoute le titre à la **watchlist**, commune à tous les utilisateurs. La page `/decouverte/watchlist` (onglet **Watchlist** de l'accueil) la filtre (films, séries, texte), la trie, permet d'y noter un commentaire et d'en retirer un titre. Ses affiches suivent celles de Découvrir : état en bibliothèque en badge, type, année et note sous le titre, puis le commentaire et les boutons **Note** et **Retirer**.

## Recherche globale

Pour les administrateurs, la loupe en haut du menu latéral, à côté de la cloche (raccourci `Ctrl+K` ; sur mobile, la loupe du tableau de bord ou la page **Plus**, en plein écran) cherche dans toutes vos bibliothèques puis en ligne via Radarr et Sonarr, avec le statut des sous-titres quand Bazarr est relié. Un résultat ouvre son aperçu rapide ; un titre absent s'ajoute en deux clics. Les dernières recherches sont gardées dans le navigateur.

La recherche dans les bibliothèques couvre les films (Radarr), les séries (Sonarr), les artistes (Lidarr) et les livres (Chaptarr, trouvés aussi par auteur ou par cycle). Elle ignore accents et casse, et tolère les fautes de frappe (« interstelar », « daft punck »), les mots dans le désordre et un mot en cours de frappe. Un titre qui correspond bien (titre identique, ou qui commence par la requête) s'affiche en tête dans une carte **Meilleur résultat**. Des puces sous le champ filtrent par **type** (Tout, Films, Séries, Musique, Livres : seulement les services que vous pouvez lire) et par **état** (**Disponibles** : fichiers présents ; **Manquants**). Une année en fin de requête (« dune 2021 ») filtre sur cette année et affiche une puce **Année** qui la retire ; si aucun titre de cette année ne correspond, l'année compte dans le titre (« blade runner 2049 »). Sans résultat, **Vouliez-vous dire…** propose le titre le plus proche de vos bibliothèques. Un artiste ou un livre ouvre sa fiche.
