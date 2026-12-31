# Connecter gpu-dashboard

[gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard) lit les cartes graphiques d'un serveur Linux (NVIDIA, AMD et Intel) et sert leurs mesures par une API REST. Hubarr les montre sur la page **Carte graphique** et dans un widget de l'accueil, par exemple pour voir si un transcodage passe vraiment par la carte. La page est réservée aux administrateurs et apparaît dans le menu latéral, section **Infrastructure** (dans **Plus** sur mobile), une fois gpu-dashboard configuré.

## Prérequis

gpu-dashboard tourne sur le serveur qui contient la carte, et Hubarr doit pouvoir le joindre. Avec une carte NVIDIA :

```yaml
services:
  gpu-dashboard:
    image: ghcr.io/kilianmahe/gpu-dashboard:latest
    restart: unless-stopped
    init: true
    ports:
      - '7090:7090' # ouvert au réseau, pour que Hubarr puisse le joindre
    environment:
      NVIDIA_DRIVER_CAPABILITIES: utility
      GPU_DASHBOARD_PASSWORD: ${GPU_DASHBOARD_PASSWORD} # 12 caractères au moins
      GPU_DASHBOARD_API_KEY: ${GPU_DASHBOARD_API_KEY} # 24 caractères au moins
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

L'exemple du projet n'ouvre le port que sur le serveur lui-même (`127.0.0.1:7090`) : ouvrez-le comme ci-dessus si Hubarr tourne ailleurs ou dans un autre conteneur. Pour les cartes AMD et Intel (expérimental) et toutes les options, voir la [documentation de gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard#readme).

## Configuration

Dans **Paramètres → Services externes → gpu-dashboard** :

| Champ   | Valeur                                                           |
| ------- | ---------------------------------------------------------------- |
| URL     | Adresse de gpu-dashboard, par exemple `http://192.168.1.10:7090` |
| Clé API | La valeur de `GPU_DASHBOARD_API_KEY`                             |

**Tester** appelle `/api/v1/version` avec la clé. gpu-dashboard apparaît alors sur la page [Monitoring](./monitoring.md) avec sa version, et ses mises à jour sont vérifiées sur GitHub.

## La page

Pour chaque carte, avec son nom et son pilote :

- **Utilisation** : charge de la carte, encodage et décodage vidéo (un seul moteur vidéo chez Intel) ;
- **Mémoire vidéo** : utilisée, libre et totale ;
- **État** : température (orange 10 °C sous le seuil d'alerte, rouge au-delà), ventilateur, consommation et fréquences.

Une mesure que la carte ne donne pas n'est pas affichée, plutôt que d'afficher zéro : beaucoup de cartes grand public ne donnent pas leur consommation, par exemple.

**Historique** trace l'utilisation, la vidéo, la mémoire, la température ou la consommation sur 24 heures, 7 jours ou 30 jours, pour la carte choisie dans la liste s'il y en a plusieurs. Hubarr prend une mesure à chaque passage du monitoring (toutes les minutes par défaut), la garde 48 heures, puis en fait la moyenne par heure, gardée 30 jours.

La page lit gpu-dashboard toutes les 10 secondes tant qu'elle est ouverte (cadence **Système** des réglages d'affichage). Quand les mesures sont illisibles, elle en donne le motif : injoignable, clé refusée, ou mesures figées depuis plus de 3 minutes.

## Notifications

Avec les [notifications](./notifications.md) configurées, une **Alerte de la carte graphique** part vers les administrateurs quand une carte reste au-dessus de son seuil de température pendant la durée choisie. Le bouton de réglage de la page fixe le seuil (85 °C par défaut) et la durée (10 minutes).

## Accueil

Le widget **Carte graphique** de l'[accueil](./tableau-de-bord.md) montre les mêmes mesures, aux administrateurs seulement.
