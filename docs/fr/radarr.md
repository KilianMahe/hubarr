# Connecter Radarr

Hubarr pilote une ou plusieurs instances [Radarr](https://radarr.video) (v4 ou v5, API v3) : bibliothèque de films, fiches, recherches, file d'attente et pages de suivi. Ces écrans sont réservés aux administrateurs.

## Ajouter l'instance

1. Dans Radarr, copiez la **clé d'API** (_Settings → General → Security_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Radarr** et cliquez sur **Ajouter une instance**.
3. Renseignez un **nom** (« Radarr », « Radarr 4K »…), l'**URL** telle que Hubarr la joint (par exemple `http://radarr:7878` si les deux conteneurs partagent un réseau Docker) et la clé d'API.
4. **Tester** vérifie la connexion ; enregistrez.
5. Facultatif : choisissez le **profil de qualité par défaut**, proposé à chaque ajout de film.

L'identifiant URL (slug) de l'instance apparaît dans les adresses : `/medias/<slug>/films`. Avec plusieurs instances, chacune a sa ligne sous **Films** dans le menu latéral, avec son carré de couleur. Le menu latéral indique aussi le nombre de films de chaque instance, actualisé toutes les cinq minutes depuis le cache de la bibliothèque.

::: tip Accès réseau
Hubarr interroge Radarr depuis son conteneur : `localhost` désigne Hubarr lui-même. Utilisez le nom du service Docker ou l'adresse de la machine hôte. Les adresses de votre réseau local sont acceptées.
:::

## Bibliothèque

Sur ordinateur, l'en-tête de la page **Films** montre la vignette de Radarr, **Films** au-dessus du nom de l'instance, puis le nombre de films, la taille de la bibliothèque, la version de Radarr, le dossier racine (**+N** s'il y en a plusieurs), son espace libre et **Opérationnel** (ou **Injoignable**, en rouge) ; **Ajouter**, un menu **⋮** (tout actualiser, synchronisation RSS) et les paramètres de l'instance sont à droite. Sur mobile, le titre **Films** porte le nombre de films, avec des boutons ronds pour rechercher, changer d'affichage, ouvrir le menu **⋮** (qui contient aussi **Mode sélection**) et les paramètres ; avec plusieurs instances, le sélecteur à côté de **Films** (contrôle segmenté sur mobile) change d'instance sur la même page. La page présente ensuite la **file d'attente** (repliable, actualisée toutes les deux secondes) et les avertissements de Radarr (aucun indexeur actif, problèmes de santé, imports bloqués). Chaque avertissement se ferme d'une croix : il reste masqué sur cet appareil tant que son texte ne change pas. Les avertissements ne s'affichent qu'avec l'accès **Écriture** à l'instance.

- **Puces de statut** (tous, suivis, téléchargés, manquants, non suivis), avec les compteurs que fournit Radarr ; celui des manquants est orange, la puce choisie est inversée. **Cutoff qualité** et **Collections** ferment la rangée et ouvrent ces pages de l'instance. Elles suivent la recherche et **Filtres** sur grand écran, et passent sur leur propre rangée sur un écran plus étroit et sur mobile, où elles défilent.
- **Recherche et filtres** : qualité, genre, langue et tri sont dans un panneau ouvert par **Filtres** (sa pastille compte les filtres actifs ; il s'ouvre de lui-même quand un filtre est actif). Chaque filtre actif s'affiche en puce sous la barre d'outils (**Qualité : Bluray-1080p**…), retirée par sa croix ; **Tout effacer** les retire ensemble. Les critères sont gardés dans l'adresse de la page : un marque-page retrouve la même sélection. Sur mobile, le champ de recherche s'ouvre par le bouton rond de recherche à côté du titre, et le bouton flottant **Filtrer · Trier** au-dessus du dock ouvre les filtres (avec le nombre de filtres actifs).
- **Langue manquante** : choisissez une langue (celle de l'interface vient en premier) pour lister les films dont le fichier ne l'a pas ; **Manque** précise **Ni audio ni sous-titre** (par défaut : les films à remplacer ou à sous-titrer), **Audio** ou **Sous-titre**. Hubarr lit les pistes trouvées par Radarr dans chaque fichier : langues audio et sous-titres intégrés, plus les sous-titres externes (`.srt`) connus de Bazarr quand il couvre votre unique instance Radarr. Sinon, une note sous les filtres indique que les sous-titres externes ne sont pas pris en compte. Les films sans fichier, les fichiers pas encore analysés par Radarr et, pour un critère sur l'audio, les fichiers sans langue audio renseignée sont écartés. Le filtre actif s'affiche en puce (**Langue manquante : Français (ni audio ni sous-titre)**) et les actions sur le filtre s'y appliquent. Ce filtre est distinct de **Langue**, la langue de la release annoncée par Radarr.
- **Vues** : grille, mur d'affiches, liste détaillée, tableau ou étagères par statut, à choisir avec les boutons à icône avant **Mode sélection** sur ordinateur, ou le bouton **Affichage** à côté du titre sur mobile. La page s'ouvre sur la vue choisie dans votre **profil** (par défaut, grille sur ordinateur et liste détaillée sur mobile) ; une vue choisie dans le menu ne vaut que pour la visite en cours.
- **Affiches** : grandes affiches arrondies (sept par rangée sur un écran de 1920 px, deux sur mobile), le badge d'état en haut à gauche et le bouton de suivi en haut à droite, puis le titre et l'année ; sur mobile, l'année est suivie de la qualité, ou de **Manquant** sans fichier. La qualité figure aussi dans l'info-bulle.
- **Marque-page** d'une affiche : suivre ou ne plus suivre le film sans ouvrir sa fiche.
- **Ajouter** : recherche d'un film par titre. Chaque résultat propose **Voir** (sa fiche TMDB, ou sa fiche Hubarr si le film est déjà dans Radarr) et **Ajouter**, qui ouvre le formulaire : le film en tête, puis ses réglages en deux groupes, **Bibliothèque** (dossier racine, profil de qualité) et **Suivi** (recherche automatique). Le compte rendu de l'ajout reste affiché, avec **Voir** pour ouvrir la fiche du film. **Retour** revient aux résultats en conservant la recherche ; la croix ferme la fenêtre. Après l'ajout, Hubarr suit la recherche de Radarr pendant une minute. Avant toute saisie, la fenêtre propose les films tendance de la semaine (si TMDB est configuré) : un clic lance la recherche du titre et ouvre son formulaire. Le bouton **Ajouter** d'une fiche TMDB ouverte par **Voir** mène aussi au formulaire.
- **Mode sélection** : modifier (suivi, profil, disponibilité, dossier racine), étiqueter, renommer les fichiers ou supprimer plusieurs films à la fois. Sur ordinateur, Maj+clic sélectionne une plage.
- **Actions sur le filtre** : actualiser les films filtrés, ou lancer la recherche des films manquants du filtre.
- **Tout actualiser** et **synchronisation RSS**, suivies jusqu'à leur fin.

### File d'attente

La file a son onglet, **File d'attente** (`/medias/<slug>/films/file-attente`) ; elle reste aussi en tête de la bibliothèque, repliée. Dans l'onglet, le titre d'un film ouvre sa fiche, et **Actualiser la liste** demande à Radarr de relire ses clients de téléchargement, puis relit la file.

Chaque téléchargement montre sa progression, son état (en cours, en attente d'import, import bloqué…) et les messages de Radarr. Chaque ligne propose :

- **Page de la release** (icône de flèche, aussi en **Lecture**) : ouvre la page de la release sur son indexeur, dans un nouvel onglet, comme Radarr l'affiche sous _URL d'informations_ ; aussi sur un téléchargement bloqué. Absente quand Radarr ne la connaît pas (release manuelle, indexeur sans page, historique purgé) ;
- **Actualiser & scanner** : Radarr relit les informations du film et analyse ses fichiers sur le disque ;
- **Gérer l'import** (icône de clé, en orange sur un import bloqué, un avertissement ou une erreur) : la même fenêtre que le tableau de bord, pour corriger le film, la qualité et les langues de chaque fichier avant un import manuel, ou retirer le téléchargement (voir [Imports bloqués](./tableau-de-bord#imports-bloques)) ;
- **forcer le téléchargement** d'un élément retardé, et le **supprimer** (en le retirant aussi du client de téléchargement, ou en l'ajoutant à la liste de blocage).

Aucune action ne porte sur toute la file : chaque téléchargement se traite sur sa ligne. Quand un film quitte la file, la bibliothèque est mise à jour.

## Fiche d'un film

Un clic sur un film ouvre sa **page**. Un bandeau sombre à la lueur chaude (le même en thème clair et sombre, sur l'image de fond du film quand il y en a une ; une carte arrondie sur ordinateur) réunit le retour, le fil d'Ariane (**Films / ● instance / titre**, sur ordinateur), l'affiche (un clic l'affiche en grand, fermée par la croix, un clic ou Échap), la pastille d'état (téléchargé, manquant, pas encore disponible, avec le suivi, la qualité et la taille), le titre, une ligne avec la durée, la classification, les genres et les liens (IMDb, TMDB, Plex), les chiffres clés (date de sortie, notes, qualité, taille) : **Sortie** donne la sortie au cinéma, à défaut la première sortie numérique ou physique ; un film pas encore sorti affiche **Sortie annoncée** avec la prochaine date annoncée et son type (cinéma, numérique, physique), puis les actions sur ordinateur : **Rechercher**, **Recherche interactive**, **Suivre**, et l'actualisation en icône. Des onglets suivent, sous le bandeau, gardés dans l'adresse (`?onglet=historique`…) et défilants sur mobile :

- **Aperçu** : synopsis et sous-titres, le fichier (ou, sans fichier, pourquoi et ce que Radarr fera ; sa ligne **Release** mène à la page de la release sur l'indexeur, tirée de l'historique du film), les derniers évènements de l'historique, la distribution en puces avatar (photo ou initiales, personnage ; **Tout voir** au-delà de 12) et les suggestions ;
- **Fichiers** : informations techniques, extras, renommage et gestion des fichiers ;
- **Historique** : tous les évènements en frise (un point coloré selon le type d'évènement, l'ancienneté, puis la qualité, l'indexeur et le client de téléchargement en police mono, et la release), et la liste de blocage du film ;
- **Distribution** : distribution et équipe ;
- **Réglages** : le formulaire de modification, les titres alternatifs et la suppression ; masqué avec le seul accès **Lecture**.

Sur mobile, l'affiche et le titre partagent le bandeau, et une barre flottante remplace le dock : **Rechercher**, puis la recherche interactive et le suivi (plein quand le film est suivi) en boutons arrondis, l'actualisation et la modification (onglet **Réglages**) dans son menu **⋮**. Dans l'onglet **Aperçu**, le synopsis occupe toute la largeur, puis **Fichier** et **Historique** côte à côte sur ordinateur, puis la distribution en cartes de personnes. Son adresse, `/medias/<slug>/films/<id>`, peut être partagée ou mise en favori ; les anciennes adresses en `?open=<id>` y mènent toujours. Les releases s'ouvrent en panneau, par le bas sur mobile.

- **Rechercher** : Radarr interroge ses indexeurs ; si rien n'est retenu, Hubarr interroge directement les indexeurs et télécharge la meilleure release acceptée par le profil.
- **Recherche interactive** : toutes les releases trouvées (jusqu'à 90 secondes), les plus pertinentes d'abord (acceptées, puis le classement de Radarr lui-même : qualité, score des formats personnalisés, protocole, priorité de l'indexeur, seeders), triables par colonne (un troisième clic sur un en-tête revient à la pertinence), avec le détail du score des formats personnalisés et la raison d'un refus ; téléchargez celle de votre choix.
- **Actualiser et scanner**, **suivre**, **retirer de Radarr**, **supprimer le fichier** ou **tout supprimer**.
- **Nommage** : nom actuel et nom attendu par Radarr, renommage en un clic.
- **Modifier** : suivi, disponibilité minimale, profil, chemin (avec un explorateur des dossiers du serveur Radarr) et étiquettes.
- **Gérer les fichiers** : qualité, langues et groupe de release de chaque fichier.
- Distribution et équipe (le marque-page d'une personne crée dans Radarr une liste d'import qui ajoutera ses films), titres alternatifs, historique et liste de blocage du film.
- **Recommandations** et **Similaires** (si TMDB est configuré) : deux rangées de titres TMDB, ceux déjà en bibliothèque marqués. Un film possédé ouvre sa fiche Hubarr ; un autre ouvre sa fiche TMDB, d'où l'ajouter.

## Pages de l'instance

Sur ordinateur, les onglets en haut de chaque page mènent aux autres pages. Sur mobile, un contrôle segmenté sous le titre donne accès à **Films**, **Manquants**, **File** (file d'attente) et **Serveur** ; ce dernier onglet regroupe l'historique, les autres pages et les commandes de l'instance (tout actualiser, synchronisation RSS, rechercher tous les manquants). Le bouton flottant **+** ajoute un film depuis n'importe quelle page de l'instance.

| Page        | Contenu                                                                               |
| ----------- | ------------------------------------------------------------------------------------- |
| Historique  | Évènements de Radarr, filtrables (capturé, importé, échec, supprimé, renommé)         |
| Blocklist   | Releases bloquées, suppression unitaire ou groupée                                    |
| Manquants   | Films suivis sans fichier ; recherche film par film ou de tous les manquants          |
| Cutoff      | Films sous le seuil de qualité de leur profil ; « Améliorer » relance une recherche   |
| Collections | Collections TMDb, suivi, films absents à ajouter                                      |
| Système     | Version, santé, espace disque, clients de téléchargement, indexeurs, journaux récents |

L'historique et la liste de blocage montrent d'abord les plus récents ; un clic sur un en-tête (date, film, et pour la liste de blocage source et indexeur) trie la colonne, un second l'inverse, et le champ de recherche filtre par titre de film. Les manquants se filtrent par titre, profil de qualité et état (sortis, en salles, annoncés ; un film est sorti une fois disponible en numérique ou en physique, un film sorti seulement en salles reste en salles), et se trient par date de sortie, date d'ajout, titre ou année (sortie la plus récente d'abord par défaut) ; **Rechercher tous les manquants** porte toujours sur tous les films manquants de l'instance. Le cutoff se filtre par titre et par profil de qualité, les collections par titre et par état (suivies, non suivies, avec des films manquants). Ces critères restent dans l'adresse de la page.

Chaque page porte son titre et son compteur à gauche, son champ de recherche et ses actions à droite. L'historique et la liste de blocage sont des tableaux sur ordinateur ; sur mobile, ils listent une entrée par ligne (film et évènement ou qualité, puis date et indexeur, puis la release), sans défilement horizontal.

## En cas de problème

- **« Impossible de contacter Radarr »** : l'URL n'est pas joignable depuis le conteneur Hubarr, ou Radarr est arrêté. Le bandeau de la page donne la cause ; **Réessayer** relance la vérification.
- **Clé refusée** : le test de connexion l'indique ; recopiez la clé d'API.
- **Recherche interactive trop longue** : certains indexeurs sont lents ; Hubarr abandonne au bout de 90 secondes et l'indique.
- **Bibliothèque volumineuse** : la liste est gardée en cache et rafraîchie en arrière-plan ; une modification faite dans Hubarr apparaît aussitôt, une modification faite dans Radarr en moins d'une minute.

## Administration

Les réglages de l'instance (qualité, indexeurs, clients, nommage, sauvegardes…) s'ouvrent depuis **Paramètres → Services → Radarr**, icône **Paramètres** de l'instance : voir [Administration Radarr et Sonarr](./administration-arr.md).
