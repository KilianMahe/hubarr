# Connecter BookOrbit

[BookOrbit](https://github.com/bookorbit/bookorbit) est un serveur de lecture auto-hébergé pour les ebooks et les livres audio. Hubarr le lit pour parcourir vos bibliothèques dans ses pages de **Livres**, pour afficher vos derniers livres et vos lectures en cours sur l'[accueil](./tableau-de-bord.md), et suit son état et ses mises à jour sur la page [Monitoring](./monitoring.md). Sa page dans **Demandes** liste les demandes de livres de vos utilisateurs BookOrbit et permet de les approuver ou de les refuser : c'est la seule modification que Hubarr apporte à BookOrbit. BookOrbit **3.13 et les versions suivantes** sont pris en charge. Avec sa propre clé d'API personnelle, chaque compte voit ses statistiques de lecture, ses livres en cours et son historique dans l'onglet **Mon BookOrbit** de la page [Activité](./activite.md#une-page-des-donnees-fusionnees).

## Configurer le service

1. Dans BookOrbit, créez une **clé d'API** (elle commence par `bok_`). Une clé **en lecture seule** suffit, et elle peut être limitée à certaines bibliothèques : Hubarr ne voit alors que celles-ci. Pour les [demandes de livres](#demandes-de-livres), donnez à la clé la permission **Manage book requests** ; pour approuver et refuser les demandes depuis Hubarr, la clé doit aussi être **en lecture et écriture**. Pour [importer les livres audio](./audible.md#importer-dans-bookorbit), la clé doit être **en lecture et écriture** avec la permission **Upload** (et **Edit metadata** pour recevoir l'ASIN Audible, la série et le numéro du tome).
2. Dans Hubarr, ouvrez **Paramètres → Services → BookOrbit** et renseignez l'**URL** sous laquelle Hubarr le joint (par exemple `http://bookorbit:3000` quand les deux conteneurs partagent un réseau Docker) et la clé d'API.
3. **Tester** vérifie la clé ; enregistrez.

Le test avertit, sans refuser la clé, quand elle donne plus de droits que nécessaire :

- **accès en écriture** : la clé peut modifier votre progression de lecture et vos livres, mais ni gérer les demandes de livres ni envoyer des livres audio, seules écritures de Hubarr ; une clé en lecture seule suffit ;
- **clé administrateur** : la clé ouvre l'administration de BookOrbit.

L'accès se donne dans **Paramètres → Utilisateurs** comme pour les autres services : **Lecture** affiche les pages, les widgets et la tuile BookOrbit, ainsi que les demandes de livres ; **Écriture** permet en plus d'approuver et de refuser les demandes, et d'importer les livres audio.

## Accueil

Deux widgets, dans le groupe **Livres** d'**Ajouter un widget** (ils ne font pas partie de la disposition par défaut) :

- **Livres récents** : les 20 derniers livres ajoutés à BookOrbit, du plus récent au plus ancien, en rangée de couvertures avec l'auteur et le format (ebook ou livre audio) ;
- **Lecture en cours** : les ebooks que vous lisez et les livres audio que vous écoutez, le dernier lu d'abord, avec une barre de progression sous chaque couverture.

Le widget **Indicateurs** gagne aussi une tuile **Livres** : le nombre de livres de vos bibliothèques, réparti entre ebooks et livres audio. Un livre compte comme livre audio quand son fichier principal est un fichier audio (M4B, MP3, M4A, Opus, Ogg, FLAC).

Quelques précisions :

- les widgets et la tuile suivent l'utilisateur BookOrbit propriétaire de la clé d'API : ses bibliothèques et ses lectures ;
- un livre dont les fichiers ont disparu du disque est écarté ;
- les couvertures sont servies par Hubarr, jamais directement par BookOrbit ; un livre sans couverture affiche une icône de livre ou de casque ;
- une couverture ouvre la fiche BookOrbit du livre ;
- BookOrbit est lu au plus une fois par minute ; **Lecture en cours** se rafraîchit chaque minute tant que la page est ouverte ;
- un widget sans rien à montrer (aucun livre, aucune lecture en cours) se masque.

## Pages BookOrbit

Dans le menu, **Livres** fonctionne comme les instances de Radarr : avec [Chaptarr](./chaptarr.md) également affiché, c'est un groupe avec une ligne **Chaptarr**, une ligne **BookOrbit** et une ligne [Audible](./audible.md) ; avec un seul des trois, **Livres** l'ouvre directement. Sur les pages BookOrbit (`/livres/bookorbit`), un sélecteur à côté de **Livres** dans l'en-tête passe à Chaptarr ou à Audible ; sur mobile, le titre est **Livres** et le sélecteur se place dessous.

BookOrbit a cinq onglets (sur mobile, dans la rangée d'onglets sous le titre) :

- **Livres** (`/livres/bookorbit`) : vos bibliothèques BookOrbit, 48 livres par page, avec un champ de recherche (titre ou auteur ; en haut de l'écran sur mobile), l'**état de lecture** (**Tous**, **Non lus**, **En cours**, **À lire**, **Terminés**), le **type de média** (**Tous**, **Livres** pour les ebooks, **Livres audio**), la **bibliothèque** quand BookOrbit en compte plusieurs, et le **tri** (**Ajout récent**, **Titre**, **Auteur**, **Dernière lecture**). Quatre vues : **Grille**, **Mur** (couvertures plus petites, sans légende), **Étendu** (une ligne par livre avec ses auteurs, son année, sa série et son numéro, son type de média, son état de lecture et son avancement) ou **Tableau** ; l'onglet s'ouvre sur la vue choisie dans votre **profil** (**Profil → Préférences d'affichage** ; par défaut la grille, sur mobile aussi), et une vue choisie sur la page ne vaut que pour la visite en cours ;
- **Lecture** (`/livres/bookorbit/lecture`) : trois rayons, **En cours** (avec la progression sous chaque couverture), **Suite de la série** et **À lire** ;
- **Auteurs** (`/livres/bookorbit/auteurs`) : tous les auteurs, avec leur portrait quand BookOrbit en a un (sinon la couverture d'un de leurs livres) et leur nombre de livres ;
- **Séries** (`/livres/bookorbit/series`) : toutes les séries, avec leurs auteurs, leur nombre de livres et le nombre de livres lus. Le **type de média** (**Tous**, **Livres**, **Livres audio**) garde les séries qui contiennent au moins un livre de ce type, et ne compte alors que ces livres : une série qui mêle livres et livres audio figure sous les deux ;
- **Découvrir** (`/livres/bookorbit/decouvrir`) : des livres que vous n'avez pas encore, suggérés d'après vos propres lectures (voir [Découvrir](#decouvrir)).

**Auteurs** et **Séries** ont un champ de recherche et trois tris : **Nom**, **Le plus de livres**, **Ajout récent**. Les critères de chaque onglet sont gardés dans l'adresse : une liste filtrée peut être mise en favori ou partagée. Les deux onglets proposent les mêmes vues que l'onglet **Livres** (**Grille**, **Mur**, **Étendu**, **Tableau**) et s'ouvrent sur la vue choisie pour BookOrbit dans votre **profil**.

Un livre ouvre sa fiche (`/livres/bookorbit/<id>`) : couverture, auteurs, série et numéro du tome, année, durée (livres audio) ou pages, narrateurs, puis sa description, une carte **Lecture** (progression, dates de début et de fin) et une carte **Informations** (bibliothèque, formats, fichiers, taille, éditeur, langue, ISBN, genres, étiquettes, date d'ajout). La série ouvre sa page (`/livres/bookorbit/series/<id>`) avec ses livres dans l'ordre des tomes et le nombre de livres lus ; une série qui mêle livres et livres audio les présente en deux cartes, **Livres** et **Livres audio**, chacune dans l'ordre des tomes avec son nombre de livres lus ; un auteur ouvre la sienne (`/livres/bookorbit/auteurs/<id>`) avec son portrait, sa présentation et ses livres (jusqu'à 100 livres par page).

Hors demandes, Hubarr ne fait que lire BookOrbit : lire, modifier sa progression ou un état reste dans BookOrbit. Les chemins des fichiers sur le serveur BookOrbit ne sont jamais affichés.

Sur la fiche d'un livre de [Chaptarr](./chaptarr.md#fiche-d-un-livre), **Dans BookOrbit** s'affiche quand le livre est aussi dans BookOrbit, avec votre progression, et ouvre sa fiche BookOrbit.

### Découvrir

L'onglet **Découvrir** affiche les suggestions de la fonction Discover de BookOrbit : des livres absents de votre bibliothèque, trouvés sur Audible et, si l'administrateur de BookOrbit l'a activé, sur Goodreads. **Pour vous** part des livres que vous avez notés, terminés ou que vous possédez ; **Sorties** liste les livres audio à venir et récents de vos auteurs (Audible seulement). Une suggestion ouvre son résumé, ses narrateurs, sa note, tous les livres dont elle vient et un lien vers le livre sur chaque site.

L'onglet fonctionne comme **Livres** : les mêmes affichages (**Grille**, **Mur**, **Étendu**, **Tableau**), ouverts sur celui choisi pour BookOrbit dans votre profil, une recherche (titre, auteur, série, narrateur), des filtres et un tri (pertinence, date de sortie, note, titre, auteur, durée), le tout gardé dans l'adresse :

- **Tous / Livres / Livres audio**, dans **Pour vous** quand BookOrbit interroge les deux sites : Audible ne propose que des livres audio, Goodreads que des livres ;
- **Date de sortie** : à venir, 3 ou 12 derniers mois, plus d'un an. Un livre sans date est écarté dès qu'une période est choisie, et Goodreads n'en donne pas ;
- **Note minimale**.

Ils portent sur les suggestions déjà affichées : **Plus de suggestions** en ajoute. Il n'y a pas de filtre par état de lecture ni par bibliothèque, puisque ces livres ne sont pas encore dans la vôtre.

L'onglet s'ouvre sur les suggestions que BookOrbit a déjà gardées. BookOrbit n'interroge les sites qu'au clic sur **Rechercher** ou **Plus de suggestions**, ce qui peut prendre plusieurs secondes. La fiche d'un livre BookOrbit a aussi une carte **Livres proches**, qui cherche à partir de ce livre au clic sur **Rechercher**.

Les suggestions sont personnelles ; cet onglet demande donc :

- **BookOrbit 3.14 ou plus récent**, avec Discover activé par son administrateur et sans filtre de contenu sur votre compte BookOrbit ;
- **votre clé d'API personnelle** dans votre profil (voir [Statistiques de lecture](#statistiques-de-lecture)), avec la permission **Discover** ; une clé en lecture seule suffit pour consulter, les actions ci-dessous demandent plus ;
- l'avertissement de BookOrbit accepté une fois, dans sa page Discover : BookOrbit envoie les titres et les auteurs de vos livres aux sites qu'il interroge.

Quand l'un d'eux manque, l'onglet dit lequel.

Cliquez sur une suggestion pour ouvrir son détail et agir. Tout se fait dans votre propre compte BookOrbit, et se retrouve aussi dans BookOrbit :

- **Demander** : choisissez **Livre** ou **Livre audio**, puis confirmez. BookOrbit reçoit la demande en votre nom et utilise sa bibliothèque par défaut pour ce format. Si votre compte approuve ses propres demandes, BookOrbit peut lancer aussitôt la recherche et le téléchargement. Un livre déjà demandé porte le badge **Demandé**, et son détail donne l'état de la demande ; si un autre lecteur l'a demandé avant vous, vous suivez sa demande ;
- **Enregistrer** : garde le livre dans la liste **Enregistrés**, à côté de **Pour vous** et **Sorties**. Un livre enregistré quitte la liste dès qu'il arrive dans votre bibliothèque ;
- **Masquer** : **Pas intéressé**, **Déjà lu**, ou tous les livres d'un auteur ou d'une série. Le message qui suit propose **Annuler**, et le bouton **Livres masqués** (œil barré) liste tout ce que vous avez masqué, avec **Rétablir**.

Ces actions demandent l'accès **Écriture** à BookOrbit dans Hubarr et une clé personnelle en **lecture et écriture** ; avec une clé en lecture seule, l'onglet le signale et la consultation reste possible. Demander un livre exige aussi, sur cette clé, la permission BookOrbit de demander des livres, et **Demandes de livres** cochée dans les réglages BookOrbit de Hubarr (voir [Demandes de livres](#demandes-de-livres)). Elles sont consignées au [journal d'activité](./parametres.md#journal-d-activite).

## Demandes de livres

Dans le menu, **Demandes** fonctionne comme **Livres** : avec [Seerr](./seerr.md) également affiché, c'est un groupe avec une ligne **Seerr** et une ligne **BookOrbit** ; avec un seul des deux, **Demandes** l'ouvre directement. La page des demandes de BookOrbit (`/demandes/bookorbit`) a pour titre **Demandes**, avec BookOrbit et le nombre de demandes à traiter sous le titre, comme les demandes Seerr ; quand les deux sont affichés, un sélecteur y passe de Seerr à BookOrbit (sur mobile, sous le titre).

Les demandes sont activées dès que BookOrbit est configuré. Pour les masquer, décochez **Demandes de livres** dans **Paramètres → Services → BookOrbit** et enregistrez : BookOrbit quitte le menu et le sélecteur **Demandes**, sa page des demandes ne s'ouvre plus, et ses demandes ne sont plus vérifiées ni notifiées. Les autres pages et widgets de BookOrbit restent disponibles.

La page reprend la file d'approbation de BookOrbit en quatre sections, chacune avec son nombre de demandes : **À traiter** (demandes en attente, la plus ancienne d'abord, demandes approuvées pas encore recherchées, et demandes en échec ou à vérifier dans BookOrbit), **En cours** (recherche, téléchargement avec sa progression, import), **Disponibles** et **Closes** (refusées ou annulées) ; les trois dernières montrent la plus récente d'abord. Un champ de recherche (titre ou auteur ; en haut de l'écran sur mobile) et le **type de média** (**Tous**, **Livres**, **Livres audio**) restreignent la liste, 20 demandes par page.

Chaque demande indique son titre, ses auteurs, sa série, son année, son format, qui l'a faite et quand, et la note du demandeur. Une demande arrivée dans votre bibliothèque ouvre la fiche du livre.

Pour une demande en attente, un compte avec l'accès **Écriture** à BookOrbit dispose :

- d'un sélecteur de **bibliothèque**, réglé sur celle choisie par le demandeur (ou sur votre seule bibliothèque) ; laissé vide, BookOrbit applique sa destination par défaut, et demande de choisir une bibliothèque s'il n'en a pas ;
- d'**Approuver** : BookOrbit recherche alors le livre et le télécharge dans cette bibliothèque ;
- de **Refuser** : une fenêtre de confirmation accepte une note facultative, montrée au demandeur dans BookOrbit.

Chaque décision est consignée au [journal d'activité](./parametres.md#journal-d-activite). Les demandes se créent dans BookOrbit, ou depuis son onglet [**Découvrir**](#decouvrir) dans Hubarr.

La page demande une clé d'API avec la permission **Manage book requests** : sans elle, la page explique comment corriger la clé. Avec une clé en lecture seule, les demandes sont listées mais les décisions restent dans BookOrbit, ce que la page signale au-dessus de la liste. Les couvertures viennent uniquement de votre bibliothèque : une demande dont le livre n'est pas encore dans BookOrbit affiche une icône, jamais une image d'un autre site.

Deux événements de [notification](./notifications.md), désactivés par défaut, suivent les demandes, vérifiées toutes les 2 minutes : **Nouvelle demande de livre (BookOrbit)** pour chaque nouvelle demande en attente (envoyé aux comptes avec l'accès **Écriture** à BookOrbit pour les notifications du navigateur), et **Livre demandé disponible (BookOrbit)** quand une demande arrive dans votre bibliothèque. Les cliquer ouvre la page des demandes de BookOrbit.

## Statistiques de lecture

L'onglet **Mon BookOrbit** de la page [Activité](./activite.md) (`/activite/mon-bookorbit`) montre vos propres statistiques de lecture et d'écoute, lues dans BookOrbit avec **votre clé d'API personnelle**, sur les bibliothèques de cette clé. La clé renseignée dans **Paramètres → Services → BookOrbit** reste celle des widgets, des pages et des demandes : elle ne sert pas ici.

Pour ajouter votre clé, créez une clé d'API dans BookOrbit en étant connecté avec **votre propre** compte BookOrbit (une clé **en lecture seule** suffit), puis collez-la dans la carte **BookOrbit** de votre **profil** et cliquez sur **Enregistrer**. Hubarr la vérifie d'abord auprès de BookOrbit : une clé que BookOrbit refuse n'est pas enregistrée. La carte affiche ensuite le compte BookOrbit de la clé ; la clé elle-même n'est plus jamais affichée. **Retirer la clé** la supprime, et l'onglet et le widget disparaissent.

L'onglet montre d'abord où vous en êtes :

- six tuiles : le temps de lecture du jour et des 7 derniers jours (avec l'évolution sur les 7 jours d'avant), la série de jours de lecture en cours (avec la plus longue de l'année), le nombre de jours lus sur l'année, les livres terminés (avec les livres en cours) et l'avancement moyen des livres ouverts ;
- le temps de lecture par jour des 30 derniers jours.

Puis, sous **Sur la période**, un sélecteur choisit les **12 derniers mois** (par défaut) ou l'une des années où vous avez lu sur BookOrbit, et la suite de l'onglet le suit :

- quatre tuiles de bilan : le temps de lecture (avec l'évolution sur la période précédente, de même durée), les livres terminés (avec votre objectif de lecture BookOrbit, ou le jour où vous l'avez atteint), les jours lus sur les jours de la période, et la plus longue série de jours de lecture (avec le jour où elle s'est arrêtée) ;
- un calendrier de la période, une case par jour, d'autant plus foncée que le jour a été lu ; le survol d'un jour donne son temps de lecture et son nombre de sessions ;
- **Rythme de lecture** : une ligne par jour de la semaine et une case par heure, d'autant plus foncée que vous lisez à ce moment-là, avec le moment le plus lu ;
- **Durée des sessions** : votre session typique (la moitié de votre temps de lecture s'est passée en sessions de cette durée ou moins), vos sessions par durée (moins de 15 min, 15 à 30 min, 30 min à 1 h, 1 h et plus) et la session typique de chaque semaine ;
- **Genres et auteurs** : les six genres que vous lisez le plus (chaque livre compte sous son genre principal), leur part de votre temps de lecture et leurs principaux auteurs ;
- **Où s'arrêtent vos livres** : parmi les livres commencés sur la période, combien ont dépassé 25, 50 et 75 % et combien vous en avez terminé, pour tous vos livres, la lecture ou l'écoute, à côté de la période précédente.

Ces chiffres viennent de BookOrbit, qui compte les jours dans votre fuseau horaire BookOrbit.

L'onglet liste aussi vos livres, lus avec la même clé :

- **En cours**, sous les tuiles : les cinq livres lus le plus récemment, puis tous (25 au plus ; BookOrbit montre les autres), avec leur avancement, le temps restant estimé à votre rythme, leur dernière lecture, lecture ou écoute, et **Délaissé** pour un livre pas ouvert depuis plus de 14 jours ;
- **Suite des séries** : le tome suivant de chaque série commencée, en rangée de couvertures ;
- **Historique**, en bas : vos lectures finies, toutes années ou une seule, avec un bilan (lectures terminées et votre objectif de lecture BookOrbit ou vos relectures, temps de lecture, pages lues, note moyenne) et un filtre selon la fin de la lecture (**Terminées**, **Survolées**, **Abandonnées**, avec leur nombre). Les lectures sont rangées par mois, 50 à la fois (**Charger plus** pour la suite), avec leurs dates, leur numéro pour une relecture, l'avancement atteint par une lecture interrompue, leur durée, leurs sessions et leur note.

Les couvertures sont servies par Hubarr avec votre clé. Avec l'accès **Lecture** à BookOrbit, un livre ouvre sa page BookOrbit dans Hubarr ; un livre retiré de votre bibliothèque depuis garde sa ligne, sans couverture.

Un widget **Statistiques de lecture**, dans le groupe **Livres** d'**Ajouter un widget**, montre la série en cours, le temps de lecture des 7 derniers jours et la lecture par jour sur 30 jours (le graphique seul sur un widget d'une rangée) ; son lien ouvre l'onglet.

Quelques précisions :

- la carte **BookOrbit** du profil est proposée aux comptes qui ont au moins le niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) sur BookOrbit ; l'onglet et le widget n'apparaissent qu'une fois une clé personnelle enregistrée. **Personnel** ne donne rien d'autre : les pages **Livres** et **Demandes** de BookOrbit demandent le droit de **Lecture**. Quand c'est le seul onglet, la page **Activité** l'affiche seul ;
- les jours suivent le calendrier de BookOrbit ; la série en cours part d'aujourd'hui, ou d'hier tant que rien n'a été lu aujourd'hui ;
- BookOrbit est lu au plus une fois par minute, sauf l'historique, lu à son ouverture et à chaque « Charger plus » ;
- sans aucune lecture sur l'année, l'onglet le dit au lieu d'afficher des graphiques vides.

## Monitoring

BookOrbit apparaît sur la page [Monitoring](./monitoring.md) : son état (la vérification valide la clé d'API), sa version et les mises à jour publiées sur GitHub.
