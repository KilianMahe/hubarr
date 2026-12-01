# Connecter Seerr

Hubarr administre [Seerr](https://github.com/Fallenbagel/jellyseerr) (anciennement Jellyseerr / Overseerr) : demandes des utilisateurs, comptes et permissions, réglages, serveurs Radarr et Sonarr, tâches, cache et journaux. Ces écrans sont réservés aux administrateurs. Les utilisateurs au niveau **Demande** peuvent [demander des titres depuis la découverte](./decouverte.md#demander-avec-seerr), au nom de leur propre utilisateur Seerr ; leur page des demandes ne liste que leurs propres demandes (celles de leur utilisateur Seerr), et son bouton **Nouvelle demande** ouvre la découverte.

## Configurer le service

1. Dans Seerr, copiez la **clé d'API** (_Paramètres → Général → Clé API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Seerr**, renseignez l'**URL** (par exemple `http://seerr:5055`) et la clé.
3. **Tester** vérifie la connexion ; enregistrez.

## Demandes

La page s'ouvre sur les demandes **En attente**, les plus récentes d'abord. Onglets d'état avec leurs compteurs (puces sur mobile), type (films ou séries) et tri (date de demande ou de modification), conservés dans l'adresse de la page, et un champ pour filtrer la page par titre ou demandeur. Chaque ligne montre l'affiche, le titre, le type, l'année (et **demandé en 4K**), le demandeur et le délai. Une demande en attente a un seul sélecteur **Destination**, **● Serveur · Profil**, qui liste les profils de chaque serveur Radarr ou Sonarr configuré dans Seerr : il est prérempli avec le serveur de la demande ou celui par défaut (le serveur 4K pour une demande en 4K) ; un autre choix est enregistré avant **Approuver** (le dossier racine suit le serveur). **Refuser** est à côté, et **Tout approuver (N)** approuve toutes les demandes en attente affichées, chacune avec sa destination (sur ordinateur). Le menu **⋯** **modifie** une demande (profil de qualité, dossier racine, étiquettes Radarr ou Sonarr, demandeur, saisons), **relance** une demande approuvée et **supprime** une demande. Sur ordinateur, **Utilisateurs** ouvre la liste des comptes.

## Utilisateurs

Une carte par utilisateur, comme dans l'onglet **Utilisateurs** de Tracearr : initiales, nom et e-mail, nombre de demandes, date d'inscription et rôle (un champ de recherche apparaît au-delà de six utilisateurs) ; un clic ouvre la fiche de l'utilisateur, la corbeille supprime le compte après confirmation. **Créer un utilisateur** local, **Importer Jellyfin** (seuls les comptes pas encore importés sont proposés ; tous deux dans le menu **⋮** sur mobile). La fiche d'un utilisateur regroupe ses paramètres (nom, e-mail, régions et langues, quotas), son mot de passe (8 caractères au moins), ses **permissions** (les permissions dépendantes se grisent comme dans Seerr ; celles de la 4K n'apparaissent que si un serveur 4K existe), ses notifications et ses demandes ; **Utilisateurs**, au-dessus des onglets, ramène à la liste, et chaque formulaire a un bouton **Annuler** qui rétablit les valeurs enregistrées. Le compte propriétaire n'est jamais modifié depuis Hubarr, et un compte administrateur ne peut pas être supprimé.

## Réglages

Les réglages et le système de Seerr s'ouvrent depuis **Paramètres → Services → Seerr**, bouton **Paramètres** ; un bouton **Retour aux paramètres** y ramène, et deux rangées d'onglets (réglages, système, puis leurs pages) passent d'une page à l'autre.

- **Général** et **Utilisateurs par défaut** : nom et URL de l'application, régions et langues, filtres, demandes partielles ; modes de connexion, quotas et permissions par défaut.
- **Jellyfin** : paramètres en lecture seule et **analyse manuelle** des bibliothèques.
- **Services** : serveurs Radarr et Sonarr (ajout, test, modification, suppression) et règles de substitution.
- **Tâches & Cache**, **Logs**, **À propos**, **Mises à jour** (notes de version publiées sur GitHub).

Les clés d'API (celle de Seerr, de Jellyfin et des serveurs Radarr/Sonarr) ne sont jamais affichées : le champ montre `********`, et le laisser tel quel conserve la clé enregistrée.
