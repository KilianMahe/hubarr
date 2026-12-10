# Connecter Glances

[Glances](https://github.com/nicolargo/glances) est un moniteur système qui sert ses mesures par une API REST. Hubarr les lit pour montrer les ressources d'une machine **et ses conteneurs** sur la page **Glances**, sans jamais accéder lui-même à Docker : Glances garde le socket Docker de son côté. La page est réservée aux administrateurs et apparaît dans le menu latéral, section **Infrastructure** (dans **Plus** sur mobile), une fois Glances configuré.

## Prérequis

- **Glances 5.0 ou plus récent**, lancé en mode serveur web (`glances -w`). Hubarr utilise l'API v5 (`/api/5`) ; un Glances plus ancien ne sert que `/api/4`, et la page indique alors que Glances 5 est requis.
- Un seul Glances, donc une seule machine, pour l'instant.

Un exemple Compose qui voit le réseau, les disques et les conteneurs de la machine :

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    network_mode: host # interfaces réseau de la machine
    environment:
      - GLANCES_OPT=-w # mode serveur web (API sur le port 61208)
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro # conteneurs (Glances seulement)
      - /:/rootfs:ro # systèmes de fichiers de la machine
```

- Sans `network_mode: host`, Glances ne voit que le réseau de son propre conteneur.
- Sans la racine montée (`/:/rootfs:ro`), il ne voit que les fichiers de son conteneur ; les fichiers que Docker y monte (`/etc/hosts`, `/etc/hostname`, `/etc/resolv.conf`) sont toujours écartés.
- Dans un conteneur, Glances donne l'identifiant du conteneur comme nom d'hôte : réglez un **nom de la machine** dans les réglages de la page.

Pour protéger l'API, lancez Glances avec `--password` (et au besoin `--username`, `glances` par défaut).

## Configuration

Dans **Paramètres → Services externes → Glances** :

| Champ        | Valeur                                                                   |
| ------------ | ------------------------------------------------------------------------ |
| URL          | Adresse de Glances, par exemple `http://192.168.1.10:61208`              |
| Utilisateur  | Seulement si vous l'avez changé avec `--username` (`glances` par défaut) |
| Mot de passe | Seulement si Glances a été lancé avec `--password`                       |

**Tester** appelle `/api/5/version`. Glances apparaît alors sur la page [Monitoring](./monitoring.md) avec sa version, et ses mises à jour sont vérifiées sur GitHub.

## La page

L'**en-tête** donne le nom de la machine, le système, le noyau, la durée de fonctionnement et la version de Glances. La page a quatre onglets (l'onglet ouvert est gardé dans l'adresse : un lien l'ouvre directement).

### Ressources

- **Processeur** : modèle, utilisation moyenne, cœurs et threads, barres par thread, cœur le plus chaud et **charge** sur 1, 5 et 15 minutes ;
- **Mémoire** : programmes, cache (rendu à la demande), mémoire libre et swap ;
- **Volumes** : espace occupé de chaque système de fichiers ;
- **Disques** : débits de lecture et d'écriture de chaque disque entier (les partitions sont écartées) ;
- **Températures** : les capteurs de température, avec leurs seuils quand ils sont plausibles ;
- **Cartes graphiques** : charge, mémoire et température, si Glances en remonte ;
- **Réseau** : une carte par interface réelle (les interfaces virtuelles de Docker sont écartées), débits du moment et dernière heure ; **Masquer** retire une interface inutile, réaffichable depuis les réglages ;
- **Historique** : processeur, mémoire (programmes, swap et ensemble des conteneurs), température du processeur ou réseau sur 24 heures, 7 jours ou 30 jours. Glances ne garde que quelques heures : Hubarr prend une mesure à chaque passage du monitoring (toutes les minutes par défaut), la garde 48 heures, puis en fait la moyenne par heure, gardée 30 jours.

### Conteneurs

Nom et image, état, processeur (100 % = un cœur), mémoire, débits réseau et disque, durée de fonctionnement. La liste se filtre par nom ou image et se trie par n'importe quelle colonne (un menu de tri sur mobile), les plus gourmands d'abord.

### Processus

Compteurs de Glances (processus, en cours, en veille, threads), puis les processus avec leur PID, nom et ligne de commande, utilisateur, état, processeur, mémoire (résidente, avec sa part du total au survol), threads et débits disque. La recherche (nom, commande, utilisateur ou PID) et le tri portent sur toute la liste ; les 100 premiers sont affichés.

### Alertes

Les seuils que Glances surveille (processeur, charge, mémoire, swap, volumes, capteurs…), avec ses propres seuils :

- **En cours** : les mesures encore au-dessus de leur seuil, avec leur niveau, leur valeur et depuis quand ;
- **Historique** : les derniers changements de niveau gardés par Glances (200 au plus, perdus quand Glances redémarre), du plus récent au plus ancien, avec les processus les plus gourmands au moment d'une alerte du processeur.

La page lit Glances toutes les 10 secondes tant qu'elle est ouverte (cadence **Système** des réglages d'affichage), un plugin à la fois ; le système et le nombre de cœurs ne sont relus que toutes les 10 minutes, les processus et les alertes seulement onglet ouvert.

## Accueil

Sans [TrueNAS](./truenas.md), le widget **Charge du serveur** de l'[accueil](./tableau-de-bord.md) reprend le processeur et le réseau de la page Glances ; sans Glances non plus, ceux de la page [Hôte](./hote.md).
