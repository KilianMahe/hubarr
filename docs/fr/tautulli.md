# Connecter Tautulli

Hubarr affiche l'activité de votre serveur Plex grâce à [Tautulli](https://tautulli.com) : lectures en cours, statistiques, graphiques, historique, bibliothèques et utilisateurs. La page est ouverte à tous les utilisateurs de Hubarr.

## Configurer le service

1. Dans Tautulli, copiez la **clé d'API** (_Settings → Web Interface → API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Tautulli**, renseignez l'**URL** (par exemple `http://tautulli:8181`) et la clé d'API.
3. **Tester** vérifie la connexion ; enregistrez.

## La page

- **En-tête** : la page s'intitule **Activité** ; quand Tracearr ou Emby est aussi configuré, un sélecteur **Tautulli · Tracearr · Emby** (selon les services configurés) en haut à droite (sous le titre sur mobile) passe d'une source à l'autre. Deux onglets, en haut sur ordinateur et dans la barre du bas sur mobile : **Résumé** (`/tautulli` : lectures en cours et résumé du visionnage) et **Statistiques** (`/tautulli/statistiques` : filtres, statistiques, graphiques, historique, bibliothèques et utilisateurs).
- **En cours de lecture** : une ligne de résumé (flux, direct play, transcodages, débit avec LAN et WAN), puis une carte par lecture (affiche, titre, utilisateur et lecteur, pastille **Direct Play** verte, **Direct Stream** bleue ou **Transcodage** orange, codecs, qualité, débit et réseau en chasse fixe, progression en minutes, **42 / 112 min**, ou en pourcentage si la durée est inconnue), relue toutes les 10 secondes ; un clic ouvre la fiche du titre (résumé, genres, réalisation, distribution, caractéristiques du fichier).
- **Visionnage** (onglet Résumé), sur **7**, **30** ou **90 jours** : temps de visionnage, lectures, spectateurs distincts et part des lectures transcodées, puis les cinq premiers spectateurs, films les plus vus, séries les plus vues et clients (plateformes), chacun avec ses lectures et son temps de visionnage. Il porte sur tout le serveur, quels que soient les filtres de l'onglet Statistiques, et est gardé une minute.
- **Filtres** : période (7, 30 ou 90 jours), métrique (nombre de lectures ou durée) et utilisateur ; ils s'appliquent aux statistiques et aux graphiques.
- **Statistiques** : quatre tuiles (film le plus vu, série la plus vue, utilisateur le plus actif, pic de flux simultanés, avec le jour et l'heure du pic) et le graphique **Lectures par jour de la semaine**, films en couleur d'accent et séries en orange ; sous **Détails**, films et séries les plus regardés et les plus populaires, utilisateurs et plateformes les plus actifs, flux simultanés maximum.
- **Graphiques** : lectures dans le temps (par type de média ou de flux), par heure, par plateforme, par résolution source et de flux, par utilisateur, et flux simultanés. Chaque graphique a une échelle de valeurs ; le survol d'une barre (ou un appui) donne ses valeurs par série et leur total.
- **Historique** : 25 lectures, puis **Charger plus** ; **Bibliothèques** et **Utilisateurs**.

Les affiches passent par Hubarr : votre navigateur ne contacte jamais Tautulli ni Plex directement.

## En cas de problème

- **« Tautulli est injoignable »** : l'URL n'est pas joignable depuis le conteneur Hubarr.
- **« Clé API Tautulli invalide »** : recopiez la clé d'API de Tautulli.
