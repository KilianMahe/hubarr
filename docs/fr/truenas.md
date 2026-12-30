# Connecter TrueNAS

Hubarr suit votre serveur [TrueNAS SCALE](https://www.truenas.com/truenas-scale/) : processeur, mémoire et température, pools ZFS et leurs disques, alertes actives, et vous prévient quand quelque chose ne va pas. TrueNAS **24.10 et les versions suivantes** sont pris en charge.

## Configurer le service

1. Dans TrueNAS, créez une clé d'API : **menu de l'utilisateur (en haut à droite) → API Keys → Add**. Copiez la clé (`1-…`), elle n'est affichée qu'une fois.
2. Dans Hubarr, ouvrez **Paramètres → Services → TrueNAS** et renseignez :
   - l'**URL** de l'interface web de TrueNAS, **en https** (par exemple `https://truenas.local`) ;
   - la **clé d'API** ;
   - avec TrueNAS 25.04 et plus, l'**utilisateur de la clé** (le compte TrueNAS auquel elle appartient). Il peut rester vide en 24.10.
3. TrueNAS utilise par défaut un certificat auto-signé : cochez **Accepter un certificat auto-signé**. La connexion reste chiffrée, mais le certificat n'est pas vérifié : à réserver au réseau local.
4. **Tester** vérifie la connexion ; enregistrez.

::: warning Utilisez https
TrueNAS révoque une clé d'API reçue sans chiffrement. Avec une adresse en `http://`, Hubarr affiche un avertissement dans les paramètres et sur la page TrueNAS : passez en `https://`.
:::

Hubarr dialogue avec TrueNAS par son API WebSocket. Il essaie d'abord l'API de TrueNAS 25.04 et plus (`/api/current`), puis se replie seul sur l'API historique de la 24.10 (`/websocket`). La connexion reste ouverte et se rouvre après une coupure (au bout d'une seconde, puis de plus en plus tard, jusqu'à une minute). Quand vous mettez TrueNAS à jour, rien n'est à changer dans Hubarr.

## La page

**TrueNAS** apparaît dans le menu latéral, section **Infrastructure**. La page présente :

- **En-tête** : nom du serveur, version de TrueNAS, durée de fonctionnement (et **API historique (24.10)** quand c'est elle qui sert) ;
- **Processeur** : modèle, anneau de l'utilisation moyenne, cœurs et threads, utilisation la plus haute (et combien de threads l'atteignent), cœur le plus chaud, et un histogramme de l'utilisation de chaque thread et de la température de chaque cœur ;
- **Mémoire** : mémoire totale, répartie entre mémoire libre, cache ZFS (rendu à la demande) et services ;
- **Réseau** : une carte par interface, avec son adresse IPv4, l'état du lien, les débits entrant et sortant actuels et la dernière heure (un point toutes les 30 secondes). Un administrateur masque une interface inutile avec son bouton **Masquer**, et la réaffiche depuis les réglages de la page ;
- **Pools** : une carte par pool, avec son état, l'anneau de l'espace utilisé, la topologie des données (par exemple **2 × RAIDZ1 · 3 disques par vdev**), la capacité utile et l'espace libre (du dataset racine du pool, parité exclue, comme dans TrueNAS), le dernier scrub et sa durée (ou le scrub ou la reconstruction en cours), puis les disques en erreur, les vdevs de données, les caches, les logs, les spares et le nombre de disques ;
- **Historique** : processeur, mémoire (cache ZFS, services et total utilisé, en taille mémoire), température, réseau (débits entrant et sortant de toutes les interfaces) ou disques (lecture et écriture cumulées de tous les disques) sur 24 heures ou 7 jours, en courbe d'aire. Une mesure est relevée à chaque passage du [monitoring](./monitoring.md) (toutes les minutes par défaut) et gardée 7 jours ;
- **Disques** : chaque disque avec son type (HDD et vitesse de rotation, SSD), son modèle, son numéro de série, sa taille, son pool, sa température (orange puis rouge au-delà de 45 / 55 °C pour un disque dur, 60 / 70 °C pour un SSD ; inconnue pour un disque en veille) et son état et ses erreurs dans son pool. Tableau sur ordinateur, une carte par disque sur mobile ; relu au plus une fois par minute ;
- **Alertes** : les alertes actives de TrueNAS, les plus graves d'abord (les alertes ignorées sont écartées). Un administrateur ignore une alerte avec son bouton **Ignorer l'alerte** (la croix), comme dans TrueNAS ; **Annuler**, dans le message qui suit, la rétablit. Les alertes que TrueNAS ne permet pas d'ignorer n'ont pas de bouton. Il faut une clé d'API autorisée à modifier les alertes (par exemple celle d'un compte administrateur complet) ; sinon Hubarr le signale et rien ne change.

La page suit les droits du compte sur TrueNAS (**Paramètres → Utilisateurs**).

## Monitoring et notifications

TrueNAS fait partie du [monitoring](./monitoring.md) : statut, latence, version installée, disponibilité, et **mise à jour disponible** quand TrueNAS en propose une.

Si les [notifications](./notifications.md) sont configurées, une **Alerte TrueNAS** part :

- quand un pool n'est plus sain (dégradé, en panne…) ;
- pour chaque alerte critique de TrueNAS (critique, alerte, urgence) ;
- quand le processeur ou la mémoire reste au-dessus de son seuil pendant la durée choisie.

Une alerte critique et l'état d'un pool ne sont notifiés **qu'une fois**, à leur apparition : pas de rappel tant qu'ils durent, même après un redémarrage de Hubarr. Un pool redevenu sain, ou une alerte résolue ou ignorée (dans Hubarr ou dans TrueNAS), est oublié : il est notifié de nouveau s'il revient, de même qu'un pool qui change d'état (dégradé, puis en panne).

Le bouton de réglage de la page (administrateurs) fixe les seuils du processeur et de la mémoire (90 % par défaut), la durée (10 minutes par défaut) et les interfaces réseau affichées (les interfaces masquées sortent aussi du cumul réseau de l'historique).

## Dépannage

- **« TrueNAS ne répond pas »** : vérifiez l'adresse et que l'interface web est joignable depuis le conteneur Hubarr. En `https`, un certificat auto-signé demande **Accepter un certificat auto-signé**.
- **« La clé d'API TrueNAS n'a pas le droit d'ignorer les alertes »** : la clé peut lire TrueNAS mais pas modifier les alertes ; utilisez la clé d'un compte qui a le droit d'écriture sur les alertes.
- **« Clé d'API refusée »** : la clé a été révoquée (utilisée en `http` ?) ou mal recopiée ; avec TrueNAS 25.04 et plus, renseignez l'utilisateur de la clé.
