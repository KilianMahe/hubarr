# Utilisateurs et accès

Hubarr peut se partager : l'administrateur crée des comptes et décide, service par service, de ce que chacun peut faire. Les comptes se gèrent dans **Paramètres → Utilisateurs** (`/admin/settings/users`).

## Rôles

| Rôle               | Ce qu'il peut faire                                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrateur** | Tout, sur tous les services, ainsi que les paramètres de Hubarr (services, instances, utilisateurs, affichage, sauvegarde, journaux)                                       |
| **Utilisateur**    | Seulement les services que l'administrateur lui ouvre, en lecture seule ou en lecture et écriture. Tableau de bord, calendrier, recherche et découverte n'affichent qu'eux |

L'assistant d'installation crée le premier administrateur. Hubarr en garde toujours au moins un : un administrateur ne peut ni supprimer son propre compte ni se retirer le rôle d'administrateur.

## Créer un compte

1. Ouvrez **Paramètres → Utilisateurs** et choisissez **Ajouter un utilisateur**.
2. Saisissez l'adresse e-mail, un nom affiché facultatif et un **mot de passe provisoire** (8 caractères au moins).
3. Choisissez le rôle. Pour un **Utilisateur**, réglez l'accès à chaque service : **Aucun**, **Lecture** ou **Écriture**, et **Demande** pour Seerr, **Personnel** pour Plex, Emby, Jellyfin, BookOrbit et Audiobookshelf. Les boutons **Tout :** appliquent Aucun, Lecture ou Écriture à toutes les lignes.
4. Choisissez **Créer le compte**, puis transmettez l'e-mail et le mot de passe provisoire à la personne. Elle peut changer son mot de passe dans son profil.

## Comptes Plex

Quand [Plex](./plex.md) est configuré, **Paramètres → Utilisateurs** affiche une carte **Plex** sous la liste des comptes.

### Importer depuis Plex

**Importer depuis Plex** liste le propriétaire du serveur et les utilisateurs avec qui le serveur Plex est partagé (lus sur plex.tv avec le jeton du service Plex). Cochez les utilisateurs à importer (**Tout sélectionner** coche toutes les lignes), puis choisissez le rôle et les accès des comptes qui seront créés.

| Ligne               | Ce que fait l'import                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Nouveau**         | Crée un compte avec l'adresse e-mail, le nom et l'avatar de Plex, le rôle et les accès choisis, **sans mot de passe local**     |
| **Compte existant** | Un compte Hubarr a la même adresse e-mail : il est lié au compte Plex ; son rôle, ses accès et son mot de passe ne changent pas |
| **Déjà importé**    | Met à jour le nom affiché et l'avatar ; les accès ne changent pas                                                               |

- Un utilisateur géré de Plex Home n'a pas d'adresse e-mail : son compte reçoit `plex-<id>@plex.invalid`, modifiable ensuite.
- L'avatar de Plex ne remplace jamais un avatar choisi dans le profil.
- Un compte importé affiche **Plex · nom d'utilisateur** dans la liste, et **Connexion avec Plex uniquement** tant qu'il n'a pas de mot de passe local. Pour permettre aussi la connexion par mot de passe, définissez un **Mot de passe local** avec **Modifier**.
- Un compte lié à Plex ne change pas son mot de passe dans son profil : un administrateur le définit avec **Modifier**.

### Se connecter avec Plex

Activez **Connexion avec Plex** pour ajouter un bouton **Se connecter avec Plex** à l'écran de connexion. Il ouvre une fenêtre de Plex où la personne autorise Hubarr, puis Hubarr ouvre sa session. Seuls les comptes **importés** peuvent se connecter ainsi, et seulement tant que leur compte Plex **a toujours accès au serveur Plex** : un partage retiré ferme cette porte. **Se souvenir de moi** s'applique comme avec un mot de passe.

Hubarr ne garde pas le jeton Plex de la personne qui se connecte : il ne lit que son compte Plex et les serveurs qu'elle peut joindre, puis l'oublie. Si le navigateur bloque la fenêtre de Plex, un lien sous le bouton l'ouvre.

## Comptes Emby et Jellyfin

Quand [Emby](./emby.md) ou [Jellyfin](./jellyfin.md) est configuré, **Paramètres → Utilisateurs** affiche une carte **Emby** (ou **Jellyfin**), qui fonctionne comme celle de Plex.

### Importer depuis Emby ou Jellyfin

**Importer depuis Emby** (**Importer depuis Jellyfin**) liste les utilisateurs **actifs** du serveur, lus avec la clé d'API du service ; un utilisateur désactivé n'est pas proposé, un administrateur du serveur porte la mention **Admin du serveur**. Cochez les utilisateurs à importer, puis choisissez le rôle et les accès des comptes qui seront créés.

| Ligne            | Ce que fait l'import                                                                                                                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nouveau**      | Crée un compte au nom de l'utilisateur du serveur, avec le rôle et les accès choisis, **sans mot de passe local** et l'adresse `emby-<id>@emby.invalid` (`jellyfin-<id>@jellyfin.invalid`), modifiable ensuite |
| **Déjà importé** | L'utilisateur est déjà relié à un compte (importé, ou choisi comme son [utilisateur Emby ou Jellyfin](#utilisateurs-emby-et-jellyfin)) : met à jour le nom affiché ; les accès ne changent pas                 |

Le lien est le même que l'**Utilisateur Emby** (**Utilisateur Jellyfin**) du compte : un compte importé est aussi relié pour le suivi de lecture, et un compte relié à la main peut se connecter avec le serveur. Un utilisateur du serveur ne se relie qu'à **un seul** compte Hubarr.

Dans la liste, un compte relié affiche une puce **Emby** (**Jellyfin**), et **Connexion avec Emby uniquement** tant qu'il n'a pas de mot de passe local.

### Se connecter avec Emby ou Jellyfin

Activez **Connexion avec Emby** (**Connexion avec Jellyfin**) pour ajouter le bouton à l'écran de connexion. Il affiche un formulaire pour le **nom d'utilisateur et le mot de passe du serveur média** ; Hubarr ne les transmet qu'au serveur, ne les journalise jamais et ferme aussitôt la session que le serveur ouvre : il ne garde aucun jeton. Avec Jellyfin, **Utiliser Quick Connect** affiche un code à six chiffres à saisir dans une application Jellyfin déjà connectée (menu **Quick Connect**) ; Hubarr ouvre la session une fois le code approuvé, à condition que Quick Connect soit activé sur le serveur. Le code expire au bout de 10 minutes.

- Seuls les comptes **reliés** peuvent se connecter ainsi, et seulement tant que leur utilisateur est **actif** sur le serveur : un utilisateur désactivé ou supprimé ne peut plus se connecter.
- Un lien n'ouvre qu'un compte qui n'est pas mieux protégé que le compte du serveur média : un compte avec un **mot de passe Hubarr**, et un administrateur qui se connecte aussi avec Plex ou l'authentification unique, reçoivent **Ce compte Hubarr est protégé** et se connectent comme d'habitude. Un administrateur importé d'Emby ou de Jellyfin, sans autre moyen de connexion, s'y connecte toujours. Relier son propre compte à un utilisateur Emby ou Jellyfin pour le suivi de lecture ne laisse donc jamais cet utilisateur y entrer.
- Un mot de passe faux, un utilisateur sans compte Hubarr et un utilisateur désactivé reçoivent la même réponse, **Connexion refusée** : Hubarr ne révèle pas si un nom d'utilisateur et un mot de passe sont valides sur le serveur média.
- Les essais sont limités comme pour la connexion par mot de passe (5 essais par nom d'utilisateur toutes les 15 minutes depuis une même adresse).
- **Se souvenir de moi** s'applique comme avec un mot de passe ; **Autres méthodes de connexion** ramène au formulaire par e-mail.

## Authentification unique (OpenID Connect)

Hubarr peut connecter les utilisateurs par un fournisseur OpenID Connect : [Authentik](https://goauthentik.io/), [Authelia](https://www.authelia.com/), [Keycloak](https://www.keycloak.org/), [Pocket ID](https://pocket-id.org/) ou tout autre. La carte **Authentification unique (OpenID Connect)** de **Paramètres → Utilisateurs** la règle.

### Régler le fournisseur

1. Chez le fournisseur, créez une application (client) OpenID Connect pour Hubarr :
   - **URL de retour** (redirect URI) : l'**URL de retour** affichée dans la carte de Hubarr (bouton de copie), par exemple `https://hubarr.exemple.fr/api/auth/oidc/callback` ;
   - type d'autorisation **authorization code**, scopes `openid profile email` ;
   - un client **confidentiel** avec un secret (envoyé en `client_secret_basic`, ou en `client_secret_post` si le fournisseur n'accepte que lui), ou un client **public** sans secret : Hubarr utilise toujours PKCE (S256) ;
   - des ID tokens signés par une clé asymétrique (RS256, PS256, ES256, EdDSA…) : HS256 n'est pas accepté.
2. Dans Hubarr, saisissez l'**URL de l'émetteur** (Hubarr y lit `/.well-known/openid-configuration`), l'**identifiant du client** et, pour un client confidentiel, le **secret du client** ; au besoin un **nom du fournisseur**, affiché sur le bouton (**SSO** si vide).
3. Activez **Connexion avec le fournisseur** puis **Enregistrer**. Hubarr vérifie que le fournisseur répond avant d'enregistrer.

| Fournisseur | URL de l'émetteur                                           |
| ----------- | ----------------------------------------------------------- |
| Authentik   | `https://authentik.exemple.fr/application/o/<application>/` |
| Authelia    | `https://auth.exemple.fr`                                   |
| Keycloak    | `https://keycloak.exemple.fr/realms/<realm>`                |
| Pocket ID   | `https://id.exemple.fr`                                     |

Le secret n'est jamais réaffiché : laissez le champ vide pour le garder, ou cochez **Effacer le secret enregistré**. L'URL de retour suit l'adresse utilisée par le navigateur, [préfixe de chemin](./reverse-proxy.md#sous-un-chemin-hubarr) compris ; si Hubarr est joint par une autre adresse, réglez l'**adresse publique** dans [Paramètres → Notifications](./notifications.md), qui prime alors.

### Se connecter avec le fournisseur

L'écran de connexion affiche **Se connecter avec** suivi du nom du fournisseur (par exemple **Se connecter avec Authentik**). Le bouton ouvre la page du fournisseur dans le même onglet ; une fois la personne connectée chez lui, elle revient sur Hubarr et sa session s'ouvre. **Se souvenir de moi** s'applique comme avec un mot de passe. Hubarr retrouve le compte :

1. par l'identifiant de la personne chez le fournisseur, une fois le compte relié ;
2. sinon par une adresse e-mail **vérifiée** (`email_verified` du fournisseur) : le compte Hubarr qui a cette adresse est relié au fournisseur, sans changement de rôle ni de droits, **seulement s'il n'est pas administrateur et n'a pas de mot de passe local** (un compte importé d'un serveur média, par exemple). Une adresse que le fournisseur ne marque pas comme vérifiée ne relie jamais un compte ;
3. un compte administrateur, ou un compte avec un mot de passe, n'est jamais relié par son adresse : l'écran de connexion invite la personne à se connecter d'abord avec son mot de passe, puis à relier son compte depuis son profil (ci-dessous) ;
4. sinon la personne voit que sa demande a été transmise, et le compte **attend une validation**.

### Relier son compte depuis son profil

Quand l'authentification unique est activée, la carte **Authentification unique** du profil propose **Relier mon compte Authentik** (avec le nom du fournisseur). Le bouton ouvre la page du fournisseur ; une fois la personne connectée chez lui, elle revient sur son profil, qui affiche **Compte relié à Authentik**. **Se connecter avec Authentik** ouvre ensuite sa session. Un compte du fournisseur ne se relie qu'à un seul compte Hubarr ; **Relier un autre compte Authentik** remplace la liaison.

### Valider les comptes

Une personne inconnue qui se connecte crée une demande dans **En attente de validation**, en tête de la carte, et les admins reçoivent une fois la [notification](./notifications.md#evenements) **Compte en attente de validation**. La ligne montre le nom et l'adresse transmis par le fournisseur (**adresse non vérifiée** si elle ne l'est pas) et la dernière tentative.

- **Valider** ouvre le rôle et les droits du compte à créer, comme pour un import. Le compte n'a **pas de mot de passe local**, l'adresse du fournisseur si aucun compte ne l'utilise déjà (sinon `oidc-<id>@oidc.invalid`, modifiable ensuite) et le nom transmis par le fournisseur.
- **Refuser** supprime la demande ; une nouvelle tentative de connexion en crée une nouvelle.

Un compte relié affiche le nom du fournisseur dans la liste, et **Connexion avec Authentik uniquement** (avec le nom du fournisseur) tant qu'il n'a pas de mot de passe local. Désactiver la connexion masque le bouton et refuse toute connexion par le fournisseur ; les comptes reliés le restent.

## Niveaux d'accès

| Niveau        | Signification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aucun**     | Le service n'apparaît pas : ni entrée de menu, ni carte du tableau de bord, ni sorties au calendrier, ni résultat de recherche. Ses pages ramènent à l'accueil                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Personnel** | Plex, Emby et Jellyfin : le suivi de lecture du compte, dans l'onglet **Mon Plex** (**Mon Emby**, **Mon Jellyfin**) de la page du service et le widget **Reprendre** ; rien des autres onglets du serveur (lectures en cours, derniers ajouts, bibliothèques, statistiques, historique, utilisateurs). BookOrbit : les statistiques de lecture du compte (onglet **Mon BookOrbit** de la page Activité), avec la clé BookOrbit personnelle qu'il enregistre dans son profil ; aucune des pages de BookOrbit. Audiobookshelf : les statistiques d'écoute du compte (onglet **Mon Audiobookshelf** de la page Activité), avec la clé Audiobookshelf personnelle qu'il enregistre dans son profil ; aucune des pages d'Audiobookshelf |
| **Lecture**   | Consulter les pages du service (bibliothèque, file d'attente, historique, indexeurs, demandes…). Les pages masquent les boutons d'action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Demande**   | Seerr seulement : la **Lecture**, plus les demandes de films et de séries depuis la [découverte](./decouverte.md#demander-avec-seerr). La page Seerr reste en lecture seule et ne liste que ses propres demandes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Écriture**  | Agir aussi : ajouter, modifier, supprimer, lancer une recherche, approuver une demande, mettre un téléchargement en pause…                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

- L'accès à Radarr et Sonarr se règle **par instance** : un utilisateur peut par exemple écrire sur « Films » et seulement lire « Films 4K ».
- La watchlist relève de la découverte : la modifier demande l'**Écriture** sur TMDB.
- Arrêter une lecture Tracearr demande l'**Écriture** sur Tracearr, tout comme les fiches des utilisateurs de Tracearr de la page [Activité](./activite.md#droits) ; le suivi des utilisateurs d'un serveur média demande l'**Écriture** sur ce serveur.
- **Personnel** sur Plex, Emby ou Jellyfin l'emporte : le compte n'a alors aucun accès à Tracearr ni à Tautulli, quoi qu'indique leur ligne, puisqu'ils montrent les lectures de tous les utilisateurs de ces serveurs.
- L'**écriture** sur Prowlarr permet de gérer les indexeurs (ajout, modification, test, activation, suppression), de chercher sur les indexeurs et d'envoyer une release à un client de téléchargement, et de lancer la synchronisation des applications ; en **lecture**, l'onglet **Recherche** est masqué ; les autres commandes de Prowlarr (sauvegarde, recherche de mise à jour…) restent aux administrateurs.
- En **lecture** sur un client de téléchargement, ses fiches torrent et Usenet n'ont pas d'actions et la fiche d'un torrent masque les onglets **Trackers** et **Pairs** (l'adresse d'un tracker porte la clé d'annonce), sur sa page comme sur la page **Téléchargements**.
- En **lecture** sur une instance Radarr, la page **Films** masque les avertissements de Radarr (santé, indexeurs, imports bloqués), et une collection liste ses films sans le profil de qualité ni le dossier racine qui servent à ajouter les absents.
- En **lecture** sur une instance Sonarr, la page **Séries** masque les avertissements de Sonarr (santé, imports bloqués), et l'onglet **Fichiers** d'une série liste ses fichiers sans les actions. En **lecture** sur Radarr ou Sonarr, l'onglet **Réglages** d'un film ou d'une série est masqué.
- En **lecture**, l'état de suivi d'un film, d'une série, d'une saison ou d'un épisode reste visible mais ne peut pas être changé.
- Certaines pages restent **réservées aux administrateurs** quel que soit l'accès : les pages de réglages et de système de chaque service (administration Radarr/Sonarr, réglages et système de Prowlarr, utilisateurs, réglages et tâches de Seerr) et tous les paramètres de Hubarr. Sur l'onglet **Serveur** de Radarr ou Sonarr, la version du service n'est affichée qu'aux administrateurs.

Hubarr contrôle chaque requête sur le serveur : masquer un bouton n'est qu'un confort, un utilisateur sans le droit reçoit un message « Action non autorisée ».

## Utilisateur Seerr des demandes

Une demande faite depuis la découverte part dans Seerr **au nom de l'utilisateur Seerr lié au compte Hubarr** : ses droits Seerr, son approbation automatique et son quota s'appliquent. Quand Seerr est configuré, **Modifier** affiche **Utilisateur Seerr des demandes** :

- **Automatique** (par défaut) : l'utilisateur Seerr du même compte Plex (comptes importés), sinon de même adresse e-mail. Le champ indique celui qui a été trouvé.
- Un utilisateur Seerr choisi : toujours celui-ci.

Sans lien, la demande part avec la seule clé d'API de Seerr, au nom de son administrateur : Seerr l'approuve alors comme une demande de sa part.

## Compte Tracearr

Quand Tracearr est configuré, **Modifier** affiche **Compte Tracearr** : le compte Tracearr dont les lectures marquent les films et les épisodes **Vu** pour ce compte Hubarr (voir [Tracearr](./tracearr.md#vu)). Seul un administrateur le choisit, et un compte Tracearr ne s'associe qu'à un seul compte Hubarr : personne ne peut voir ce qu'un autre regarde. **Aucun** le dissocie et oublie les lectures importées.

## Utilisateurs Emby et Jellyfin

Quand Emby est configuré, **Modifier** affiche **Utilisateur Emby** : l'utilisateur Emby dont le suivi de lecture s'affiche dans l'onglet **Mon Emby** de la [page Emby](./emby.md#dans-la-page-activite) pour ce compte (**Aucun** par défaut). Quand Jellyfin est configuré, **Utilisateur Jellyfin** fait de même pour la [page Jellyfin](./jellyfin.md#dans-la-page-activite) ; chaque serveur a son propre lien. Seul un administrateur le choisit : personne ne peut voir ce qu'un autre regarde. Ce même utilisateur [se connecte avec Emby ou Jellyfin](#se-connecter-avec-emby-ou-jellyfin) quand la connexion est activée : un utilisateur du serveur ne se relie donc qu'à un seul compte. Plex n'a pas besoin de ce choix : un compte importé de Plex ou connecté avec Plex est déjà relié à son compte Plex.

## Modifier ou supprimer un compte

- **Modifier** change l'e-mail, le nom, le rôle, les accès, l'utilisateur Seerr, l'utilisateur Emby et l'utilisateur Jellyfin. Les nouveaux accès s'appliquent aussitôt, sans reconnexion.
- Un **nouveau mot de passe provisoire** ferme les sessions ouvertes du compte.
- **Supprimer** retire le compte et ferme ses sessions. Supprimer une instance Radarr ou Sonarr retire aussi les accès accordés sur elle.
