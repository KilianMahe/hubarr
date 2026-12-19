# Suivre les sorties Audible

La page **Audible** suit des séries et des livres audio sur le catalogue public d'Audible : Hubarr vous prévient quand un nouveau tome d'une série est annoncé, quand un livre sort et quand sa date de sortie change. Hubarr lit le catalogue public : ni compte Audible ni clé ne sont nécessaires.

Chaque compte a ses propres suivis. La page est dans le menu latéral sous **Livres**, à côté de [Chaptarr](./chaptarr.md) et de [BookOrbit](./bookorbit.md), comme les instances d'un Radarr (dans **Plus** sur mobile), une fois Audible activé. Avec un autre service de livres affiché, un sélecteur à côté de **Livres** dans l'en-tête passe de l'un à l'autre ; sur mobile, le titre est **Livres** et le sélecteur se place dessous.

## Configuration

Dans **Paramètres → Services externes → Audible** :

| Réglage                 | Valeur                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Interrupteur            | Active le service. Audible est désactivé tant qu'un administrateur ne l'a pas activé.                                                                                                                                                                        |
| Marché par défaut       | Le marché Audible proposé à la recherche : `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` ou `audible.co.jp`. Chaque suivi garde le marché sur lequel il a été ajouté. |
| Vérification des suivis | Fréquence de vérification des suivis : toutes les 1, 3, 6 (par défaut), 12 ou 24 heures.                                                                                                                                                                     |

**Tester** demande un produit au catalogue d'`audible.com`. Hubarr ne vérifie pas Audible en arrière-plan : la carte indique **Activé** ou **Désactivé**, et Audible n'est pas compté sur la page [Monitoring](./monitoring.md). Hubarr doit joindre `api.audible.<marché>` et les couvertures sur `m.media-amazon.com` ; les couvertures passent toujours par Hubarr, le navigateur ne contacte jamais Amazon.

Pour ouvrir la page à un compte qui n'est pas administrateur, cochez **Audible** dans ses accès (**Paramètres → Utilisateurs** ; **Lecture** suffit pour suivre et ne plus suivre).

## Suivre une série ou un livre

**Suivre** (bouton flottant sur mobile, comme l'ajout d'un livre dans Chaptarr) ouvre une recherche sur le marché par défaut (modifiable dans la fenêtre). Saisissez un titre, un auteur, une série, un ASIN, ou collez le lien d'une page Audible (`https://www.audible.fr/pd/…`) : l'ASIN du lien est utilisé directement. Pendant la recherche, **Annuler** remplace **Rechercher** : la recherche s'arrête, ici comme du côté de Hubarr, et la saisie est conservée. Fermer la fenêtre pendant une recherche l'annule aussi.

Chaque résultat se suit tel quel : une **série**, ou un **livre** seul. Un livre qui fait partie d'une série propose aussi **Suivre la série**. Les résultats déjà suivis l'indiquent. Un compte peut suivre jusqu'à 200 éléments.

Comme l'ajout d'une série dans Sonarr, le suivi se fait en deux étapes : le bouton ouvre un formulaire pour l'élément choisi, avec :

- **Tomes à surveiller** : **Tous les tomes** (par défaut), **Tomes à venir seulement** (pas encore sortis, date inconnue comprise) ou **Aucun** (voir [Surveillance](#surveillance)) ;
- **Surveiller les nouveaux tomes**, pour une série : les tomes qu'Audible annoncera plus tard sont surveillés ou non (activé par défaut).

**Retour** revient aux résultats, recherche conservée ; **Suivre la série** ou **Suivre le livre** ajoute le suivi.

À l'ajout d'un suivi, Hubarr enregistre les tomes déjà connus **sans rien notifier** : seuls les changements suivants sont envoyés.

## La page

La page a trois onglets, gardés dans l'adresse : **Suivis**, **À venir** et **Sorties**, et un quatrième, **File d'attente**, pour les comptes qui lisent la [chaîne Livres audio](#file-d-attente).

**Suivis** est la bibliothèque de vos suivis, comme celle des Séries. Un champ de recherche (dans la barre du haut sur mobile) cherche dans les titres, les auteurs et les titres des tomes. Les filtres au-dessus de la liste, chacun avec son nombre, montrent **Tous**, **Séries**, **Livres** (livres suivis seuls), **Surveillés** ou **Non surveillés**, **Complets** (au moins un tome présent, aucun manquant ni en téléchargement), **Tomes manquants** (en recherche ou sans version acceptable compris) ou **Aucune version trouvée** (voir [Surveillance](#surveillance) et [Recherche automatique](#recherche-automatique)). Le tri se fait par **Titre** (par défaut), **Auteur**, **Prochaine sortie** (les suivis sans tome annoncé à la fin) ou **Ajout récent**. La recherche, le filtre et le tri sont gardés dans l'adresse. Quatre vues sont proposées : **Grille**, **Mur** (couvertures plus petites, sans légende), **Étendu** et **Tableau**. La page s'ouvre sur la vue choisie dans votre **profil** (**Profil → Préférences d'affichage** ; par défaut la grille sur ordinateur et la liste étendue sur mobile) ; une vue choisie sur la page ne vaut que pour la visite en cours.

Sur chaque couverture, la puce indique les tomes disponibles sur les tomes connus d'une série (avec une barre de progression), ou l'état d'un livre suivi seul ; sous la couverture, le titre et le prochain tome annoncé avec sa date (sinon l'auteur). Si la dernière vérification a échoué, la puce indique **Erreur** (le motif est sur la fiche du suivi) ; le suivi est vérifié de nouveau au passage suivant.

Un suivi ouvre sa fiche (`/audible/<id>`), composée comme celle d'une série : couverture, état (tomes disponibles sur tomes connus, ou état du livre), titre, type, auteur, marché, prochain tome annoncé et heure de la dernière vérification. Suivent les actions : **Vérifier** vérifie ce suivi tout de suite (et relit votre bibliothèque BookOrbit), **Ouvrir sur Audible** l'ouvre sur son marché, **Surveiller** ou **Ne plus surveiller** (voir [Surveillance](#surveillance)), **Rechercher** et **Recherche interactive** pour un livre suivi seul (voir [Chercher un livre](#chercher-un-livre)), **Chercher les manquants** (voir [Recherche automatique](#recherche-automatique)), **Ne plus suivre** le supprime (sur mobile, ces actions sont dans la barre en bas de l'écran). Viennent ensuite les tomes, triés par numéro, comme les épisodes d'une saison : le signet qui surveille le tome, une pastille **T3** à la couleur de son statut, la couverture, le titre (lien vers la fiche du tome), la date de sortie (ou **Date inconnue**) et le statut. **Tout vérifier**, dans l'en-tête de la bibliothèque, vérifie tous vos suivis.

Un tome ouvre sa propre fiche (`/audible/<id>/livres/<ASIN>`), composée comme celle d'un film : couverture, état et date de sortie, titre, auteur, série (lien vers le suivi) et numéro du tome, marché, statut, puis les chiffres clés donnés par Audible : narrateurs, durée, langue, éditeur et version (intégrale ou abrégée). Les actions sont **Rechercher** et **Recherche interactive** (tome disponible, avec la [chaîne « Livres audio »](#chaine-livres-audio)), **Ouvrir sur Audible**, et **Dans Chaptarr** ou **Ajouter à Chaptarr** ; sur mobile, elles sont dans la barre en bas de l'écran. Le résumé vient en dernier. Hubarr lit ces détails dans le catalogue à l'ouverture de la fiche et les garde 6 heures ; si Audible ne répond pas, la fiche montre quand même le tome et signale que les détails sont indisponibles.

L'onglet **À venir** liste les 15 prochains tomes annoncés de vos suivis, du plus proche au plus lointain ; ceux dont Audible ne donne pas encore la date viennent à la fin, avec **Date inconnue**. L'onglet **Sorties** liste les 15 derniers tomes sortis de vos suivis, du plus récent au plus ancien. Les deux donnent la série, l'auteur et la date de sortie ; dans **À venir**, un tome qui sort dans moins d'un mois affiche plutôt un décompte (**dans 20 jours**, **demain**, **aujourd’hui**), sa date apparaissant au survol. Un clic ouvre la fiche du tome, la flèche ouvre le livre sur Audible.

### Surveillance

Comme une série et ses épisodes dans Sonarr, un suivi et chacun de ses tomes peuvent être surveillés. Un tome surveillé est celui que la [chaîne « Livres audio »](#chaine-livres-audio) cherche et télécharge d'elle-même ([Recherche automatique](#recherche-automatique)) ; un tome non surveillé est seulement affiché.

- **Surveiller** / **Ne plus surveiller**, dans les actions du suivi, surveille le suivi entier ; la fiche indique **Surveillé** ou **Non surveillé** à côté du marché. Un suivi non surveillé garde le choix fait pour chaque tome, mais aucun ne compte comme surveillé, et leurs signets sont grisés.
- Le signet en tête de chaque tome le surveille ou non. **Maj+clic** applique le même choix à tous les tomes entre le dernier cliqué et celui-ci.
- **Surveiller les nouveaux tomes**, au-dessus des tomes d'une série, décide si les tomes qu'Audible annonce plus tard sont surveillés quand la vérification suivante les trouve (activé par défaut).
- **Plusieurs suivis à la fois** : dans la bibliothèque, **Sélectionner** (ou un appui long sur mobile) passe en sélection ; cliquez les suivis à modifier (**Maj+clic** sélectionne tous les suivis entre le dernier cliqué et celui-ci), puis **Modifier la surveillance** règle la surveillance des suivis et de leurs nouveaux tomes (**Ne pas modifier** par défaut : seuls les champs choisis changent). Le choix fait pour chaque tome est gardé.

Les nouveaux suivis sont surveillés, avec les tomes choisis dans le [formulaire du suivi](#suivre-une-serie-ou-un-livre) ; ceux qui existaient avant sont surveillés avec tous leurs tomes. Chaque tome a un statut, à la couleur de sa pastille :

| Statut                        | Quand                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Présent**                   | Hubarr a importé le tome dans BookOrbit, ou le tome est dans votre bibliothèque BookOrbit : même ASIN Audible, sinon même série et même numéro, sinon même titre, avec un auteur commun (l'article en tête et le sous-titre après « : » ou « - » sont ignorés ; un auteur est aussi reconnu dans un nom qui en regroupe plusieurs, comme « Shirtaloon, Travis Deverell »). Un livre de BookOrbit ne marque qu'un tome du suivi ; pris par erreur (titré « Book 6 » mais numéroté 9), il passe au tome qu'il reconnaît aussi si un autre livre de BookOrbit reconnaît le premier. **Dans BookOrbit**, à côté, ouvre sa fiche BookOrbit. Un tome présent le reste même s'il n'est pas surveillé. |
| **En téléchargement**         | Son dernier téléchargement de la chaîne « Livres audio » est en cours, fini ou en cours d'import.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **En recherche**              | Surveillé, sorti, ni présent ni en téléchargement, et cherché par la [recherche automatique](#recherche-automatique) à son prochain passage.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Aucune version acceptable** | Comme **En recherche**, mais le dernier essai automatique n'a rien envoyé : le motif et le prochain essai sont au survol et sur la fiche du tome.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Manquant**                  | Surveillé, sorti, ni présent ni en téléchargement, et pas cherché de lui-même (tâche désactivée, chaîne non réglée, ou votre compte ne peut pas envoyer au client de téléchargement).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **À venir**                   | Surveillé, pas encore sorti (annoncé ou à date inconnue).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Non surveillé**             | Le tome, ou son suivi, n'est pas surveillé, même avec un téléchargement en cours ou en échec (sa puce est alors masquée).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

La présence dans BookOrbit se lit avec la clé de **Réglages → Services → BookOrbit**, pour les comptes qui peuvent lire BookOrbit : Hubarr liste les livres audio présents dans BookOrbit et garde la liste 15 minutes (**Vérifier** la relit tout de suite). L'ASIN Audible n'est que sur la fiche d'un livre de BookOrbit : Hubarr lit ces fiches quelques-unes à la fois, les livres sans série d'abord ; tant que la fiche d'un livre n'est pas lue, il n'est reconnu que par sa série et son numéro ou par son titre. Un livre de BookOrbit ne marque qu'un seul tome d'un suivi, celui qu'il reconnaît le mieux (même ASIN d'abord, puis même titre, puis même série et même numéro) : un tome 1 mal numéroté dans BookOrbit ne marque pas aussi le tome 2. Si BookOrbit ne répond pas, les statuts sont donnés sans lui.

Nouvelles routes : `POST /api/audible/:id/suivi` (`monitored`, `monitorNew`), `POST /api/audible/suivi` (`ids`, `monitored`, `monitorNew`, pour plusieurs suivis du compte) et `POST /api/audible/:id/livres/suivi` (`asins`, `monitored`). `POST /api/audible/add` accepte `monitor` (`all`, `upcoming` ou `none`) et `monitorNew`.

### Chaptarr

Quand [Chaptarr](./chaptarr.md) est configuré et lisible par votre compte, chaque tome affiche :

- **Dans Chaptarr** si Chaptarr l'a (même ASIN, sinon même titre et même auteur), avec un lien vers sa fiche ;
- sinon **Ajouter à Chaptarr**, qui ouvre la fenêtre d'ajout habituelle de Chaptarr, déjà remplie avec le titre et l'auteur, en livre audio.

Pour un livre suivi seul, ce bouton est aussi dans les actions de sa fiche.

Rien n'est ajouté à Chaptarr automatiquement.

## Chaîne Livres audio

À côté de Chaptarr, qui fonctionne comme avant, Hubarr a sa propre chaîne de livres audio : un livre suivi sur Audible est cherché par [Prowlarr](./prowlarr.md) sur les indexeurs qui portent un tag dédié, Hubarr classe les versions trouvées, celle que vous choisissez part au client de téléchargement, et une fois téléchargée elle est importée dans [BookOrbit](./bookorbit.md), seule ou par un bouton.

### Réglages

Dans **Paramètres → Services externes**, la carte **Livres audio** (après Audible, administrateurs seulement) :

| Réglage                      | Valeur                                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Activé                       | Active la chaîne, enregistré aussitôt. Elle est désactivée tant qu'un administrateur ne l'a pas activée.                               |
| Tag Prowlarr                 | Seuls les indexeurs Prowlarr **actifs** qui portent ce tag sont interrogés. La liste donne le nombre d'indexeurs actifs de chaque tag. |
| Client de téléchargement     | qBittorrent, Transmission, Deluge, SABnzbd ou NZBGet, parmi ceux configurés et activés dans Hubarr. Il recevra la version choisie.     |
| Catégorie ou label du client | Proposée parmi les catégories que le client connaît déjà ; vide : aucune.                                                              |
| Catégories Newznab/Torznab   | `3030` (Audio/Audiobook) par défaut ; saisissez un nombre puis Entrée pour en ajouter une.                                             |
| Langues acceptées            | Aucune : toutes les langues. Sinon, une version dont la langue n'est pas acceptée est rejetée.                                         |

La carte indique **Prêt** une fois la chaîne activée avec un tag et un client, **Incomplet** sinon. Elle prévient quand Prowlarr n'est pas configuré ou ne répond pas, quand aucun client n'est configuré, et quand le tag choisi n'a aucun indexeur actif. Dans Prowlarr, créez le tag dans **Settings → Tags** et ajoutez-le aux indexeurs qui proposent des livres audio.

La chaîne n'est proposée que si elle est prête, que Prowlarr et le client choisi sont configurés et activés, et que le compte a le droit d'**écriture** sur Prowlarr (la recherche interroge chaque indexeur en direct, comme la page de recherche de Prowlarr).

### Chercher un livre

Comme un film de Radarr ou un épisode de Sonarr, un tome **Disponible** a deux recherches : sur sa ligne de la fiche d'un suivi (deux icônes, à côté des boutons de Chaptarr), sur sa propre fiche, et dans les actions d'un livre suivi seul. Hubarr envoie le titre du livre à Prowlarr, limité aux indexeurs du tag et aux catégories choisies ; une recherche peut prendre jusqu'à une minute et demie.

- **Rechercher** (loupe, pour les comptes autorisés à télécharger, voir [Télécharger une version](#telecharger-une-version)) cherche, puis envoie au client de téléchargement la meilleure version acceptée, choisie comme le fait la [recherche automatique](#recherche-automatique). Une notification suit la recherche, puis donne la version envoyée, ou la raison pour laquelle rien n'est parti (aucune version trouvée, ou aucune assez bonne : passez alors par la recherche interactive). Elle cherche même un tome déjà en téléchargement ou dans BookOrbit.
- **Recherche interactive** ouvre les versions trouvées dans le même tableau que la recherche interactive de Radarr et Sonarr : le texte cherché, le nombre d'indexeurs et de résultats, puis chaque version avec son indexeur, son format, sa langue, **Intégrale** et **Auteur reconnu**, son score de classement, sa taille, ses sources (ou Usenet) et son âge. Les versions acceptées viennent d'abord, la meilleure en tête ; une rejetée porte une icône rouge, avec ses motifs au survol (écrits en clair sur mobile, où les versions sont des cartes). Un clic sur un en-tête trie la colonne, un troisième clic revient à la pertinence. Des filtres réduisent la liste : **Toutes** ou **Acceptées** et, quand les versions diffèrent, l'indexeur, le format et la langue.

Classement :

| Critère   | Effet                                                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Titre     | Tous les mots du titre dans le nom de la version : +40 ; les trois quarts d'un titre de plusieurs mots : +25 ; sinon rejetée (**Titre absent**). |
| Auteur    | Nom de famille d'un des auteurs dans le nom : +20.                                                                                               |
| Numéro    | Même numéro (`Book 3`, `Tome 03`, `T3`, `#3`, `Vol. 3`) : +10 ; autre numéro : rejetée (**Autre tome de la série**).                             |
| Format    | `m4b` +15, `m4a` ou `aac` +10, `mp3`, `flac`, `opus` ou `ogg` +5 ; livre numérique seul (`epub`, `pdf`, `mobi`…) : rejetée.                      |
| Intégrale | `unabridged`, `intégrale`, `ungekürzt` : +5. `sample`, `abridged`, `excerpt`, `extrait`, `preview` : rejetée (**Mot exclu**).                    |
| Taille    | Moins de 20 Mo ou plus de 10 Go : rejetée.                                                                                                       |
| Sources   | Torrent sans source : rejetée ; sinon jusqu'à +10 (50 sources). Usenet : +5.                                                                     |
| Langue    | Lue dans le nom (`FRENCH`, `German`, `VF`…), sinon celle de l'indexeur ; rejetée si elle n'est pas parmi les langues acceptées.                  |
| Protocole | Un torrent quand le client est SABnzbd ou NZBGet, ou une version Usenet pour un client torrent : rejetée (**Pas pour le client choisi**).        |

### Télécharger une version

Avec le droit d'**écriture** sur le client de téléchargement de la chaîne, chaque version de la recherche interactive propose **Télécharger** (une rejetée aussi, sauf si le client ne peut pas la recevoir). Hubarr demande à Prowlarr le `.torrent` ou le `.nzb` de la version (ou son lien magnet) et l'envoie lui-même au client, avec la catégorie de la carte **Livres audio** ; le bouton montre alors une coche, et la fenêtre reste ouverte. C'est Hubarr qui l'envoie, et non Prowlarr, pour savoir quel téléchargement suivre : il garde le hash du torrent, ou le numéro de la tâche Usenet de SABnzbd ou NZBGet. Les liens de téléchargement d'une recherche restent sur le serveur une heure et ne sont jamais envoyés au navigateur : au-delà, relancez la recherche.

La ligne et la fiche du tome montrent ensuite l'état de son dernier téléchargement : **En téléchargement** (avec sa progression, pour les comptes qui lisent la [file d'attente](#file-d-attente)), **Import en cours** puis **Importé** (voir [Importer dans BookOrbit](#importer-dans-bookorbit)), ou **Échec du téléchargement**. Au survol : la version, le client, la date et, après un échec, son motif (Prowlarr n'a pas pu récupérer le fichier, le fichier n'est pas un torrent ou un NZB valide, le client l'a refusé…). Le dernier téléchargement est commun à tous les comptes qui suivent le livre, et la recherche interactive le rappelle. Renvoyer la même version pendant son téléchargement ne fait rien. Chaque téléchargement est consigné au [journal d'activité](./parametres.md#journal-d-activite).

### Recherche automatique

Hubarr cherche et télécharge aussi de lui-même les tomes surveillés, comme Sonarr avec les épisodes surveillés. C'est la tâche **Recherche des livres audio** de **Paramètres → Automatisations → Tâches**, active par défaut, toutes les heures ; elle passe aussi juste après chaque vérification Audible, pour qu'un tome soit cherché dès sa sortie. **Lancer maintenant** la lance tout de suite, même désactivée.

- Tomes cherchés : surveillés (le tome et son suivi), sortis, absents de BookOrbit (même correspondance que le statut **Présent**) et sans téléchargement de la chaîne, sauf un téléchargement en échec. La première fois que la chaîne est prête, tous les tomes manquants sont cherchés, pas seulement les nouvelles sorties. Seuls comptent les suivis des comptes autorisés à télécharger (écriture sur Prowlarr et sur le client de téléchargement de la chaîne). Si BookOrbit est configuré mais ne répond pas, rien n'est cherché, pour ne pas télécharger de nouveau un livre que vous avez déjà.
- 10 tomes au plus par passage, à 2 secondes d'intervalle, pour ménager les indexeurs ; les suivants attendent le passage d'après.
- Hubarr choisit la meilleure version du classement sans motif de rejet et avec un score d'au moins 60 (titre complet et auteur au minimum), et l'envoie au client comme **Télécharger**. Le tome passe à **En téléchargement**, puis l'[import automatique](#import-automatique) prend le relais.
- Sans version acceptable (aucun résultat, aucune assez bonne, ou refus du client), le tome affiche **Aucune version acceptable**, avec le motif et le prochain essai au survol et sur sa fiche. Hubarr réessaie 6 heures plus tard, 24 heures plus tard, puis une fois par jour, pendant 30 jours après le premier essai ; ensuite il s'arrête, et **Rechercher** et **Recherche interactive** restent disponibles.
- **Chercher les manquants**, dans les actions d'un suivi (comptes autorisés à télécharger), cherche tout de suite ses tomes surveillés, sortis et manquants, même après les 30 jours ou tâche désactivée.
- Chaque version envoyée est consignée au [journal d'activité](./parametres.md#journal-d-activite) sous le compte **Hubarr**.

Les [canaux de notification](./notifications.md#evenements) et les navigateurs des comptes qui ont accès à Audible et cochent ces événements reçoivent **Téléchargement de livre audio lancé** à chaque version envoyée, et **Aucune version de livre audio** au premier essai sans résultat d'un tome (une fois par tome).

### Importer dans BookOrbit

Une fois le téléchargement fini, **Importer dans BookOrbit** envoie ses fichiers à [BookOrbit](./bookorbit.md) par son API d'upload. Hubarr lit lui-même les fichiers, dans le dossier de téléchargement monté **en lecture seule** dans le conteneur Hubarr : rien n'est déplacé, renommé ni supprimé chez le client, qui continue de partager.

Réglages, dans la partie **Import dans BookOrbit** de la carte **Livres audio** :

| Réglage                    | Valeur                                                                                                                                                                                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bibliothèque BookOrbit     | Reçoit les livres importés ; vide : pas d'import. Une bibliothèque qui range **un livre par fichier** ne peut pas recevoir un livre audio en plusieurs fichiers, ce que la carte signale.                                                                |
| Dossier de la bibliothèque | Dossier de la bibliothèque où vont les livres ; choisi d'office quand la bibliothèque n'en a qu'un.                                                                                                                                                      |
| Correspondances de chemins | Le dossier de téléchargement vu par le client (`/downloads`) et le même dossier monté dans le conteneur Hubarr (`/media/downloads`). Hubarr ne lit que les fichiers sous ces dossiers. **Tester l'accès** vérifie que Hubarr peut lire le dossier monté. |

Montez le dossier dans le fichier Compose de Hubarr, en lecture seule, par exemple `- /srv/downloads:/media/downloads:ro` (voir [Installation](./installation.md#lancer-le-conteneur)). La clé BookOrbit doit être **en lecture et écriture** avec la permission **Upload** (`library_upload`) ; la carte avertit s'il lui en manque. Avec en plus la permission **Edit metadata**, Hubarr donne aussi au livre son ASIN Audible et, pour un tome d'une série suivie, le nom de la série et son numéro (BookOrbit crée la série au besoin).

Le bouton apparaît sur la fiche du tome pendant ou après le téléchargement, quand l'import est réglé et que le compte a l'accès **écriture** à BookOrbit et **lecture** au client. Hubarr :

1. demande au client l'état et le dossier du téléchargement : un téléchargement pas fini ou en échec est refusé avec son motif ;
2. choisit les fichiers : les fichiers audio du meilleur format (`m4b`, puis `m4a`, `mp3`, `flac`, `opus`, `ogg`), sans les extraits, sinon un seul livre numérique ; les archives (`.rar`, `.zip`…) ne sont pas décompressées ;
3. les envoie à BookOrbit par morceaux, le premier fichier créant le livre et les autres le rejoignant, dans l'ordre d'écoute ; un morceau interrompu est repris ;
4. vérifie que le livre est dans BookOrbit avec tous ses fichiers.

Le tome affiche **Import en cours**, puis **Importé** (au survol : le nombre de fichiers envoyés), ou garde **Téléchargé** avec le motif de l'échec au survol (chemin hors des correspondances, dossier illisible, clé sans **Upload**, livre déjà dans la bibliothèque…) : corrigez puis importez de nouveau. Un seul import par livre à la fois ; un import coupé par un redémarrage de Hubarr est marqué en échec. Chaque import est consigné au [journal d'activité](./parametres.md#journal-d-activite).

### Import automatique

Une fois l'import réglé, Hubarr importe aussi chaque livre de lui-même dès que son téléchargement est fini : inutile de cliquer sur **Importer dans BookOrbit**. C'est la tâche **Import des livres audio** de **Paramètres → Automatisations → Tâches**, active par défaut : tant qu'elle l'est, les téléchargements en cours sont vérifiés toutes les 2 minutes (rien n'est demandé au client quand aucun n'est en cours), et son passage planifié, toutes les 15 minutes par défaut, rattrape le reste ; **Lancer maintenant** vérifie tout de suite. Désactivée, seul le bouton importe. Tant que l'import n'est pas réglé, la tâche ne fait que suivre l'état des téléchargements (fini, en échec, disparu), pour la [file d'attente](#file-d-attente), sans import ni notification.

- Seul le dernier téléchargement de chaque livre est suivi. La [file d'attente](#file-d-attente) lance aussi un contrôle dès qu'elle voit un téléchargement fini ou en échec : l'import démarre en quelques secondes. Un téléchargement déjà fini avant (par exemple quand la tâche était désactivée) est importé au contrôle suivant.
- Un téléchargement en échec chez le client s'affiche **Échec du téléchargement** ; un téléchargement supprimé du client hors de Hubarr s'affiche aussi **Échec du téléchargement**, avec le motif « Supprimé du client de téléchargement », et la recherche automatique planifiée ne cherche plus le tome (**Rechercher** et **Recherche interactive** restent disponibles). À côté d'un téléchargement en échec, le bouton **×** (**Effacer l'échec**, pour les comptes qui peuvent envoyer au client de téléchargement) supprime les téléchargements en échec du tome : il redevient manquant, et la recherche automatique le cherche de nouveau s'il est surveillé.
- Un import en échec garde son motif sur le tome et n'est **pas relancé** : corrigez la cause (correspondance de chemins, clé, bibliothèque…), puis utilisez **Importer dans BookOrbit**.
- Les imports automatiques sont consignés au [journal d'activité](./parametres.md#journal-d-activite) sous le compte **Hubarr**.

L'issue de chaque import, automatique ou lancé par le bouton, est envoyée en **Livre audio importé** ou **Échec de l'import d'un livre audio** (avec son motif) aux [canaux de notification](./notifications.md#evenements) et aux navigateurs des comptes qui ont accès à Audible et cochent ces événements ; un téléchargement en échec est aussi envoyé en **Échec de l'import d'un livre audio**.

### File d'attente

L'onglet **File d'attente** de la page liste les téléchargements de la chaîne, comme la file de Sonarr : le dernier téléchargement de chaque livre tant que le client le garde (en téléchargement, en file, en pause ou bloqué), fini et en attente de l'[import](#import-automatique) (quand l'import est réglé), en cours d'import, ou fini avec un import en échec, qui vient d'abord et reste jusqu'à son retrait ou un nouvel import. Un téléchargement en échec chez le client ou que le client ne connaît plus sort de la file : la puce d'état du tome en garde le motif. Chaque ligne donne la couverture, le titre (un lien vers la fiche du tome si vous le suivez), la série et le numéro, la version, le client, la taille, la progression, la vitesse et le temps restant, l'état, et le motif d'un import en échec. Quand un client ne répond pas, l'onglet le signale et la progression est inconnue.

La file montre toute la chaîne, comme la file d'un client de téléchargement : elle est ouverte aux comptes qui ont le droit de **lecture** sur Prowlarr et sur le client de la chaîne. Elle est relue au rythme **Téléchargements** de la cadence de rafraîchissement de votre [profil](./parametres.md) tant que quelque chose est en cours, toutes les minutes sinon ; sans rien en cours, Hubarr ne lit que sa base. La progression vient des mêmes lectures que les pages des clients de téléchargement, sans interroger le client plus souvent.

Avec le droit d'**écriture** sur le client du téléchargement, **Retirer de la file** (corbeille) ouvre les choix sous la ligne :

- **Supprimer aussi les fichiers téléchargés** ;
- **Retirer** : le téléchargement quitte le client et la file ; le tome n'est plus cherché par la [recherche automatique](#recherche-automatique) horaire, seulement par **Chercher les manquants**, **Rechercher** ou **Recherche interactive** ;
- **Retirer et chercher une autre version** (comptes autorisés à télécharger) : la version est écartée et la recherche automatique en cherche une autre aussitôt, si le tome est surveillé et manquant.

Chaque retrait est consigné au [journal d'activité](./parametres.md#journal-d-activite). Le widget **Files d'attente** de l'[accueil](./tableau-de-bord.md) liste aussi ces téléchargements.

Nouvelles routes : `GET /api/admin/settings/audiobooks/options` et `POST /api/admin/settings/audiobooks/check-path` (administrateurs), `GET /api/audible/:id/livres/:asin/versions`, `POST /api/audible/:id/livres/:asin/telecharger`, `POST /api/audible/:id/livres/:asin/chercher` (recherche automatique d'un tome : `sent`, `no_result` ou `no_acceptable`, avec le téléchargement créé), `POST /api/audible/:id/livres/:asin/importer`, `POST /api/audible/:id/chercher-manquants`, `GET /api/audible/file-d-attente` et `POST /api/audible/file-d-attente/:id/retirer` (`deleteFiles`, `search`).

### Suivre depuis Chaptarr

Sur la fiche d'un livre de [Chaptarr](./chaptarr.md), **Suivre sur Audible** (dans **Plus** sur mobile) retrouve le livre sur le marché par défaut (modifiable dans la fenêtre) : par l'ASIN que connaît Chaptarr, sinon par titre et auteur. Si plusieurs éditions correspondent, choisissez la bonne. Suivez le livre lui-même, ou sa série. Une fois le livre suivi, seul ou par sa série, le bouton devient **Ne plus suivre sur Audible**, avec une confirmation.

Sur la fiche d'un auteur, **Suivre sur Audible** liste ses séries trouvées sur le marché, avec le nombre de tomes trouvés : cochez celles à suivre, puis **Suivre**. Les séries déjà suivies sont cochées et grisées.

Le bouton n'apparaît que si Audible est activé et que votre compte peut lire Audible et Chaptarr. Nouvelles routes : `GET /api/audible/chaptarr/livres/:id` et `GET /api/audible/chaptarr/auteurs/:id` (`market` facultatif).

### Calendrier

Les tomes à date de sortie connue apparaissent aussi dans le [Calendrier](./calendrier.md) et son flux iCal, pour vos propres suivis seulement : **Annoncé** avant leur date, **Disponible** ensuite. Un clic dans le calendrier ouvre la fiche du tome.

## Vérifications et notifications

À chaque passage (et avec **Vérifier**), Hubarr lit une seule fois chaque élément suivi, même s'il est suivi par plusieurs comptes, avec une pause d'une seconde entre deux éléments. Il compare les tomes à ceux qu'il connaît :

| Changement                                                             | Notification                                                |
| ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| Un nouveau tome apparaît dans une série, ou un livre suivi est annoncé | **Annoncé** (avec sa date prévue, ou « date inconnue »)     |
| La date de sortie d'un tome est atteinte                               | **Disponible**, une seule fois                              |
| La date connue d'un tome à venir change                                | **Date de sortie modifiée** (ancienne date → nouvelle date) |

Les dates au-delà de 2100, utilisées par Audible pour les livres sans date, comptent comme inconnues. Une fiche sans date en double d'un tome qui a déjà une fiche datée est ignorée.

L'événement de notification est **Sortie Audible** :

- il part vers les **notifications du navigateur** du compte qui suit l'élément, sur chaque appareil où **Sortie Audible** est coché (**Profil → Notifications**). Un nouvel appareil l'a coché ; un appareil abonné avant doit le cocher. Si rien ne recevrait les sorties de vos suivis (aucun appareil où **Sortie Audible** est coché et, pour un administrateur, aucun canal actif avec cet événement), la page vous rappelle où les activer ;
- les suivis des **administrateurs** partent aussi vers les [canaux](./notifications.md) (ntfy, Discord, Pushover, webhook) qui ont coché **Sortie Audible** dans **Paramètres → Notifications**.

Chaque notification porte la couverture, ouvre la page Audible de Hubarr et ajoute un bouton **Ouvrir sur Audible** (action ntfy, lien dans Discord, URL Pushover, champ `link` du webhook).

Les accès sont vérifiés de nouveau à chaque envoi : un compte qui perd son accès à Audible ne reçoit plus rien.
