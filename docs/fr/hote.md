# Hôte

La page **Hôte** montre les ressources de la machine qui fait tourner Hubarr, lues directement depuis son conteneur : rien à configurer, aucun service en plus, aucun accès à Docker. Elle est réservée aux administrateurs et apparaît dans le menu latéral, section **Infrastructure** (dans **Plus** sur mobile).

## La page

- **En-tête** : nom de la machine, version du noyau et durée de fonctionnement ;
- **Processeur** : modèle, anneau de l'utilisation moyenne, cœurs et threads, utilisation la plus haute, cœur le plus chaud quand la machine expose la température de chaque cœur, **charge** sur 1, 5 et 15 minutes, et un histogramme de l'utilisation de chaque thread ;
- **Mémoire** : mémoire totale, répartie entre les programmes, le cache et les tampons (rendus à la demande) et la mémoire libre, puis le swap utilisé ;
- **Hubarr** : processeur de son conteneur (100 % = un cœur), mémoire de son conteneur face à sa limite, mémoire du processus et son tas JavaScript, délai de la boucle d'événements (moyenne et 99e centile), taille de la base SQLite et durée de fonctionnement ;
- **Volumes** : chaque système de fichiers monté dans le conteneur (`/data` d'abord, puis vos dossiers de médias), compté une seule fois même s'il est monté plusieurs fois, avec sa place utilisée, en orange 10 points sous le seuil d'alerte et en rouge au-delà ;
- **Températures** : les capteurs que la machine expose (processeur, disques NVMe, chipset…), colorés d'après leurs propres seuils ou, à défaut, d'après l'alerte de température ;
- **Réseau** : une carte par interface, avec son adresse, l'état du lien, les débits entrant et sortant du moment et la dernière heure. Un administrateur masque une interface inutile par son bouton **Masquer** et la réaffiche dans les réglages de la page ;
- **Historique** : processeur (machine et Hubarr), mémoire (programmes, swap et conteneur de Hubarr), température du processeur ou réseau sur 24 heures, 7 jours ou 30 jours. Une mesure est prise à chaque passage du [monitoring](./monitoring.md) (chaque minute par défaut), gardée 48 heures, puis moyennée par heure et gardée 30 jours.

## Ce que voit le conteneur

Hubarr lit `/proc`, `/sys` et son cgroup, lisibles par tout conteneur. Certaines mesures dépendent de la façon dont le conteneur est lancé :

- **Réseau** : avec le réseau bridge par défaut, Hubarr ne voit que **sa propre** interface, et la page le signale. Pour suivre le réseau de la machine, lancez le conteneur avec `network_mode: host` (Compose) ou `--network host` ; les interfaces virtuelles de Docker (`veth…`, `br-…`, `docker0`) sont alors écartées.
- **Volumes** : seuls les dossiers montés dans le conteneur apparaissent. Montez vos dossiers de médias (en lecture seule, cela suffit) pour suivre leur place.
- **Températures** : elles viennent de `/sys/class/hwmon` (ou `/sys/class/thermal`) ; une machine virtuelle ou certains NAS n'en exposent aucune, la section est alors masquée.
- **Processeur, mémoire, charge et durée de fonctionnement** sont toujours ceux de la machine.

```yaml
services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    network_mode: host # réseau de la machine sur la page Hôte
    volumes:
      - hubarr_data:/data
      - /mnt/media:/media:ro # place du volume des médias sur la page Hôte
```

## Notifications

Avec les [notifications](./notifications.md) configurées, une **Alerte de l'hôte** part vers les administrateurs :

- quand le processeur, la mémoire ou la température du processeur reste au-dessus de son seuil pendant la durée choisie ;
- quand un volume dépasse son seuil de remplissage (au plus une fois toutes les 6 heures par volume).

Le bouton de réglage de la page fixe les seuils du processeur et de la mémoire (90 % par défaut), la température du processeur (85 °C), la durée (10 minutes), le seuil de remplissage d'un volume (90 %) et les interfaces réseau affichées (les interfaces masquées quittent aussi le cumul réseau de l'historique).

## Accueil

Sans [TrueNAS](./truenas.md) ni [Glances](./glances.md), le widget **Charge du serveur** de l'[accueil](./tableau-de-bord.md) reprend le processeur et le réseau de la page Hôte.
