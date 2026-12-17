# Connecter Chaptarr

Hubarr pilote un serveur [Chaptarr](https://github.com/Chaptarr/chaptarr) (API native v1) dans une page **Livres** : livres et livres audio dans une seule bibliothèque, fiches des auteurs et des livres, recherche et ajout de livres, sorties et file d'attente.

## Ajouter le service

1. Dans Chaptarr, copiez la **clé d'API** (_Settings → General → Security_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Chaptarr** et saisissez l'**URL** telle que Hubarr la joint (par exemple `http://chaptarr:8789` quand les deux conteneurs partagent un réseau Docker) et la clé d'API.
3. **Tester** vérifie la connexion ; enregistrez.

Chaptarr est un service unique, sans instances : la page se trouve à `/livres`, sous **Livres** dans le menu latéral (page **Plus** sur mobile). L'accès se donne dans **Paramètres → Utilisateurs** comme pour les autres services : la lecture pour consulter, l'écriture pour suivre, rechercher, ajouter ou supprimer.

::: tip Accès réseau
Hubarr appelle Chaptarr depuis son propre conteneur : `localhost` désigne Hubarr lui-même. Utilisez le nom du service Docker ou l'adresse de la machine hôte.
:::

## Bibliothèque

Chaptarr garde une entrée par format : un même titre peut exister en **livre** (ebook) et en **livre audio**, chacun avec ses fichiers et son suivi. La page **Livres** les montre dans une seule liste, avec un badge sur chaque couverture.

- **Type de média** en segmenté (**Tous**, **Livres**, **Livres audio**), avec les nombres.
- **Filtres** (tous, suivis, non suivis, manquants, présents), en puces avec leurs compteurs.
- **Recherche** par titre, auteur ou série (sans tenir compte des accents) et **tri** par titre, auteur, date d'ajout, date de parution ou taille. Les critères restent dans l'adresse de la page.
- **Couvertures** : sous chacune, le point d'état (présent, manquant, en téléchargement, à paraître, non suivi) et l'auteur. Le **marque-page** suit ou ne suit plus le livre sans l'ouvrir.
- **Vues** : **Grille**, **Mur** (couvertures plus petites, sans légende), **Étendu** (une ligne par livre avec son auteur, son année, sa taille, son état et son type de média, et le marque-page) ou **Tableau** (titre, auteur, année, type de média, taille, état), à choisir avec les boutons à icône après le tri sur ordinateur, ou le bouton **Affichage** sur mobile. La page s'ouvre sur la vue choisie dans votre **profil** (**Profil → Préférences d'affichage** ; par défaut la grille, sur mobile aussi) ; une vue choisie sur la page ne vaut que pour la visite en cours.
- **Ajouter un livre** (bouton sur ordinateur, bouton flottant **+** sur mobile) : choisissez **Livre** ou **Livre audio**, puis cherchez dans le serveur de métadonnées de Chaptarr par titre, auteur ou ISBN (deux lettres au moins). Un exemplaire du format choisi déjà dans la bibliothèque ouvre sa fiche ; un autre résultat ouvre le formulaire : dossier racine, profil de qualité et profil de métadonnées de ce format, **Suivre ce livre** et **Rechercher le livre maintenant**. Seul le livre choisi, au format choisi, est suivi : quand son auteur est nouveau, Chaptarr peut ajouter aussi ses autres livres (le reste de la série, par exemple), qui restent non suivis. La recherche part une fois le livre suivi.

Chaptarr peut répondre à un ajout de plusieurs façons, que Hubarr montre telles quelles :

- **Ajouté** : la fiche du nouveau livre s'ouvre.
- **En attente** : Chaptarr prépare encore les métadonnées. Ce n'est pas un échec : le livre apparaît dans la bibliothèque dès qu'elles sont prêtes.
- **Plusieurs exemplaires possibles** : le titre correspond à plusieurs exemplaires déjà connus de Chaptarr ; Hubarr les liste (format, narrateur, fichiers) et ouvre celui que vous choisissez.
- **Refusé** : le serveur de métadonnées refuse ce titre (une intégrale, par exemple). Le motif s'affiche et l'ajout n'est pas retenté.
- **Serveur de métadonnées indisponible** : le serveur de métadonnées de Chaptarr ne répond pas pour l'instant ; réessayez quelques minutes plus tard.

## Fiche d'un livre

Un clic sur un livre ouvre sa fiche, à `/livres/<id>` : couverture, état, format, auteur (lien vers sa fiche, repris dans le fil d'Ariane), date de parution, série, nombre de pages ou durée, narrateur, taille et genres, puis **Rechercher ce livre**, **Suivre** et **Supprimer le livre** (avec ou sans ses fichiers, et au besoin ajouté à la liste d'exclusion d'import). Le résumé suit, puis les fichiers présents avec leur chemin, leur qualité et leur taille. Sur mobile, une barre fixée en bas reprend les actions. Sur la fiche d'un livre, **Suivre sur Audible** suit le livre ou sa série sur [Audible](./audible.md#suivre-depuis-chaptarr) quand ce service est activé.

Quand [BookOrbit](./bookorbit.md) est configuré et lisible par votre compte, la fiche d'un livre affiche **Dans BookOrbit** à côté de son format si le livre est dans votre bibliothèque BookOrbit, avec votre progression (**Dans BookOrbit · 64 %**), ou **lu** une fois terminé ; la puce ouvre la fiche BookOrbit du livre dans Hubarr. Hubarr cherche le livre par son titre dans BookOrbit, puis le reconnaît par son ASIN Audible, son ISBN, ou son titre et son auteur (même format seulement : un ebook de Chaptarr n'est pas associé à un livre audio de BookOrbit). Le survol de la puce indique ce qui l'a reconnu. Le résultat est gardé 10 minutes.

## Auteurs

L'onglet **Auteurs** (`/livres/auteurs`) montre chaque auteur avec son portrait, les livres présents sur les livres connus et son nombre de livres ; un champ de recherche filtre la liste. La fiche d'un auteur (`/livres/auteurs/<id>`) montre la biographie, les genres et les liens, le suivi de **chaque format** configuré pour l'auteur (livres, livres audio), **Rechercher les livres suivis**, **Actualiser et scanner** et **Supprimer l'auteur** (tous ses livres, dans les deux formats), puis ses livres du plus récent au plus ancien, chacun avec son format, son état, sa recherche et son suivi. Sur la fiche d'un auteur, **Suivre sur Audible** propose ses séries trouvées sur [Audible](./audible.md#suivre-depuis-chaptarr).

## Séries

L'onglet **Séries** (`/livres/series`), à côté d'**Auteurs**, montre les séries de la bibliothèque. Comme Chaptarr, il garde une série par format : une saga présente en livres et en livres audio apparaît deux fois, avec un badge sur chaque couverture. Chaque série montre la couverture de son premier livre, les livres présents sur les livres de la série dans la bibliothèque et son nombre de livres ; un champ de recherche filtre la liste. Sur mobile, l'onglet se trouve avec les autres onglets de Livres, dans la rangée sous le titre.

Les deux onglets proposent les mêmes vues que la bibliothèque : **Grille**, **Mur**, **Étendu** (une ligne par auteur ou série, avec son nombre de livres, son état, son type de média et les livres présents) ou **Tableau**, et s'ouvrent sur la vue choisie pour Chaptarr dans votre **profil** ; une vue choisie sur la page ne vaut que pour la visite en cours.

La fiche d'une série (`/livres/series/<id>`) montre sa présentation, le nombre de titres de la série connus du serveur de métadonnées de Chaptarr (y compris ceux absents de la bibliothèque), puis les livres de la série présents dans la bibliothèque, dans l'ordre de la série : position (**Tome 1**, **Tome 2.5**…), couverture, titre, auteur, année et état. Un livre ouvre sa fiche.

## Sorties et file d'attente

- **Sorties** (`/livres/sorties`) : livres suivis parus ces 14 derniers jours ou attendus dans les 90 prochains, en deux blocs (**À paraître**, puis **Récentes**) avec leur nombre, un livre par ligne (couverture, titre et état, puis format, auteur et date). Un livre ouvre sa fiche.
- **File d'attente** (`/livres/file-attente`) : livres en cours de téléchargement ou d'import, avec l'avancement, le temps restant, le client, la qualité, le format et les messages de Chaptarr, relus toutes les 10 secondes. Un téléchargement dont l'import attend une confirmation dans Chaptarr l'indique. Un livre ouvre sa fiche ; la corbeille retire le téléchargement, au besoin du client et en ajoutant la release à la liste de blocage.

## Administration

Les administrateurs gèrent une partie des réglages de Chaptarr depuis Hubarr, avec les mêmes écrans que [Lidarr](lidarr.md#administration) et [Radarr et Sonarr](administration-arr.md). Ils s'ouvrent depuis **Paramètres → Services → Chaptarr**, ou depuis l'engrenage en haut de la page **Livres**, dont le bouton **Retour à** ramène alors à la page.

- **Profils → Qualité** : profils de qualité, chacun pour un format (**Livres** ou **Livres audio**, indiqué dans la colonne **Format**), avec leurs qualités autorisées, leur seuil et leurs mises à niveau, et les définitions de qualité (bornes de taille par qualité). **Ajouter** demande le format et part du modèle que Chaptarr fournit pour lui ; le format d'un profil existant ne change pas.
- **Profils → Profils de métadonnées** : ce que Chaptarr retient pour un auteur : le type du profil (**Général**, **Livres** ou **Livres audio**), la popularité et le nombre de pages minimum, les langues acceptées (codes ISO séparés par des virgules, vide pour toutes les langues), les termes ignorés et les éditions à écarter (sans date de sortie, ISBN ou ASIN, omnibus, parties et coffrets, séries secondaires). Ajoutez un profil (à partir du modèle de Chaptarr), modifiez-le ou supprimez-le ; le type d'un profil existant ne change pas.
- **Général → Dossiers racine** : les dossiers où Chaptarr range les livres. Un dossier racine Chaptarr a un **nom** (par défaut, le dernier dossier du chemin), un **type** (**Livres**, **Livres audio** ou **Mixte**) et, pour chaque format qu'il reçoit, le **profil de qualité** et le **profil de métadonnées** donnés aux auteurs qui y sont ajoutés. Les bibliothèques Calibre sont affichées avec un badge **Calibre** et peuvent être supprimées, mais elles se créent dans Chaptarr.

Les autres réglages de Chaptarr (indexeurs, clients de téléchargement, nommage, Calibre, sauvegardes…) restent dans l'interface de Chaptarr.

## Ailleurs dans Hubarr

- **[Calendrier](./calendrier.md)** : les sorties de livres et de livres audio, suivis ou non, avec le filtre **Livres** ; un livre ouvre sa fiche.
- **[Téléchargements bloqués](./telechargements-bloques.md)** : un élément de la file Chaptarr en avertissement pendant son téléchargement apparaît dans **À faire** (auteur · livre), avec **Supprimer, liste noire et rechercher**.
- **[Fichiers orphelins](./fichiers-orphelins.md#livres-chaptarr)** : les dossiers racines de Chaptarr (hors bibliothèques Calibre) sont parcourus à la recherche de livres numériques et de fichiers audio qu'aucun auteur ne suit ; **Importer…** confie à son import manuel les livres que Chaptarr identifie lui-même.
- **[Import automatique](./import-automatique.md#livres-chaptarr)** : les téléchargements bloqués à l'import dans la file de Chaptarr sont importés quand Chaptarr identifie lui-même le livre récupéré.

## Dépannage

- **« Impossible de joindre Chaptarr »** : l'URL n'est pas joignable depuis le conteneur Hubarr, ou Chaptarr est arrêté. Le bandeau de la page donne la cause.
- **Pas de couverture** : Hubarr montre les images que Chaptarr garde en cache (_MediaCover_) ; un livre tout juste ajouté a ses images une fois actualisé par Chaptarr.
- **Grande bibliothèque** : la liste est gardée en cache une minute et actualisée en arrière-plan ; un changement fait dans Hubarr apparaît aussitôt, un changement fait dans Chaptarr en moins d'une minute.
