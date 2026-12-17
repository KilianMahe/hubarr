# Connecter Seerr

Hubarr administre [Seerr](https://github.com/Fallenbagel/jellyseerr) (anciennement Jellyseerr / Overseerr) : demandes des utilisateurs, comptes et permissions, réglages, serveurs Radarr et Sonarr, tâches, cache et journaux. Ces écrans sont réservés aux administrateurs. Les utilisateurs au niveau **Demande** peuvent [demander des titres depuis la découverte](./decouverte.md#demander-avec-seerr), au nom de leur propre utilisateur Seerr ; leur page des demandes ne liste que leurs propres demandes (celles de leur utilisateur Seerr), et son bouton **Nouvelle demande** ouvre la découverte (un bouton rond **+** sur mobile).

## Configurer le service

1. Dans Seerr, copiez la **clé d'API** (_Paramètres → Général → Clé API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Seerr**, renseignez l'**URL** (par exemple `http://seerr:5055`) et la clé.
3. **Tester** vérifie la connexion ; enregistrez.

## Demandes

Dans le menu, **Demandes** ouvre les demandes Seerr. Avec [BookOrbit](./bookorbit.md#demandes-de-livres) également affiché, **Demandes** est un groupe avec une ligne **Seerr** et une ligne **BookOrbit**, et un sélecteur à la place de **Seerr**, sous le titre de la page, passe aux demandes de livres (sur mobile, sous le titre).

La page s'ouvre sur les demandes **En attente**, les plus récentes d'abord. Onglets d'état avec leurs compteurs (puces sur mobile), type (films ou séries) et tri (date de demande ou de modification), conservés dans l'adresse de la page, et un champ pour filtrer la page par titre ou demandeur. Chaque ligne montre l'affiche, le titre, le type, l'année (et **demandé en 4K**), le demandeur et le délai. Une demande en attente a un seul sélecteur **Destination**, **● Serveur · Profil**, qui liste les profils de chaque serveur Radarr ou Sonarr configuré dans Seerr : il est prérempli avec le serveur de la demande ou celui par défaut (le serveur 4K pour une demande en 4K) ; un autre choix est enregistré avant **Approuver** (le dossier racine suit le serveur). **Refuser** est à côté, et **Tout approuver (N)** approuve toutes les demandes en attente affichées, chacune avec sa destination ; sur mobile, il est dans un bandeau **N demandes à valider** au-dessus de la liste. Sur ordinateur, les autres demandes montrent leur état en badge coloré (disponible, en cours, partiellement disponible…) ; sur mobile, en point et libellé. Le menu **⋯** **modifie** une demande (profil de qualité, dossier racine, étiquettes Radarr ou Sonarr, demandeur, saisons), **relance** une demande approuvée et **supprime** une demande. Sur ordinateur, **Utilisateurs** ouvre la liste des comptes.

## Utilisateurs

Une ligne par utilisateur dans une carte arrondie, avec le nombre d'utilisateurs à côté du titre : initiales, nom, badge du rôle, e-mail, nombre de demandes et date d'inscription (un champ de recherche apparaît au-delà de six utilisateurs) ; un clic sur la ligne ou le nom ouvre la fiche de l'utilisateur, la corbeille supprime le compte après confirmation. **Créer un utilisateur** local, **Importer Jellyfin** (seuls les comptes pas encore importés sont proposés ; tous deux dans le menu **⋮** sur mobile). La fiche d'un utilisateur regroupe, en cartes de lignes de réglage, ses paramètres (profil, régions et langues, quotas : limite et jours côte à côte), son mot de passe (8 caractères au moins), ses **permissions** (les permissions dépendantes se grisent comme dans Seerr ; celles de la 4K n'apparaissent que si un serveur 4K existe), ses notifications et ses demandes (une par ligne avec un badge d'état) ; **Utilisateurs**, au-dessus des onglets, ramène à la liste, et chaque formulaire a un bouton **Annuler** qui rétablit les valeurs enregistrées. Le compte propriétaire n'est jamais modifié depuis Hubarr, et un compte administrateur ne peut pas être supprimé.

## Réglages

Les réglages et le système de Seerr s'ouvrent depuis **Paramètres → Services → Seerr**, bouton **Paramètres** ; un bouton **Retour aux paramètres** y ramène, et deux rangées d'onglets (réglages, système, puis leurs pages) passent d'une page à l'autre.

- **Général** et **Utilisateurs par défaut** : nom et URL de l'application, régions et langues, filtres, demandes partielles ; modes de connexion, quotas et permissions par défaut.
- **Jellyfin** : paramètres en lecture seule et **analyse manuelle** des bibliothèques.
- **Services** : serveurs Radarr et Sonarr (ajout, test, modification, suppression) et règles de substitution.
- **Tâches & Cache**, **Logs**, **À propos**, **Mises à jour** (notes de version publiées sur GitHub).

Les pages de réglages sont des cartes de lignes de réglage (titre à gauche, champ ou interrupteur à droite), avec les boutons d'enregistrement à droite sous les cartes ; serveurs et règles se listent un par ligne avec les badges **Par défaut** et **4K** ; tâches, cache et journaux sont des tableaux dans une carte arrondie, un élément par ligne sur mobile.

Les clés d'API (celle de Seerr, de Jellyfin et des serveurs Radarr/Sonarr) ne sont jamais affichées : le champ montre `********`, et le laisser tel quel conserve la clé enregistrée.
