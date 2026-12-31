# Paramètres

La page **Paramètres** (`/admin/settings`, menu du compte ou bas du menu latéral) est réservée aux administrateurs. Ses sections sont rangées en six groupes, et chaque section a sa propre adresse, pratique pour un marque-page :

| Groupe              | Sections                                                                                                                                                                                                                                                                                                        | Adresse                                                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Services**        | [Services externes](#services-externes)                                                                                                                                                                                                                                                                         | `/admin/settings/services`                                                                                                                              |
| **Utilisateurs**    | [Utilisateurs](#utilisateurs)                                                                                                                                                                                                                                                                                   | `/admin/settings/users`                                                                                                                                 |
| **Interface**       | [Affichage](#affichage), [Langues](#langues)                                                                                                                                                                                                                                                                    | `/admin/settings/interface/display`, `…/interface/languages`                                                                                            |
| **Automatisations** | [Tâches](#taches-planifiees), [Téléchargements bloqués](#telechargements-bloques), [Alertes de lecture](#alertes-de-lecture), [Nettoyage](#nettoyage), [Fichiers orphelins](#fichiers-orphelins), [Langues automatiques](#langues-automatiques), [Monitoring](#monitoring), [Releases GitHub](#releases-github) | `/admin/settings/automation/tasks`, `…/stalled`, `…/playback-alerts`, `…/cleanup`, `…/orphans`, `…/plex-languages`, `…/monitoring`, `…/github-releases` |
| **Notifications**   | [Notifications](#notifications)                                                                                                                                                                                                                                                                                 | `/admin/settings/notifications`                                                                                                                         |
| **Système**         | [Sauvegarde](#sauvegarde), [Journal d'activité](#journal-d-activite), [Journaux](#journaux)                                                                                                                                                                                                                     | `/admin/settings/system/backup`, `…/audit`, `…/logs`                                                                                                    |

Sur ordinateur, les six groupes sont des onglets sous le titre de la page, et un groupe de plusieurs sections les montre en puces sous les onglets ; `/admin/settings` ouvre **Services externes**. Le contenu fait 1000 px de large au plus, les réglages se présentent en lignes (titre et aide à gauche, contrôle à droite). Sur mobile, `/admin/settings` liste les sections en cartes groupées par famille ; chacune s'ouvre en page, titrée par son nom avec son groupe en sous-titre, avec un bouton retour vers la liste. Les anciennes adresses (`/admin/settings#section-users`…) mènent toujours à leur section.

**Rechercher un réglage** retrouve un réglage par son nom ou son texte d'aide, dans la langue de l'interface, sans tenir compte des majuscules ni des accents : le champ est à droite du titre sur ordinateur, au-dessus de la liste des sections sur mobile. Les résultats sont groupés par section, les plus pertinents d'abord, et comprennent les sections et les services par leur nom ; les réglages d'un service non configuré sont écartés. Utilisez les flèches et **Entrée**, ou cliquez sur un résultat : sa section s'ouvre, la page défile jusqu'au réglage, l'encadre un instant et y place le curseur. **Échap** ferme la liste, puis vide le champ.

## Services externes

Les services sont regroupés par catégorie : médias (TMDb, Radarr, Sonarr, Lidarr, Chaptarr, Audible, BookOrbit, Audiobookshelf), indexeurs et demandes (Prowlarr, Seerr), téléchargements (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun), supervision (Tautulli, Tracearr, Emby, Jellyfin, Plex, Bazarr) et infrastructure (TrueNAS, Glances, gpu-dashboard). Les services déjà connectés apparaissent en premier, ouverts.

La section **Services externes** indique combien de services sont connectés à côté de son titre, avec un champ de recherche à droite. Les services sont regroupés par famille, une carte par famille, chaque service étant une ligne qui se déplie (chevron) ; chacun montre son état par un point (**En ligne**, **Injoignable**, **Non configuré**…). Pour Radarr et Sonarr, chaque instance est une ligne : son repère de couleur, son nom et le badge **Défaut**, son URL, son état (ou le résultat du dernier test), **Dans le menu**, l'interrupteur d'activation, **Tester**, **Modifier** et un menu (définir par défaut, supprimer) ; sur mobile, **Dans le menu** est un interrupteur à côté de **Modifier**, et l'activation passe dans le menu de l'instance. **+ Ajouter une instance Radarr** est dessous.

Pour chaque service :

- **URL** et **identifiants** (clé d'API, ou utilisateur et mot de passe). Une clé ou un mot de passe enregistré n'est jamais réaffiché : laissez le champ vide pour le conserver, saisissez une nouvelle valeur pour le remplacer.
- **Tester** vérifie la connexion avec les valeurs saisies, avant même d'enregistrer. Le résultat indique la cause d'un échec : service injoignable, identifiants refusés, accès refusé (403), mauvaise URL (404), erreur du service, ou hôte refusé par SABnzbd (`host_whitelist`).
- **Effacer** (utilisateur et mot de passe de qBittorrent, Deluge, Transmission, NZBGet) vide explicitement l'identifiant, utile quand un proxy authentifie à la place du service.
- **Activé** coupe un service sans perdre sa configuration : Hubarr cesse de l'interroger et le considère comme non configuré.
- **Menu** l'affiche ou le masque dans le menu latéral (pour Radarr et Sonarr, le réglage est par instance : voir plus bas).
- **Retirer** efface toute sa configuration, secrets compris.

La carte **Livres audio**, juste après Audible, n'est pas un service : elle règle la chaîne de livres audio propre à Hubarr (tag Prowlarr, client de téléchargement, catégories, langues), décrite dans [Audible](./audible.md#chaine-livres-audio).

Les URL `file://`, `gopher://`… et les adresses de lien local (`169.254.x.x`, métadonnées des clouds) sont refusées. Les adresses de votre réseau local (`192.168.x.x`, `10.x.x.x`) sont acceptées.

### Administration des services

Les cartes de Prowlarr et Seerr ont un bouton **Paramètres** à côté de **Enregistrer** ; pour Radarr et Sonarr, c'est l'icône en forme de roue dentée à côté du test de chaque instance activée. Il ouvre une page dédiée aux réglages du service dans Hubarr, avec deux rangées d'onglets : les **groupes** (configuration, système…), puis les **pages** du groupe (profils, indexeurs, clients, notifications, général, état, tâches, journaux, sauvegardes, mises à jour…). Chaque page garde son adresse et propose un bouton **Retour aux paramètres**. Sur mobile, les groupes sont les onglets sous le titre (un appui sur un groupe liste ses pages) et le titre nomme le service et la page (« Sonarr · Tâches »).

### Plusieurs instances Radarr ou Sonarr

Radarr et Sonarr acceptent plusieurs instances (par exemple « Radarr » et « Radarr 4K ») :

- la première instance devient l'**instance par défaut** ; vous pouvez en désigner une autre ;
- l'**identifiant URL** (slug), tiré du nom, apparaît dans les adresses (`/medias/radarr-4k/films`) : le modifier casse les marque-pages ;
- une instance **désactivée** disparaît du menu ; désactiver ou supprimer la dernière instance active masque le service ;
- **Dans le menu** affiche ou masque une instance dans le menu latéral (à la place de l'interrupteur **Menu** du service) ; le service quitte le menu quand aucune de ses instances n'y est ;
- chaque ligne montre l'état de l'instance avec son temps de réponse (**En ligne · 38 ms**), comme les autres services ;
- le **profil de qualité par défaut** est proposé lors des ajouts rapides.
- la **couleur de repère** se choisit dans une palette de dix teintes lisibles dans les deux thèmes (ou **Par défaut** : la couleur du service pour la première instance, puis une teinte tournante) ; elle signale l'instance dans le menu latéral, les sélecteurs d'instance, le calendrier et les boutons d'ajout, et suit les sauvegardes.

## Santé des services

Pour les administrateurs, l'entrée **Services** du menu latéral (la page **Plus** sur mobile) compte les services configurés qui répondent et ouvre la page [**Monitoring**](./monitoring.md). Un service ou une instance injoignable porte aussi une pastille rouge dans le menu latéral. L'état est vérifié toutes les minutes ; un service vu injoignable n'est pas réinterrogé pendant 10 secondes. Le détail des appels en échec (statut, code réseau, durée) est dans la page [**Journaux**](./depannage.md#page-journaux).

Quand un service ne répond pas, sa page affiche un bandeau qui en donne la raison ; **Réessayer** relance la vérification aussitôt. La page d'un service non configuré renvoie vers ces paramètres, celle d'un service désactivé vers l'accueil.

## Utilisateurs

Comptes qui peuvent se connecter à Hubarr, leur rôle et leur accès à chaque service : voir [Utilisateurs et accès](./utilisateurs.md).

## Affichage

Sur ordinateur, les préférences sont rangées en cartes (**Général**, **Date et heure**, **Données en direct**) : choix courts en segmentés, longues listes en menus déroulants, oui/non en interrupteurs ; les formats de date et d'heure montrent un aperçu (**Aperçu : 21/04/2026**). Sur mobile, ce sont des champs dans une carte **Préférences**. Chaque changement de cette page est enregistré et appliqué tout de suite, sans bouton d'enregistrement (**Enregistré** s'affiche à côté du titre) ; si l'enregistrement échoue, la valeur précédente revient.

- **Thème** : **Clair**, **Sombre** ou **Auto**, propre à ce navigateur. **Auto** suit le réglage clair ou sombre du système, et change avec lui. Le bouton clair/sombre du menu latéral force le thème inverse de celui affiché.
- **Page d'accueil** : tableau de bord, recherche (TMDb), films, séries, qBittorrent ou dernière page visitée. Si la page choisie n'est pas disponible, Hubarr ouvre le premier service configuré.
- **Toasts** : désactivés, seules les erreurs affichent encore un toast ; les confirmations de vos actions vont alors dans le [centre de notifications](./tableau-de-bord.md#centre-de-notifications).
- **Fuseau horaire**, **formats de date et d'heure** ; par défaut, le fuseau du système (`TZ`).
- **Rafraîchissement** de qBittorrent, Transmission et Deluge (seulement pour les clients configurés), **source de l'activité en direct** et **éléments par page**.
- **Badges de sous-titres dans les bibliothèques** : badge Bazarr (« Manquant n », « Sous-titres ») sur les affiches Radarr et Sonarr ; les fiches montrent toujours les langues ([Bazarr](./bazarr.md#sous-titres-dans-les-fiches)).
- **Menu latéral** : sur ordinateur, une puce cochée par service et pour le calendrier, rangées par famille, avec le nombre d'entrées visibles, **Tout masquer** et **Tout afficher**, et un **Aperçu du menu** qui barre les entrées décochées ; sur mobile, une ligne par service au nom de son entrée de menu (**Films** · Radarr), un service non activé grisé ; la découverte (avec l'explorateur et la watchlist) et le calendrier sont des onglets de l'**Accueil**, masqués avec leur entrée. En dessous, **Dans le dock** règle les entrées de votre propre dock mobile (préférence de votre compte, aussi dans votre profil : voir [Premier démarrage](./premier-demarrage.md#sur-mobile)).
- **Disposition par défaut de l'accueil** : ordre (glisser une section par sa poignée, ou boutons Monter/Descendre) et sections affichées, pour les comptes qui n'ont pas arrangé leur propre accueil ([disposition](./tableau-de-bord.md#disposition-widgets)).

::: tip Rafraîchissement et temps réel
Le rafraîchissement d'un client torrent règle la surveillance globale sur les pages média : nombre de téléchargements actifs dans le menu latéral et notification dans le [centre de notifications](./tableau-de-bord.md#centre-de-notifications) à la fin (ou en erreur) d'un téléchargement, une seule fois tous onglets confondus. `0` la désactive. Les écrans se mettent à jour par un flux temps réel : Hubarr ne sollicite chaque service qu'une fois par intervalle, quel que soit le nombre d'onglets ouverts, et revient tout seul à des relectures périodiques si le flux est coupé (proxy, réseau).
:::

**Réinitialiser** remet toutes ces préférences et la disposition du tableau de bord à leurs valeurs par défaut.

## Langues

Langue de l'interface de Hubarr et langue des métadonnées TMDb, puis langue de l'interface de chaque service connecté : Radarr (interface et informations des films, par instance), Sonarr (interface, par instance), Prowlarr et Seerr. Les langues de Hubarr sont nommées dans leur propre langue ; celles des services, dans la langue de l'interface, quel que soit le service. Un service injoignable est signalé ; les autres sont enregistrés quand même.

## Tâches planifiées

Des tâches que Hubarr lance tout seul sur le serveur, même quand personne n'a l'application ouverte. Elles sont **désactivées par défaut**, sauf **Import des livres audio**, **Recherche des livres audio** et **Releases GitHub**. Pour chaque tâche, un administrateur l'active ou la désactive et choisit sa **planification** : **À intervalle régulier** (toutes les 15 ou 30 minutes, toutes les heures, ou toutes les 2, 3, 6, 12 ou 24 heures) **Chaque jour à heure fixe** (heure et minute) ou **Chaque semaine** (jour de la semaine, heure et minute) ; les changements sont enregistrés aussitôt. La carte affiche le dernier passage et son bilan (avec les instances injoignables, s'il y en a), puis le prochain passage prévu. **Lancer maintenant** lance un passage tout de suite, même quand la tâche est désactivée.

Une tâche à intervalle régulier repasse un intervalle après son passage précédent, ou après l'enregistrement de ses réglages ; au redémarrage de Hubarr, son premier passage a lieu un intervalle complet après le démarrage. Une tâche quotidienne passe chaque jour à l'heure choisie, en heure locale du serveur (`TZ` du conteneur), changements d'heure compris (une heure sautée au passage à l'heure d'été est décalée d'une heure) ; au redémarrage de Hubarr, elle attend la prochaine occurrence de cette heure, sans rattraper un passage manqué. Une tâche hebdomadaire suit les mêmes règles, une fois par semaine le jour choisi. Toutes les tâches sont à intervalle régulier par défaut, sauf **Métadonnées des derniers ajouts Plex**, chaque jour à minuit, et **Épisodes Plex restés en TBA**, chaque lundi à 03:00. **Import des livres audio** passe toutes les 15 minutes par défaut, **Recherche des livres audio** toutes les heures, et **Releases GitHub** chaque jour à 09:00.

| Tâche                                   | Rôle                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Imports Sonarr bloqués par un titre TBA | Lance **Actualiser & scanner** sur la série de chaque téléchargement que Sonarr refuse d'importer parce que le titre de l'épisode est encore « TBA » (voir [Sonarr](./sonarr.md#imports-bloques-par-un-titre-tba))                                                                                                                                                                 |
| Import automatique Radarr et Sonarr     | Importe les téléchargements terminés que Radarr ou Sonarr n'ont pas pu importer, quand la correspondance est sûre, sur les instances cochées dans la tâche (voir [Import automatique](./import-automatique.md))                                                                                                                                                                    |
| Suggestions de nettoyage                | Liste sur la page Nettoyage les titres pas regardés depuis longtemps, ou vus par tous les comptes choisis ; ne supprime rien (voir [Suggestions de nettoyage](./nettoyage.md))                                                                                                                                                                                                     |
| Fichiers orphelins                      | Liste sur la page Fichiers orphelins les fichiers des dossiers racines de Radarr et Sonarr qu'aucune application n'utilise ; ne supprime rien (voir [Fichiers orphelins](./fichiers-orphelins.md))                                                                                                                                                                                 |
| Métadonnées des derniers ajouts Plex    | Actualise les métadonnées de chaque film et de chaque épisode ajoutés à Plex depuis le dernier passage réussi, pour corriger les fiches ajoutées avec un titre « TBA » ou sans résumé (voir [Plex](./plex.md#metadonnees-des-derniers-ajouts))                                                                                                                                     |
| Épisodes Plex restés en TBA             | Actualise les métadonnées de chaque épisode des bibliothèques de séries Plex dont le titre est encore « TBA » ou « TBD », quelle que soit sa date de diffusion (voir [Plex](./plex.md#episodes-restes-en-tba))                                                                                                                                                                     |
| Import des livres audio                 | Importe dans BookOrbit les livres téléchargés par la chaîne Livres audio dès la fin de leur téléchargement ; tant qu'elle est active, les téléchargements en cours sont aussi vérifiés toutes les 2 minutes ; un import en échec n'est pas relancé (voir [Audible](./audible.md#import-automatique))                                                                               |
| Recherche des livres audio              | Cherche les tomes Audible surveillés, sortis et manquants, et envoie la meilleure version au client de téléchargement (sans motif de rejet, score d'au moins 60) ; sinon, réessaie après 6 heures, 24 heures, puis chaque jour pendant 30 jours ; passe aussi après chaque vérification Audible, 10 tomes au plus par passage (voir [Audible](./audible.md#recherche-automatique)) |
| Releases GitHub                         | Lit la dernière release de chaque dépôt GitHub suivi et envoie la notification **Nouvelle release GitHub** pour chaque nouvelle (voir [Releases GitHub](#releases-github))                                                                                                                                                                                                         |

## Notifications

Envoi des événements de Hubarr à des canaux (ntfy, Discord, Pushover, webhook signé) : chaque canal avec ses réglages, ses événements et leur priorité, un message de test par canal, l'adresse publique des liens, et l'historique. Voir [Notifications](./notifications.md).

## Téléchargements bloqués

Délai avant qu'un téléchargement qui ne progresse plus soit signalé dans **À faire**, et remplacement automatique facultatif (suppression, liste noire et nouvelle recherche). Voir [Téléchargements bloqués](./telechargements-bloques.md).

## Alertes de lecture

Règles sur les lectures en cours (trop de transcodages simultanés, bande passante totale dépassée, fichier 4K transcodé), leurs seuils et le dernier relevé, avec **Vérifier maintenant**. Voir [Alertes de lecture](./alertes-de-lecture.md).

## Nettoyage

Règles des suggestions de nettoyage (pas de lecture depuis N mois, vu par tous les comptes choisis), étiquettes protégées, demandes Seerr épargnées et titres exclus, utilisés par la page Nettoyage. Voir [Suggestions de nettoyage](./nettoyage.md).

## Fichiers orphelins

Correspondances de chemins entre les serveurs média (Plex, Emby, Jellyfin) et Radarr/Sonarr, détectées quand aucune n'est réglée, et chemins ignorés, utilisés par la page Fichiers orphelins. Voir [Fichiers orphelins](./fichiers-orphelins.md).

## Langues automatiques

Reprend la piste audio et les sous-titres choisis par un utilisateur Plex sur un épisode pour les autres épisodes de la série : portée, sous-titres, nouveaux épisodes, notification, utilisateurs concernés et derniers changements. Voir [Langues automatiques](./langues-automatiques.md).

## Monitoring

Intervalle des sondes, délai avant la notification **Service injoignable** et vérification des mises à jour sur GitHub, utilisés par la page [Monitoring](./monitoring.md) ; son bouton de réglage mène ici. Voir [Réglages du monitoring](./monitoring.md#reglages).

## Releases GitHub

Suit des dépôts GitHub publics et envoie une notification quand l'un d'eux publie une nouvelle release. Seuls les administrateurs voient cette section.

- **Dépôts suivis** : saisir `owner/repo` ou l'adresse du dépôt sur GitHub, puis **Suivre** (50 dépôts au plus). Hubarr vérifie que le dépôt existe et enregistre sa dernière release actuelle sans rien envoyer : seules les releases publiées ensuite sont notifiées. Chaque ligne affiche la dernière release (lien vers sa page sur GitHub) avec sa date de publication, la date de la dernière vérification et, en rouge, l'erreur d'une vérification en échec (dépôt introuvable, limite de requêtes atteinte, jeton refusé, GitHub injoignable) ; la release déjà connue est gardée jusqu'à la vérification suivante. L'interrupteur met un dépôt en pause, la corbeille cesse de le suivre.
- **Vérification** : la [tâche planifiée](#taches-planifiees) **Releases GitHub** lit la dernière release de chaque dépôt actif, chaque jour à 09:00 par défaut. **Vérifier maintenant** la lance tout de suite. Seules les releases publiées comptent (`releases/latest` de GitHub) : préversions et brouillons sont ignorés, et un retour à une release plus ancienne (dernière release supprimée) n'est pas notifié.
- **Notification** : chaque nouvelle release envoie l'événement **Nouvelle release GitHub** aux [canaux de notification](./notifications.md) qui le cochent (ntfy, Discord, Pushover, webhook) et aux navigateurs des administrateurs abonnés. Le titre donne le dépôt et le tag, et un clic ouvre la release sur GitHub. Un bandeau prévient tant qu'aucun canal ne reçoit l'événement ; **Envoyer un test** envoie un exemple.
- **Jeton GitHub** : facultatif. Sans jeton, GitHub accepte 60 requêtes par heure et par adresse, assez pour quelques dizaines de dépôts ; un jeton d'accès personnel à accès fin, sans aucune permission (dépôts publics seulement), relève la limite à 5 000. Le jeton n'est jamais réaffiché ; **Retirer le jeton** le supprime.

## Sauvegarde

- **Exporter** télécharge un fichier JSON avec les préférences, la disposition, la visibilité dans le menu, les URL et utilisateurs des services et les instances Radarr/Sonarr. **Aucune clé d'API ni aucun mot de passe** n'y figure.
- **Importer** relit un tel fichier (64 Ko au plus). L'import ajoute ou met à jour, sans rien supprimer ; une instance ou un service existant garde ses secrets, sauf si le fichier change son schéma, son hôte ou son port : sa clé d'API et son mot de passe sont alors effacés, pour qu'un fichier piégé ne puisse pas les envoyer à un autre serveur. Ressaisissez ensuite les clés et mots de passe.

## Journal d'activité

Qui a fait quoi dans Hubarr, pour les administrateurs. Chaque modification faite dans Hubarr est consignée une fois effectuée ou refusée : connexions (y compris les échecs, avec l'adresse e-mail saisie), déconnexions, films et séries ajoutés, modifiés ou supprimés, fichiers supprimés, recherches manuelles, releases téléchargées, imports manuels, retraits de la file d'attente, actions sur les torrents et les téléchargements Usenet, demandes Seerr, approbations et refus, actions sur les téléchargements bloqués, et modifications des paramètres, des instances et des comptes. Les actions automatiques de Hubarr (un téléchargement bloqué remplacé automatiquement) apparaissent sous **Hubarr (automatique)**. Toute autre modification apparaît en **Autre action**, avec la requête dont elle vient. La consultation des pages, les tests de connexion et la disposition de l'accueil ne sont pas consignés.

Chaque entrée indique la date, le compte et son rôle, l'action, sa cible (titre du film ou de la série, compte, instance), le service et l'instance, le résultat (**Réussi** ou **Échec**, avec le code d'erreur), l'adresse IP et quelques détails. Seuls des champs connus pour être sans risque sont gardés (par exemple les champs modifiés d'un compte, jamais leurs valeurs) : mots de passe, clés d'API et corps des requêtes ne sont jamais consignés.

- **Filtres** : compte (ou Hubarr, ou tentatives anonymes), action, service, résultat, période (24 heures, 7 ou 30 jours) et recherche dans la cible, le compte, l'instance et l'adresse IP. **Télécharger (.csv)** exporte les entrées filtrées (50 000 au plus).
- **Conservation** : 7, 30, 90 (par défaut), 180 ou 365 jours. Les entrées plus anciennes sont supprimées chaque jour, et aussitôt quand la durée est raccourcie.

Chaque compte voit ses propres actions récentes dans son **profil** (**Mes dernières actions**).

## Journaux

Les dernières entrées du journal gardées par Hubarr, pour diagnostiquer un service qui ne répond pas : voir [Page « Journaux »](./depannage.md#page-journaux). L'ancienne adresse `/admin/logs` mène à cette section.
