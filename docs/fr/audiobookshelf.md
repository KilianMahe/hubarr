# Connecter Audiobookshelf

[Audiobookshelf](https://www.audiobookshelf.org/) est un serveur auto-hébergé de livres audio et de podcasts. Hubarr montre vos livres audio, leurs séries et leurs auteurs dans le menu **Livres**, vos derniers livres audio et vos écoutes en cours sur l'[accueil](./tableau-de-bord.md), vos propres statistiques d'écoute sur la page [Activité](./activite.md), et suit son état et ses mises à jour sur la page [Monitoring](./monitoring.md). Hubarr ne fait que **lire** Audiobookshelf : il ne modifie jamais vos livres, votre progression d'écoute ni vos réglages. Seules les bibliothèques de **livres audio** sont utilisées ; celles de podcasts sont ignorées. Audiobookshelf **2.26 et les versions suivantes** sont pris en charge (les clés d'API sont apparues dans cette version).

## Configurer le service

1. Dans Audiobookshelf, connectez-vous en administrateur et ouvrez **Settings → Users** pour créer un **simple utilisateur** pour Hubarr, sans les permissions **Can Update**, **Can Delete** ni **Can Upload**. Vous pouvez le limiter à certaines bibliothèques : Hubarr ne voit alors que celles-ci.
2. Ouvrez **Settings → API Keys**, ajoutez une clé pour cet utilisateur et vérifiez qu'elle est **active**. Copiez la clé : Audiobookshelf ne l'affiche qu'une fois.
3. Dans Hubarr, ouvrez **Paramètres → Services → Audiobookshelf** et renseignez l'**URL** sous laquelle Hubarr le joint (par exemple `http://audiobookshelf:80` quand les deux conteneurs partagent un réseau Docker, ou `http://hote:13378`) et la clé d'API.
4. **Tester** vérifie la clé ; enregistrez.

Le test avertit, sans refuser la clé, quand elle donne plus de droits que nécessaire :

- **droits de modification** : l'utilisateur de la clé peut modifier, supprimer ou envoyer des livres ; Hubarr ne le fait jamais, un simple utilisateur sans ces permissions suffit ;
- **clé d'administrateur** : la clé appartient à un administrateur d'Audiobookshelf, qui a tous les droits sur le serveur.

L'accès s'accorde dans **Paramètres → Utilisateurs** comme pour les autres services.

## Pages Livres

Audiobookshelf a sa ligne dans le groupe **Livres** du menu, à côté de Chaptarr, BookOrbit et Audible, et dans le sélecteur de l'en-tête de la page (sur mobile, sous le titre). Ses pages ont quatre onglets :

- **Livres** : les livres audio de vos bibliothèques, en grille, en mur, en liste étendue ou en tableau (vue par défaut dans votre [profil](./presentation.md), **Préférences d'affichage**). Recherche par titre, auteur, narrateur ou série ; filtre par état d'écoute (**Pas commencés**, **En cours**, **Terminés**) et par bibliothèque ; tri par date d'ajout, titre, auteur, durée ou dernière écoute. La recherche et les filtres restent dans l'adresse : un lien ou le bouton retour retrouve la même liste.
- **Écoute** : les livres audio que vous écoutez (le dernier écouté d'abord, avec leur avancement), puis le tome suivant des séries commencées.
- **Auteurs** et **Séries** : recherche, tri par nom, nombre de livres ou date d'ajout, et les mêmes vues. Un auteur montre son portrait quand Audiobookshelf en a un ; une série la couverture de son premier tome et le nombre de livres terminés.

La **fiche d'un livre** montre la couverture, les auteurs (chacun ouvre sa fiche), la série et le numéro du tome (ouvre la fiche de la série), l'année, la durée et les narrateurs, puis le résumé, votre écoute (avancement, position, dates de début, de fin et de dernière écoute), les chapitres avec leur début, et les informations : bibliothèque, formats et fichiers audio, taille, éditeur, langue, ISBN, ASIN, genres, étiquettes, édition abrégée ou explicite et date d'ajout. La **fiche d'une série** liste ses livres dans l'ordre des tomes, celle d'un **auteur** ses livres audio, le plus récemment ajouté d'abord.

Quelques précisions :

- les pages suivent l'utilisateur Audiobookshelf de la clé d'API : ses bibliothèques et sa progression d'écoute ;
- seuls les livres audio sont montrés : les bibliothèques de podcasts, les livres sans fichier audio (ebook seul) et ceux dont les fichiers manquent sont écartés ; un auteur sans livre audio n'apparaît pas dans **Auteurs** ;
- rien ne se modifie depuis Hubarr : ni écoute, ni changement de progression, ni édition ;
- les couvertures et les portraits sont servis par Hubarr, et aucun chemin de fichier du serveur n'est affiché ;
- la bibliothèque, les auteurs et les séries sont lus sur Audiobookshelf au plus une fois par minute.

## Accueil

Deux widgets, dans le groupe **Livres** d'**Ajouter un widget** (ils ne font pas partie de la disposition par défaut) :

- **Livres audio récents** : les 20 derniers livres audio ajoutés à vos bibliothèques, du plus récent au plus ancien, en rangée de couvertures avec l'auteur ;
- **Écoute en cours** : les livres audio que vous écoutez, le dernier écouté d'abord, avec une barre de progression sous chaque couverture.

Le widget **Indicateurs** gagne aussi une tuile **Livres audio** : le nombre de livres de vos bibliothèques de livres audio, et le nombre de bibliothèques.

Quelques précisions :

- les widgets et la tuile suivent l'utilisateur Audiobookshelf propriétaire de la clé d'API : ses bibliothèques et sa progression d'écoute ;
- les bibliothèques de podcasts sont ignorées ; un livre sans fichier audio (ebook seul) ou dont les fichiers ont disparu du disque est écarté des widgets ;
- les couvertures sont servies par Hubarr, jamais directement par Audiobookshelf ; un livre sans couverture montre une icône de casque ;
- une couverture ouvre la fiche du livre dans Hubarr (voir [Pages Livres](#pages-livres)) ;
- Audiobookshelf est lu au plus une fois par minute ; **Écoute en cours** est rafraîchi chaque minute tant que la page est ouverte ;
- un widget qui n'a rien à montrer (aucun livre, rien en cours) se masque.

## Statistiques d'écoute

L'onglet **Mon Audiobookshelf** de la page [Activité](./activite.md) (`/activite/mon-audiobookshelf`) montre vos propres statistiques d'écoute, lues dans Audiobookshelf avec **votre clé d'API personnelle**. La clé renseignée dans **Paramètres → Services → Audiobookshelf** reste celle des widgets et des pages : elle ne sert pas ici.

Pour ajouter votre clé, faites créer par un administrateur d'Audiobookshelf une clé d'API pour **votre propre** utilisateur Audiobookshelf dans **Settings → API Keys** (un utilisateur sans **Can Update**, **Can Delete** ni **Can Upload** suffit), puis collez-la dans la carte **Audiobookshelf** de votre **profil** et cliquez sur **Enregistrer**. Hubarr la vérifie d'abord auprès d'Audiobookshelf : une clé qu'Audiobookshelf refuse n'est pas enregistrée. La carte affiche ensuite l'utilisateur Audiobookshelf de la clé ; la clé elle-même n'est plus jamais affichée. **Supprimer la clé** la retire, et l'onglet et le widget disparaissent.

L'onglet montre d'abord où vous en êtes :

- six tuiles : le temps d'écoute du jour et des 7 derniers jours (avec l'évolution sur les 7 jours d'avant), la série de jours d'écoute en cours (avec la plus longue des 12 derniers mois), le nombre de jours d'écoute sur les 12 derniers mois, les livres terminés (avec les livres en cours) et l'avancement moyen des livres commencés ;
- le temps d'écoute par jour des 30 derniers jours ;
- **En cours** : les cinq livres écoutés le plus récemment, puis tous, avec leur avancement et leur dernière écoute.

Puis, sous **Sur la période**, un sélecteur choisit les **12 derniers mois** (par défaut) ou l'une des années où vous avez écouté sur Audiobookshelf, et les blocs suivants le suivent :

- quatre tuiles de bilan : le temps d'écoute (avec l'évolution sur la période précédente, de même durée), les livres terminés sur la période, les jours d'écoute sur les jours de la période, et la plus longue série de jours d'écoute (avec le jour où elle s'est arrêtée) ;
- un calendrier de la période, une case par jour, d'autant plus foncée que vous avez écouté ce jour-là ; le survol d'un jour donne son temps d'écoute et son nombre de sessions ;
- **Rythme d'écoute** : une ligne par jour de la semaine et une case par heure, d'autant plus foncée que vous écoutez à ce moment-là, avec le moment le plus écouté ;
- **Durée des sessions** : votre session typique (la moitié de votre temps d'écoute s'est passée en sessions de cette durée ou moins), vos sessions par durée (moins de 15 min, 15 à 30 min, 30 min à 1 h, 1 h et plus) et la session typique de chaque semaine ;
- **Genres et auteurs** : les six genres que vous écoutez le plus (chaque livre compte sous son premier genre), leur part de votre temps d'écoute et leurs principaux auteurs.

En bas, **Livres terminés** liste les livres que vous avez finis, rangés par mois de fin, 20 à la fois (**Afficher plus** pour la suite), avec leur durée et le temps passé à les écouter.

Les couvertures sont servies par Hubarr avec votre clé. Avec l'accès **Lecture** à Audiobookshelf, un livre ouvre sa fiche dans Hubarr.

Un widget **Statistiques d'écoute**, dans le groupe **Livres** d'**Ajouter un widget**, montre la série en cours, le temps d'écoute des 7 derniers jours et l'écoute par jour sur 30 jours (seulement le graphique sur un widget d'une ligne) ; son lien ouvre l'onglet.

Quelques précisions :

- la carte **Audiobookshelf** du profil est proposée aux comptes ayant au moins le niveau d'accès [**Personnel**](./utilisateurs.md#niveaux-d-acces) sur Audiobookshelf ; l'onglet et le widget n'apparaissent qu'une fois une clé personnelle enregistrée. **Personnel** ne donne rien d'autre : les pages **Livres** d'Audiobookshelf demandent l'accès **Lecture**. Quand c'est son seul onglet, la page **Activité** l'affiche seul ;
- Audiobookshelf garde vos sessions d'écoute mais aucune statistique : Hubarr les calcule à partir de ces sessions, sur les livres audio seulement (les épisodes de podcast sont écartés), avec les jours du fuseau horaire de Hubarr (`TZ`) ;
- contrairement à BookOrbit, Audiobookshelf n'a pas d'objectif de lecture et ne garde pas où un livre a été laissé au fil du temps : l'onglet n'a ni objectif, ni **Où s'arrêtent vos livres** ;
- la série en cours compte à partir d'aujourd'hui, ou d'hier tant que rien n'a été écouté aujourd'hui ;
- Audiobookshelf est lu au plus une fois par minute ;
- sans écoute sur les 12 derniers mois, l'onglet l'indique au lieu de montrer des graphiques vides.

## Monitoring

Audiobookshelf apparaît sur la page [Monitoring](./monitoring.md) : son état (la sonde valide la clé d'API), sa version et les mises à jour publiées sur GitHub.
