# Paramètres

La page **Paramètres** (`/admin/settings`, menu du compte ou bas du menu latéral) est réservée aux administrateurs. Elle compte huit onglets ; chaque onglet a sa propre adresse (`#section-services`, `#section-users`, `#section-display`…), pratique pour un marque-page. Sur mobile, la barre du bas compte quatre onglets : **Services**, **Utilisateurs**, **Interface** (affichage, langues) et **Système** (tâches planifiées, sauvegarde, journaux, à propos) ; un onglet de groupe liste ses sections. La barre du haut nomme la section ouverte (« Paramètres · Sauvegarde »).

## Services externes

Les services sont regroupés par catégorie : médias (TMDb, Radarr, Sonarr), indexeurs et demandes (Prowlarr, Seerr), téléchargements (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun) et supervision (Tautulli, Tracearr, Emby, Bazarr). Les services déjà connectés apparaissent en premier, ouverts.

La section **Services externes** indique combien de services sont connectés à côté de son titre, avec un champ de recherche à droite. Les services sont regroupés par famille ; chacun montre son état par un point (**En ligne**, **Injoignable**, **Non configuré**…). Pour Radarr et Sonarr, chaque instance est une ligne : son repère de couleur, son nom et le badge **Défaut**, son URL, son état (ou le résultat du dernier test), l'interrupteur d'activation, **Tester**, **Modifier** et un menu (définir par défaut, supprimer) ; **+ Ajouter une instance Radarr** est dessous.

Pour chaque service :

- **URL** et **identifiants** (clé d'API, ou utilisateur et mot de passe). Une clé ou un mot de passe enregistré n'est jamais réaffiché : laissez le champ vide pour le conserver, saisissez une nouvelle valeur pour le remplacer.
- **Tester** vérifie la connexion avec les valeurs saisies, avant même d'enregistrer. Le résultat indique la cause d'un échec : service injoignable, identifiants refusés, accès refusé (403), mauvaise URL (404), erreur du service, ou hôte refusé par SABnzbd (`host_whitelist`).
- **Effacer** (utilisateur et mot de passe de qBittorrent, Deluge, Transmission, NZBGet) vide explicitement l'identifiant, utile quand un proxy authentifie à la place du service.
- **Activé** coupe un service sans perdre sa configuration : Hubarr cesse de l'interroger et le considère comme non configuré.
- **Menu** l'affiche ou le masque dans le menu latéral (pour Radarr et Sonarr, le réglage est par instance : voir plus bas).
- **Retirer** efface toute sa configuration, secrets compris.

Les URL `file://`, `gopher://`… et les adresses de lien local (`169.254.x.x`, métadonnées des clouds) sont refusées. Les adresses de votre réseau local (`192.168.x.x`, `10.x.x.x`) sont acceptées.

### Administration des services

Les cartes de Prowlarr et Seerr ont un bouton **Paramètres** à côté de **Enregistrer** ; pour Radarr et Sonarr, c'est l'icône en forme de roue dentée à côté du test de chaque instance activée. Il ouvre une page dédiée aux réglages du service dans Hubarr, avec deux rangées d'onglets : les **groupes** (configuration, système…), puis les **pages** du groupe (profils, indexeurs, clients, notifications, général, état, tâches, journaux, sauvegardes, mises à jour…). Chaque page garde son adresse et propose un bouton **Retour aux paramètres**. Sur mobile, les groupes sont dans la barre du bas (un appui sur un groupe liste ses pages) et la barre du haut nomme le service et la page (« Sonarr · Tâches »).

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

La carte **Services** du bas du menu latéral (la page **Plus** sur mobile) résume l'état des services configurés et liste chaque service et chaque instance. Un service ou une instance injoignable porte aussi une pastille rouge dans le menu latéral. L'état est vérifié toutes les minutes ; un service vu injoignable n'est pas réinterrogé pendant 10 secondes. Le détail des appels en échec (statut, code réseau, durée) est dans la page [**Journaux**](./depannage.md#page-journaux).

Quand un service ne répond pas, sa page affiche un bandeau qui en donne la raison ; **Réessayer** relance la vérification aussitôt. La page d'un service non configuré renvoie vers ces paramètres, celle d'un service désactivé vers l'accueil.

## Utilisateurs

Comptes qui peuvent se connecter à Hubarr, leur rôle et leur accès à chaque service : voir [Utilisateurs et accès](./utilisateurs.md).

## Affichage

- **Page d'accueil** : tableau de bord, recherche (TMDb), films, séries, qBittorrent ou dernière page visitée. Si la page choisie n'est pas disponible, Hubarr ouvre le premier service configuré.
- **Toasts** : désactivés, seules les erreurs affichent encore un toast ; chaque message, sauf les confirmations d'enregistrement et de lancement, reste consigné dans le [centre de notifications](./tableau-de-bord.md#centre-de-notifications).
- **Fuseau horaire**, **formats de date et d'heure** ; par défaut, le fuseau du système (`TZ`).
- **Rafraîchissement** de qBittorrent, Deluge et Transmission, **source de l'activité en direct** et **éléments par page**.
- **Visibilité dans le menu latéral** de chaque service et du calendrier ; la découverte (avec l'explorateur et la watchlist) et le calendrier sont des onglets de l'**Accueil**, masqués avec leur entrée.
- **Disposition du tableau de bord** : ordre (glisser une section par sa poignée, ou boutons Monter/Descendre) et sections affichées.

::: tip Rafraîchissement et temps réel
Le rafraîchissement d'un client torrent règle la surveillance globale sur les pages média : nombre de téléchargements actifs dans le menu latéral et notification dans le [centre de notifications](./tableau-de-bord.md#centre-de-notifications) à la fin (ou en erreur) d'un téléchargement, une seule fois tous onglets confondus. `0` la désactive. Les écrans se mettent à jour par un flux temps réel : Hubarr ne sollicite chaque service qu'une fois par intervalle, quel que soit le nombre d'onglets ouverts, et revient tout seul à des relectures périodiques si le flux est coupé (proxy, réseau).
:::

**Réinitialiser** remet toutes ces préférences et la disposition du tableau de bord à leurs valeurs par défaut.

## Langues

Langue de l'interface de Hubarr et langue des métadonnées TMDb, puis langue de l'interface de chaque service connecté : Radarr (interface et informations des films, par instance), Sonarr (interface, par instance), Prowlarr et Seerr. Un service injoignable est signalé ; les autres sont enregistrés quand même.

## Tâches planifiées

Des tâches que Hubarr lance tout seul sur le serveur, même quand personne n'a l'application ouverte. Elles sont **désactivées par défaut**. Pour chaque tâche, un administrateur l'active ou la désactive et choisit sa fréquence (toutes les 15 ou 30 minutes, toutes les heures, ou toutes les 2, 3, 6 ou 12 heures) ; les changements sont enregistrés aussitôt. La carte affiche le dernier passage et son bilan (avec les instances injoignables, s'il y en a), puis le prochain passage prévu. **Lancer maintenant** lance un passage tout de suite, même quand la tâche est désactivée.

Une tâche repasse un intervalle après son passage précédent, ou après l'enregistrement de ses réglages. Au redémarrage de Hubarr, le premier passage a lieu un intervalle complet après le démarrage.

| Tâche                                   | Rôle                                                                                                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Imports Sonarr bloqués par un titre TBA | Lance **Actualiser & scanner** sur la série de chaque téléchargement que Sonarr refuse d'importer parce que le titre de l'épisode est encore « TBA » (voir [Sonarr](./sonarr.md#imports-bloques-par-un-titre-tba)) |

## Sauvegarde

- **Exporter** télécharge un fichier JSON avec les préférences, la disposition, la visibilité dans le menu, les URL et utilisateurs des services et les instances Radarr/Sonarr. **Aucune clé d'API ni aucun mot de passe** n'y figure.
- **Importer** relit un tel fichier (64 Ko au plus). L'import ajoute ou met à jour, sans rien supprimer ; une instance ou un service existant garde ses secrets, sauf si le fichier change son schéma, son hôte ou son port : sa clé d'API et son mot de passe sont alors effacés, pour qu'un fichier piégé ne puisse pas les envoyer à un autre serveur. Ressaisissez ensuite les clés et mots de passe.

## Journaux

Les dernières entrées du journal gardées par Hubarr, pour diagnostiquer un service qui ne répond pas : voir [Page « Journaux »](./depannage.md#page-journaux). L'ancienne adresse `/admin/logs` mène à cette section.

## À propos

Version de Hubarr, version de Node.js, emplacement et taille de la base, heure du serveur, et liens vers le code source et cette documentation.
