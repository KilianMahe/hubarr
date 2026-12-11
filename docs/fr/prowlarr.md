# Connecter Prowlarr

Hubarr pilote [Prowlarr](https://prowlarr.com) (API v1) : indexeurs, recherche sur tous les indexeurs, applications synchronisées, réglages et système. Ces écrans sont réservés aux administrateurs.

## Configurer le service

1. Dans Prowlarr, copiez la **clé d'API** (_Settings → General → Security_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Prowlarr**, renseignez l'**URL** telle que Hubarr la joint (par exemple `http://prowlarr:9696`) et la clé d'API.
3. **Tester** vérifie la connexion ; enregistrez.

::: tip Accès réseau
Hubarr interroge Prowlarr depuis son conteneur : `localhost` désigne Hubarr lui-même. Utilisez le nom du service Docker ou l'adresse de la machine hôte.
:::

## Indexeurs

Les pages de Prowlarr forment quatre onglets : **Indexeurs**, **Recherche**, **Historique** et **Applications**.

La page **Indexeurs** donne les compteurs sous son titre (indexeurs, actifs, applications synchronisées) et **Rechercher**, **Tester tout**, **Synchroniser les apps** et **Ajouter** à droite (dans un menu **⋯** sur mobile). Chaque problème signalé par Prowlarr est un bandeau teinté avec **Voir les journaux** (administrateurs) et **Tester**. Le tableau des indexeurs montre le nom avec sa confidentialité et sa définition, le protocole, les capacités (badges **RSS**, **Search**), la priorité, les requêtes, les grabs, les échecs (en rouge au-delà de zéro) et un point d'état ; les indexeurs désactivés sont estompés. Le champ **Filtre** limite la liste aux indexeurs actifs, désactivés, torrent ou usenet. Sur mobile, chaque indexeur est une carte avec ses badges de protocole et de confidentialité (public en vert, semi-privé en orange, privé en rouge), son état, ses compteurs, un interrupteur et les boutons **Modifier**, **Tester** et **Supprimer** ; **Ajouter** est le bouton rond au-dessus du dock.

- **Ajouter** : choisissez une définition dans le catalogue (recherche sans accents, filtres par protocole, confidentialité, langue et catégorie), puis renseignez le nom, le profil d'application, la priorité, la redirection, les étiquettes (**Nouveau** en crée une à la volée) et les champs propres à l'indexeur. **Tester** avant d'ajouter. Sur mobile, le formulaire occupe l'écran, avec **Tester**, **Annuler** et **Sauvegarder** fixés en bas.
- **Ligne d'un indexeur** : le menu **⋯** la modifie, la teste, l'active ou la désactive, ou la supprime (interrupteur et boutons sur les cartes mobiles). Le nom ouvre sa **fiche** : description, capacités de recherche, catégories et historique récent.
- **Tester tout** : chaque indexeur actif est testé ; ceux en échec sont nommés avec leur motif.
- **Synchroniser les applications** : pousse les indexeurs vers Radarr, Sonarr… et suit la commande jusqu'à sa fin.
- **Sélection** : cochez des indexeurs pour les activer, les désactiver, changer leur profil, leur priorité ou leurs étiquettes, ou les supprimer d'un coup.

Les mots de passe et clés des indexeurs ne sont jamais envoyés au navigateur : un champ secret affiche `********` et garde sa valeur si vous n'y touchez pas. Si vous changez l'adresse ou le type de l'indexeur, ressaisissez le secret : Hubarr n'envoie pas celui enregistré vers une nouvelle destination.

## Recherche

L'onglet **Recherche** interroge tous les indexeurs actifs (ou un seul) à partir de deux caractères. Les résultats (titre, indexeur, taille, seeds, âge) se trient par colonne ; le titre mène à la page de l'indexeur quand il en donne une. **Récupérer** envoie la release au client de téléchargement configuré pour l'indexeur.

La recherche demande l'accès en **écriture** à Prowlarr : en **lecture**, l'onglet et le bouton **Rechercher** sont masqués, et l'adresse de la recherche ramène aux indexeurs.

## Applications

L'onglet **Applications** affiche une tuile par application vers laquelle Prowlarr synchronise ses indexeurs (Radarr, Sonarr…), puis les profils de synchronisation, en lecture seule (un tableau sur ordinateur, un profil par ligne sur mobile). Un administrateur les gère par **Gérer**, qui ouvre les paramètres de Prowlarr décrits plus bas.

## Paramètres et système

Ces pages s'ouvrent depuis **Paramètres → Services → Prowlarr**, bouton **Paramètres** (onglets des groupes, puis des pages) ; un bouton **Retour aux paramètres** y ramène. Les paramètres regroupent :

| Page            | Contenu                                                                              |
| --------------- | ------------------------------------------------------------------------------------ |
| Applications    | Applications synchronisées (niveau de synchronisation) et profils de synchronisation |
| Clients téléch. | Clients utilisés par Prowlarr pour ses propres grabs                                 |
| Notifications   | Notifications (grab, santé, mise à jour)                                             |
| Tags            | Étiquettes et leur usage ; une étiquette utilisée ne peut pas être supprimée         |
| Général         | Hôte, sécurité, proxy, journalisation (la clé d'API n'est pas affichée)              |
| Interface       | Formats de date et d'heure, thème, langue de l'interface de Prowlarr                 |

Le groupe **Système** donne le statut et la santé, les tâches planifiées (lancement à la demande), les sauvegardes (création, suppression), les mises à jour (en conteneur, mettez à jour l'image) et les journaux (niveau, recherche) ; sur mobile, tâches, sauvegardes, étiquettes et journaux présentent un élément par ligne. L'onglet **Historique** liste les requêtes, flux RSS et grabs, paginés ou depuis une date (une ligne par évènement sur mobile).

## En cas de problème

- **« Prowlarr ne répond pas »** : l'URL n'est pas joignable depuis le conteneur Hubarr, ou Prowlarr est arrêté. **Réessayer** relance la vérification.
- **Ajout refusé** : le message de Prowlarr est affiché tel quel (adresse invalide, identifiants refusés…).
- **Recherche trop longue** : Prowlarr interroge chaque indexeur en direct ; au-delà de 90 secondes, Hubarr abandonne et le signale.
