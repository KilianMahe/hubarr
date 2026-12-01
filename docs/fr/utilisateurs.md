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
3. Choisissez le rôle. Pour un **Utilisateur**, réglez l'accès à chaque service : **Aucun**, **Lecture** ou **Écriture**, et **Demande** pour Seerr. Les boutons **Tout :** appliquent Aucun, Lecture ou Écriture à toutes les lignes.
4. Choisissez **Créer le compte**, puis transmettez l'e-mail et le mot de passe provisoire à la personne. Elle peut changer son mot de passe dans son profil.

## Comptes Plex

Quand [Plex](./plex.md) est configuré, **Paramètres → Utilisateurs** affiche un bloc **Plex**.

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

## Niveaux d'accès

| Niveau       | Signification                                                                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aucun**    | Le service n'apparaît pas : ni entrée de menu, ni carte du tableau de bord, ni sorties au calendrier, ni résultat de recherche. Ses pages ramènent à l'accueil                                                   |
| **Lecture**  | Consulter les pages du service (bibliothèque, file d'attente, historique, indexeurs, demandes…). Les pages affichent une pastille **Lecture seule** et masquent les boutons d'action                             |
| **Demande**  | Seerr seulement : la **Lecture**, plus les demandes de films et de séries depuis la [découverte](./decouverte.md#demander-avec-seerr). La page Seerr reste en lecture seule et ne liste que ses propres demandes |
| **Écriture** | Agir aussi : ajouter, modifier, supprimer, lancer une recherche, approuver une demande, mettre un téléchargement en pause…                                                                                       |

- L'accès à Radarr et Sonarr se règle **par instance** : un utilisateur peut par exemple écrire sur « Films » et seulement lire « Films 4K ».
- La watchlist relève de la découverte : la modifier demande l'**Écriture** sur TMDB.
- Arrêter une lecture Tracearr demande l'**Écriture** sur Tracearr.
- L'**écriture** sur Prowlarr permet de gérer les indexeurs (ajout, modification, test, activation, suppression) et de lancer la synchronisation des applications ; les autres commandes de Prowlarr (sauvegarde, recherche de mise à jour…) restent aux administrateurs.
- En **lecture**, l'état de suivi d'un film, d'une série, d'une saison ou d'un épisode reste visible mais ne peut pas être changé.
- Certaines pages restent **réservées aux administrateurs** quel que soit l'accès : les pages de réglages et de système de chaque service (administration Radarr/Sonarr, réglages et système de Prowlarr, utilisateurs, réglages et tâches de Seerr) et tous les paramètres de Hubarr. Sur l'onglet **Serveur** de Radarr ou Sonarr, la version du service n'est affichée qu'aux administrateurs.

Hubarr contrôle chaque requête sur le serveur : masquer un bouton n'est qu'un confort, un utilisateur sans le droit reçoit un message « Action non autorisée ».

## Utilisateur Seerr des demandes

Une demande faite depuis la découverte part dans Seerr **au nom de l'utilisateur Seerr lié au compte Hubarr** : ses droits Seerr, son approbation automatique et son quota s'appliquent. Quand Seerr est configuré, **Modifier** affiche **Utilisateur Seerr des demandes** :

- **Automatique** (par défaut) : l'utilisateur Seerr du même compte Plex (comptes importés), sinon de même adresse e-mail. Le champ indique celui qui a été trouvé.
- Un utilisateur Seerr choisi : toujours celui-ci.

Sans lien, la demande part avec la seule clé d'API de Seerr, au nom de son administrateur : Seerr l'approuve alors comme une demande de sa part.

## Utilisateur Emby

Quand Emby est configuré, **Modifier** affiche **Utilisateur Emby** : l'utilisateur Emby dont le suivi de lecture s'affiche en haut de la [page Emby](./emby.md#page-emby) pour ce compte (**Aucun** par défaut). Seul un administrateur le choisit : personne ne peut voir ce qu'un autre regarde. Plex n'a pas besoin de ce choix : un compte importé de Plex ou connecté avec Plex est déjà relié à son compte Plex.

## Modifier ou supprimer un compte

- **Modifier** change l'e-mail, le nom, le rôle, les accès, l'utilisateur Seerr et l'utilisateur Emby. Les nouveaux accès s'appliquent aussitôt, sans reconnexion.
- Un **nouveau mot de passe provisoire** ferme les sessions ouvertes du compte.
- **Supprimer** retire le compte et ferme ses sessions. Supprimer une instance Radarr ou Sonarr retire aussi les accès accordés sur elle.
