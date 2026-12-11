# Connecter qBittorrent

Hubarr pilote [qBittorrent](https://www.qbittorrent.org) (versions 4.x et 5.x) : liste des torrents en temps réel, actions une par une ou groupées, ajout de liens et de fichiers `.torrent`, limites de vitesse et carte VPN avec [Gluetun](./gluetun). Ces écrans sont réservés aux administrateurs.

## Configurer le service

1. Dans qBittorrent, activez l'**interface web** (_Outils → Options → Interface web_) et notez l'utilisateur et le mot de passe.
2. Dans Hubarr, ouvrez **Paramètres → Services → qBittorrent**, renseignez l'**URL** (par exemple `http://qbittorrent:8080`), l'utilisateur et le mot de passe.
3. **Tester** vérifie la connexion ; enregistrez.

Derrière un proxy qui authentifie à la place de qBittorrent (ou avec l'option « Ignorer l'authentification pour les clients du réseau local »), laissez l'utilisateur **ou** le mot de passe vide : Hubarr n'ouvre alors pas de session.

## La page

- **En-tête** : **Ajouter**, puis **Tout mettre en pause** et **Tout reprendre** en boutons ronds.
- **Carte de statistiques** : vitesses de réception et d'envoi en grand avec le point de connexion, bouton **Limite de vitesse** (limites alternatives ; rond sur mobile), puis espace libre, ratio, session en cours (volumes, durée) et, sur grand écran, totaux et pics de la session ; la ligne VPN vient en dernier.
- **Filtres** : états avec leur nombre de torrents, dans un panneau à gauche avec les catégories et étiquettes à partir de 1600 px de large, en puces au-dessus de la liste (avec des champs catégorie et étiquette) en dessous.
- **Liste** : relue toutes les 3 secondes, triée, filtrée (état, catégorie, étiquette, recherche) et paginée. Chaque torrent a un rail de progression : bleu en téléchargement, vert terminé ou en partage, orange en pause, rouge en erreur. Trois vues, au menu **Affichage** comme dans Radarr et Sonarr : liste (une carte par torrent), tableau (par défaut sur ordinateur) et compacte ; sur mobile, où la recherche s'ouvre par un bouton rond à côté du titre, la vue tableau montre les cartes. La page s'ouvre sur la vue et le filtre d'état choisis dans votre **profil** (par défaut, tableau et tous les torrents), pour qBittorrent, Transmission et Deluge ; une vue ou un filtre choisi sur la page ne vaut que pour la visite en cours. Le tri et la taille de page sont mémorisés sur l'appareil.
- **Badge de catégorie** : une catégorie Radarr (`movies`, `films`, `radarr`) ou Sonarr (`tv`, `series`, `sonarr`…) est cliquable et ouvre la fiche du film ou de la série correspondante dans Hubarr, toutes instances confondues.
- **Page de la release** (icône flèche, aussi en **Lecture**) : sur un torrent d'une catégorie Radarr ou Sonarr, ouvre la page de la release sur son indexeur dans un nouvel onglet (l'_URL d'informations_ de Radarr et Sonarr), retrouvée par l'empreinte du torrent sur les instances que vous pouvez lire. Absente quand Radarr ou Sonarr ne la connaissent pas (torrent ajouté à la main, historique purgé, torrent terminé récupéré il y a longtemps).
- **Sélection** : cases à cocher (Maj+clic pour une plage), ou **Mode sélection** (avec **Tout sélectionner** ; sur mobile, un bouton rond ou un appui long, qui affichent les cases), puis reprendre, mettre en pause, vérifier, changer de catégorie ou supprimer (avec ou sans les fichiers).
- **Fiche d'un torrent** : propriétés, fichiers (priorité modifiable), trackers et pairs ; pause ou reprise, vérification, réannonce, suppression. Le panneau **Plus d'actions** donne le démarrage forcé, le téléchargement séquentiel, les premières et dernières pièces d'abord, le renommage, la catégorie et les limites de vitesse du torrent.
- Avec l'accès **Lecture** au client, la fiche ne montre que les onglets **Général** et **Fichiers**, sans actions ; la priorité des fichiers est affichée mais ne se change pas. Les trackers (leur adresse porte votre clé d'annonce) et les pairs restent masqués.
- **Ajouter** : liens magnet ou URL `.torrent` (un par ligne), fichiers `.torrent` par glisser-déposer, catégorie, dossier de destination (proposé comme dans qBittorrent : son dossier par défaut, ou celui de la catégorie choisie), démarrage immédiat ou en pause. Les adresses des métadonnées cloud sont refusées.
- **Limites de vitesse** : limites globales en Mo/s (vide = illimité) et bascule des limites alternatives.

## En cas de problème

- **« Impossible de contacter qBittorrent »** : l'URL n'est pas joignable depuis le conteneur Hubarr, ou l'interface web est désactivée.
- **Identifiants refusés** : qBittorrent bannit une adresse après plusieurs échecs ; vérifiez les identifiants puis attendez la fin du bannissement.
- **Action refusée** : le message de qBittorrent est affiché tel quel.
