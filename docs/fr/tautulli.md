# Connecter Tautulli

Hubarr lit l'activité de votre serveur Plex grâce à [Tautulli](https://tautulli.com) : ses lectures en cours et son historique alimentent la page [Activité](./activite.md), avec ceux des autres sources, et ses statistiques détaillées, graphiques, bibliothèques et utilisateurs ont leur propre onglet **Tautulli**. Ouvert à tout utilisateur de Hubarr qui peut lire Tautulli, sauf un compte au niveau **Personnel** sur un serveur média (voir [Activité](./activite.md#droits)).

## Configurer le service

1. Dans Tautulli, copiez la **clé d'API** (_Settings → Web Interface → API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Tautulli**, renseignez l'**URL** (par exemple `http://tautulli:8181`) et la clé d'API.
3. **Tester** vérifie la connexion ; enregistrez.

## L'onglet Tautulli

Tautulli alimente les onglets fusionnés de la page [Activité](./activite.md) (résumé, en cours, statistiques, historique) : une lecture qu'il enregistre est fusionnée avec la même lecture vue par Tracearr ou Plex. Le nom de son serveur, lu dans Tautulli, est celui du filtre par serveur. Son onglet **Tautulli** (`/activite/tautulli`) garde ce que seul Tautulli donne :

- **Filtres** : période (7, 30 ou 90 jours), métrique (nombre de lectures ou durée) et utilisateur ; ils s'appliquent aux statistiques et aux graphiques.
- **Statistiques** : quatre tuiles (film le plus vu, série la plus vue, utilisateur le plus actif, pic de flux simultanés, avec le jour et l'heure du pic) et le graphique **Lectures par jour de la semaine**, films en couleur d'accent et séries en orange ; sous **Détails**, films et séries les plus regardés et les plus populaires, utilisateurs et plateformes les plus actifs, flux simultanés maximum.
- **Graphiques** : lectures dans le temps (par type de média ou de flux), par heure, par plateforme, par résolution source et de flux, par utilisateur, et flux simultanés. Chaque graphique a une échelle de valeurs ; le survol d'une barre (ou un appui) donne ses valeurs par série et leur total.
- **Historique** : 25 lectures, puis **Charger plus** ; une lecture ouvre la fiche du titre (résumé, genres, réalisation, distribution, caractéristiques du fichier). Puis **Bibliothèques** et **Utilisateurs**.

Les affiches passent par Hubarr : votre navigateur ne contacte jamais Tautulli ni Plex directement.

## En cas de problème

- **« Tautulli est injoignable »** : l'URL n'est pas joignable depuis le conteneur Hubarr.
- **« Clé API Tautulli invalide »** : recopiez la clé d'API de Tautulli.
