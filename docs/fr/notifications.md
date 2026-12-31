# Notifications

Hubarr peut envoyer ses événements à un ou plusieurs **canaux** :

- [ntfy](https://ntfy.sh) : l'application ntfy (Android, iOS, web, ordinateur) les affiche sur votre téléphone ou votre ordinateur, par le service public `ntfy.sh` ou votre propre serveur ;
- **Discord** : un message dans un salon de votre serveur, par un webhook ;
- [Pushover](https://pushover.net) : l'application Pushover (Android, iOS, ordinateur) ;
- **Webhook** : une requête JSON signée envoyée à votre propre adresse (domotique, scripts…).

Le réglage est global et réservé aux administrateurs : **Paramètres → Notifications**. Chaque canal a ses événements et leurs priorités, et ne dépend pas des autres : une panne de Discord ne retarde ni n'empêche les notifications ntfy. Chaque compte peut aussi recevoir [des notifications dans son navigateur](#notifications-du-navigateur-web-push), depuis son profil.

## Canaux

**Ajouter un canal** propose les quatre types. Chaque canal a un **Nom** (affiché dans la liste et l'historique) et un interrupteur **Actif**, qui coupe l'envoi sans perdre les réglages. La liste montre le type de chaque canal, le nombre d'événements cochés et son état : **Actif**, **Désactivé**, ou **Incomplet** s'il manque un champ requis.

Comme pour les services, les secrets ne reviennent jamais au navigateur : une fois enregistré, le champ reste vide avec **Enregistré, laissez vide pour le conserver**. Ils ne font pas partie de l'export de la configuration.

### ntfy

| Champ                  | Usage                                                                                                                                                                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Adresse du serveur** | `https://ntfy.sh` par défaut, ou l'adresse de votre serveur ntfy.                                                                                                                                                                               |
| **Topic**              | Le topic auquel votre application ntfy est abonnée : lettres, chiffres, `-` et `_`, 64 caractères au plus. Sur `ntfy.sh`, quiconque connaît le topic peut le lire : choisissez un nom difficile à deviner, ou protégez-le par un jeton d'accès. |
| **Authentification**   | **Aucune**, **Jeton d'accès** (un jeton ntfy, `tk_…`) ou **Utilisateur et mot de passe**. **Effacer l'identifiant enregistré** supprime un jeton ou un mot de passe enregistré.                                                                 |

### Discord

Dans Discord, ouvrez les paramètres du salon, puis **Intégrations → Webhooks → Nouveau webhook**, et **Copier l'URL du webhook**. Collez-la dans **Adresse du webhook** : elle contient le jeton du webhook, Hubarr ne l'affiche donc plus une fois enregistrée.

Chaque notification est un embed avec le titre, le message, un lien vers la page de Hubarr concernée et une couleur qui suit la gravité de l'événement (rouge pour un service injoignable ou une alerte TrueNAS, orange pour un téléchargement bloqué ou une alerte de lecture, vert pour un service rétabli ou un téléchargement terminé, bleu sinon). Discord n'a pas de priorité. Les mentions comme `@everyone` dans un nom ne sont jamais déclenchées.

### Pushover

Créez une application sur [pushover.net](https://pushover.net/apps/build) et renseignez son **Jeton de l'application** (API Token) et votre **Clé de l'utilisateur ou du groupe** (30 lettres et chiffres chacun). **Appareils** est facultatif : noms d'appareils séparés par des virgules, ou vide pour tous. Les priorités suivent l'échelle de ntfy : **Minimale** est silencieuse (Pushover -2), **Basse** discrète (-1), **Normale** normale (0), **Haute** et **Urgente** hautes (1). Hubarr n'utilise jamais la priorité d'urgence de Pushover, qui exige un accusé de réception.

### Webhook

Pour chaque notification, Hubarr envoie une requête `POST` avec un corps JSON à l'**Adresse de réception**. Hubarr génère le **secret de signature** à l'enregistrement du canal et l'affiche **une seule fois** : copiez-le alors et gardez-le avec le destinataire. **Régénérer le secret** en donne un nouveau ; l'ancien cesse aussitôt de valoir.

```json
{
  "version": 1,
  "id": "9b2f6c1e-5d1a-4c55-a0e4-0c8f3a7d2b61",
  "event": "service_down",
  "severity": "error",
  "priority": 4,
  "title": "Radarr injoignable",
  "message": "Radarr ne répond plus depuis 5 minutes.",
  "url": "https://exemple.fr/hubarr/",
  "image": null,
  "timestamp": "2026-12-01T12:00:00.000Z"
}
```

| Champ       | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`   | Version du corps, `1`. Elle ne change que si un champ disparaît ou change de sens.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `id`        | Identifiant unique de l'envoi, pour ignorer un doublon.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `event`     | `service_down`, `service_up`, `update_available`, `hubarr_update`, `download_stalled`, `auto_action`, `truenas_alert`, `host_alert`, `gpu_alert`, `seerr_request`, `bookorbit_request`, `bookorbit_request_available`, `download_completed`, `media_imported`, `playback_alert`, `storage_full`, `weekly_digest`, `oidc_pending`, `audible_release`, `audiobook_imported`, `audiobook_import_failed`, `audiobook_download_started`, `audiobook_not_found`, `github_release`, ou `test` (bouton **Envoyer un test**). |
| `severity`  | `error`, `warning`, `success` ou `info`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `priority`  | De `1` (minimale) à `5` (urgente), comme choisie pour l'événement.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `url`       | La page de Hubarr concernée, ou `null` sans adresse publique.                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `image`     | Image publique du film, de la série, de l’album ou du livre importé (affiche TMDB, pochette) pour **Import d’un média**, ou la couverture du livre pour **Sortie Audible**, `null` sinon.                                                                                                                                                                                                                                                                                                                            |
| `timestamp` | Moment de l'événement (ISO 8601).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `link`      | Seulement pour **Sortie Audible** : `{ "label": "Ouvrir sur Audible", "url": "https://www.audible.fr/pd/…" }`.                                                                                                                                                                                                                                                                                                                                                                                                       |

En-têtes :

- `X-Hubarr-Event` : l'événement, comme dans le corps ;
- `X-Hubarr-Timestamp` : moment de l'envoi, en secondes Unix ;
- `X-Hubarr-Signature` : `sha256=` suivi de l'HMAC-SHA256 hexadécimal, avec le secret pour clé, de `<horodatage>.<corps brut>`.

#### Vérifier une signature

Le destinataire recalcule la signature sur le **corps brut** (tel que reçu, avant toute lecture du JSON), la compare en temps constant et refuse un horodatage ancien, que porterait une requête rejouée. En Node.js :

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_SECONDS = 5 * 60;

export function verifyHubarr(secret, rawBody, headers) {
  const timestamp = headers['x-hubarr-timestamp'];
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const expected = `sha256=${createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  const received = String(headers['x-hubarr-signature'] ?? '');
  return (
    received.length === expected.length &&
    timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  );
}
```

En Python :

```python
import hashlib, hmac, time

def verify_hubarr(secret: str, raw_body: bytes, headers) -> bool:
    timestamp = headers.get("X-Hubarr-Timestamp", "")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300:
        return False
    digest = hmac.new(secret.encode(), timestamp.encode() + b"." + raw_body, hashlib.sha256)
    expected = "sha256=" + digest.hexdigest()
    return hmac.compare_digest(expected, headers.get("X-Hubarr-Signature", ""))
```

## Envoi et nouveaux essais

Hubarr envoie un événement à tous les canaux actifs qui l'ont coché, en même temps. Un échec passager (réseau, délai dépassé, limite de débit, erreur serveur `5xx`) est retenté deux fois, après 2 secondes puis 10 secondes ; un refus (mauvais jeton, webhook supprimé…) ne l'est pas. **Envoyer un test** n'est jamais retenté, pour que son résultat s'affiche aussitôt.

**Envoyer un test** (dans la liste ou dans la fenêtre du canal) envoie un message de test avec les réglages enregistrés (les modifications en cours sont d'abord enregistrées, et un nouveau canal est créé : **Enregistrer** ferme alors la fenêtre), même canal ou événements désactivés ; le résultat s'affiche aussitôt et dans l'historique.

## Lien des notifications

**Adresse publique de Hubarr** est facultative et commune à tous les canaux : l'adresse par laquelle vous ouvrez Hubarr de l'extérieur, préfixe de chemin compris (par exemple `https://exemple.fr/hubarr`). Un clic sur une notification (ou sur le titre d'un embed Discord, ou le lien d'un message Pushover) ouvre alors la page concernée ; un webhook la reçoit dans `url`.

Le lien mène à l'élément lui-même dès que Hubarr sait lequel c'est :

| Événement                                                         | Page ouverte                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Média importé                                                     | La page du film, de la série, de l'album ou du livre                                                                                                                                                                                                        |
| Action automatique (import automatique)                           | La page du film, de la série, de l'album ou du livre importé ; **Paramètres → Automatisations → Tâches** quand un téléchargement en contenait plusieurs                                                                                                     |
| Téléchargement terminé                                            | La page du film ou de la série quand le téléchargement vient de Radarr ou de Sonarr (catégorie du torrent ou de l'élément SABnzbd, retrouvé dans l'historique des grabs de l'instance) ; **Téléchargements** sinon                                          |
| Téléchargement bloqué, Action automatique (téléchargement bloqué) | La page du film, de la série, de l'album ou du livre suivi par l'élément de file ; **Téléchargements** sinon                                                                                                                                                |
| Alerte de lecture                                                 | **Activité → En cours**                                                                                                                                                                                                                                     |
| Nouvelle demande Seerr                                            | Les demandes Seerr (en attente en tête, avec les boutons d'approbation)                                                                                                                                                                                     |
| Nouvelle demande de livre, Livre demandé disponible (BookOrbit)   | **Demandes → BookOrbit**                                                                                                                                                                                                                                    |
| Service injoignable, Service rétabli, Mise à jour disponible      | **Monitoring**, qui montre l'état, l'historique et la mise à jour de chaque service                                                                                                                                                                         |
| Stockage presque plein                                            | **Monitoring**                                                                                                                                                                                                                                              |
| Autres événements                                                 | Leur propre page : **TrueNAS**, **Hôte**, **Audible**, **Résumé de la semaine**, **À propos** (nouvelle version de Hubarr), **Paramètres → Utilisateurs** (compte en attente), **Paramètres → Automatisations → Langues automatiques** (action automatique) |

Ouvert sans session (téléphone non connecté, session expirée), le lien passe par l'écran de connexion puis ouvre la page demandée, quelle que soit la méthode de connexion (mot de passe, Plex, Emby, Jellyfin ou authentification unique).

## Événements

Dans l'onglet **Événements** de chaque canal, chaque type d'événement est coché ou non, avec sa priorité (de **Minimale** à **Urgente** ; Discord n'en a pas). Un même événement (même service, même téléchargement…) n'est pas envoyé en boucle à un canal : il n'y est renvoyé qu'après son délai de répétition, même si Hubarr redémarre entre-temps. Un canal ajouté plus tard reçoit quand même les événements déjà envoyés ailleurs.

| Événement                             | Par défaut       | Délai de répétition                  |
| ------------------------------------- | ---------------- | ------------------------------------ |
| Service injoignable                   | coché, haute     | 6 heures                             |
| Service rétabli                       | coché, normale   | 5 minutes                            |
| Mise à jour disponible                | coché, basse     | une fois par version                 |
| Nouvelle version de Hubarr            | coché, normale   | une fois par version                 |
| Téléchargement bloqué                 | coché, normale   | 12 heures                            |
| Action automatique                    | coché, normale   | 5 minutes                            |
| Alerte TrueNAS                        | coché, haute     | 6 heures                             |
| Alerte de l'hôte                      | coché, haute     | 6 heures                             |
| Alerte de la carte graphique          | coché, haute     | 6 heures                             |
| Nouvelle demande Seerr                | décoché, normale | une fois par demande                 |
| Nouvelle demande de livre (BookOrbit) | décoché, normale | une fois par demande                 |
| Livre demandé disponible (BookOrbit)  | décoché, basse   | une fois par demande                 |
| Téléchargement terminé                | décoché, basse   | une fois par téléchargement          |
| Import d’un média                     | décoché, basse   | une fois par import                  |
| Alerte de lecture                     | coché, normale   | 1 heure                              |
| Stockage bientôt plein                | coché, haute     | 1 semaine par volume                 |
| Résumé de la semaine                  | décoché, basse   | une fois par semaine                 |
| Compte en attente de validation       | coché, normale   | une fois par compte                  |
| Sortie Audible                        | coché, normale   | une fois par tome et changement      |
| Livre audio importé                   | coché, basse     | une fois par téléchargement          |
| Échec de l’import d’un livre audio    | coché, normale   | une fois par téléchargement et motif |
| Téléchargement de livre audio lancé   | coché, basse     | une fois par tome et version         |
| Aucune version de livre audio         | coché, normale   | une fois par tome                    |
| Nouvelle release GitHub               | coché, normale   | une fois par release                 |

Les événements sont produits par les fonctions qui les surveillent, au fur et à mesure de leur arrivée : le [monitoring des services](./monitoring.md) envoie **Service injoignable** (après le délai avant alerte réglé dans **Paramètres → Automatisations → Monitoring**, 5 minutes par défaut), **Service rétabli** et **Mise à jour disponible**, et **Nouvelle version de Hubarr** quand une nouvelle version de Hubarr est publiée ([Avis de nouvelle version](./premier-demarrage.md#avis-de-nouvelle-version)) ; les [téléchargements bloqués](./telechargements-bloques.md) envoient **Téléchargement bloqué** et, pour les remplacements automatiques, **Action automatique** ; l'import automatique des téléchargements Radarr et Sonarr envoie **Action automatique** ; les clients de téléchargement (qBittorrent, Transmission, Deluge, SABnzbd, NZBGet) envoient **Téléchargement terminé** quand un téléchargement atteint 100 %, vérifié toutes les 2 minutes ; [Seerr](./seerr.md) envoie **Nouvelle demande Seerr** pour chaque nouvelle demande, vérifié toutes les 2 minutes ; [BookOrbit](./bookorbit.md#demandes-de-livres) envoie **Nouvelle demande de livre (BookOrbit)** pour chaque nouvelle demande en attente et **Livre demandé disponible (BookOrbit)** quand une demande arrive dans la bibliothèque, vérifié toutes les 2 minutes ; [TrueNAS](./truenas.md) envoie **Alerte TrueNAS** (pool qui n'est plus sain, alerte critique, processeur ou mémoire au-dessus du seuil) ; la page [Hôte](./hote.md) envoie **Alerte de l'hôte** (processeur, mémoire ou température au-dessus du seuil, volume presque plein) ; la page [Carte graphique](./gpu-dashboard.md) envoie **Alerte de la carte graphique** (température au-dessus du seuil) ; les [alertes de lecture](./alertes-de-lecture.md) envoient **Alerte de lecture** (trop de transcodages, bande passante dépassée, fichier 4K transcodé) ; la [prévision du stockage](./monitoring.md#prevision-du-stockage) envoie **Stockage bientôt plein** quand un disque ou un pool sera plein avant l'alerte de stockage (30 jours par défaut) ; le [résumé de la semaine](./resume-de-la-semaine.md) envoie **Résumé de la semaine** une fois par semaine, au jour et à l'heure réglés dans la carte **Résumé de la semaine** de **Paramètres → Notifications** (lundi, 9 h par défaut) ; l'[authentification unique](./utilisateurs.md#valider-les-comptes) envoie **Compte en attente de validation** quand une personne inconnue se connecte par le fournisseur OpenID Connect. La page [Audible](./audible.md) envoie **Sortie Audible** pour les séries et livres suivis par chaque compte (seuls les suivis des administrateurs partent vers les canaux). L'[import automatique des livres audio](./audible.md#import-automatique) envoie **Livre audio importé** ou **Échec de l’import d’un livre audio** à la fin de chaque import dans BookOrbit, automatique ou lancé par le bouton, et quand un téléchargement de la chaîne Livres audio échoue. La [recherche automatique des livres audio](./audible.md#recherche-automatique) envoie **Téléchargement de livre audio lancé** pour chaque version envoyée au client de téléchargement, et **Aucune version de livre audio** au premier essai sans résultat d'un tome. Les [Releases GitHub](./parametres.md#releases-github) envoient **Nouvelle release GitHub** quand un dépôt suivi publie une nouvelle release, vérifiée une fois par jour ; un clic ouvre la release sur GitHub.

Pour ces événements, Hubarr retient ce qu'il a déjà vu : la première vérification d'un client, de Seerr ou de BookOrbit ne fait que relever l'état, rien du passé n'est envoyé, et après un redémarrage les demandes et les téléchargements terminés pendant l'arrêt sont envoyés une fois, sans rafale d'anciens. Un torrent ajouté sur des données déjà présentes (cross-seed, par exemple) n'est pas un téléchargement terminé. Tant qu'un client, Seerr ou BookOrbit est injoignable, rien n'est envoyé et rien n'est oublié.

## Imports

**Import d’un média** signale qu’un film, un épisode, un album ou un livre a été importé par Radarr, Sonarr, Lidarr ou Chaptarr, vérifié toutes les 2 minutes. Il se règle à deux niveaux, qui s’additionnent (un import n’est envoyé qu’une fois par canal et par appareil) :

- **Par instance** : une fois l’événement coché sur un canal (**Paramètres → Notifications**, onglet **Événements**) ou sur un appareil (**Profil → Notifications**), la liste **Instances des imports** apparaît dessous : chaque import des instances cochées est envoyé. Un nouveau canal ou un nouvel appareil part avec toutes les instances cochées.
- **Par élément** : le bouton cloche **Me notifier des sorties** de la page d’un film, d’une série, d’un artiste, d’un album ou d’un livre suit cet élément seul, pour votre compte : le film une fois disponible, chaque nouvel épisode de la série, chaque nouvel album de l’artiste, l’album ou le livre une fois importé. Sur téléphone, le bouton est dans le menu **Plus** de la barre d’actions. L’envoi se fait sur tous vos appareils abonnés, même si l’événement ou l’instance n’y est pas coché : activez d’abord les notifications d’un appareil (**Profil → Notifications**). **Ne plus me notifier**, sur le même bouton ou dans la carte **Éléments suivis** du profil, l’arrête. Les éléments suivis par un administrateur partent aussi sur les canaux qui ont coché **Import d’un média**. Si rien ne les recevrait (aucun appareil abonné et, pour un administrateur, aucun canal actif avec **Import d’un média**), le suivi d’un élément vous rappelle où activer les notifications.

Les épisodes d’un même téléchargement (une saison complète) donnent une seule notification (« Nouveaux épisodes : Severance », « 3 épisodes, saison 2 »), et les pistes d’un album aussi : une notification par album. Les mises à niveau de qualité sont notifiées, signalées comme telles. Le message donne la qualité et l’instance, et un clic ouvre la page de l’élément. ntfy, Discord et les webhooks montrent aussi l’affiche ou la pochette : une image publique (TMDB…), jamais l’adresse de vos propres services.

Comme pour les téléchargements, la première vérification d’une instance ne fait que relever l’état ; après un redémarrage, les imports faits pendant l’arrêt sont envoyés une fois (ceux des dernières 24 heures). Un compte ne reçoit que les imports des instances qu’il peut lire. Un élément suivi dont l’instance a été supprimée, ou qui a été retiré de son instance, est oublié automatiquement (vérifié une fois par jour).

## Notifications du navigateur (web push)

En plus des canaux, **chaque compte** peut recevoir des notifications directement dans son navigateur, sur ordinateur ou téléphone, même quand Hubarr est fermé : **Profil → Notifications → Activer sur cet appareil**. Le navigateur demande l'autorisation, puis l'appareil apparaît avec sa propre liste d'événements à cocher. **Envoyer un test** vérifie que tout fonctionne ; **Désactiver** le désabonne. Les autres appareils abonnés du compte sont listés en dessous, chacun avec un bouton pour le désabonner (téléphone perdu, ancien navigateur). **Se déconnecter** désabonne aussi l'appareil, pour que la personne suivante sur un ordinateur partagé ne reçoive pas vos notifications ; réactivez-les après vous être reconnecté.

Un compte ne reçoit que les événements que ses droits permettent, vérifiés à chaque envoi (un droit retiré coupe aussitôt les notifications correspondantes) :

| Événement                                     | Qui peut le recevoir                                                   |
| --------------------------------------------- | ---------------------------------------------------------------------- |
| Service injoignable, rétabli, mise à jour     | administrateurs                                                        |
| Action automatique, alerte de lecture         | administrateurs                                                        |
| Stockage bientôt plein, résumé de la semaine  | administrateurs                                                        |
| Alerte de l'hôte                              | administrateurs                                                        |
| Alerte de la carte graphique                  | administrateurs                                                        |
| Téléchargement bloqué, téléchargement terminé | accès à au moins un client de téléchargement                           |
| Import d’un média                             | accès en **lecture** à l’instance (Radarr, Sonarr, Lidarr ou Chaptarr) |
| Alerte TrueNAS                                | accès à TrueNAS                                                        |
| Nouvelle demande Seerr                        | accès **Écriture** à Seerr (ceux qui valident les demandes)            |
| Nouvelle demande de livre (BookOrbit)         | accès **Écriture** à BookOrbit (ceux qui valident les demandes)        |
| Livre demandé disponible (BookOrbit)          | accès à BookOrbit                                                      |
| Sortie Audible                                | accès à Audible (suivis du compte lui-même)                            |
| Livre audio importé, échec de l’import        | accès à Audible                                                        |
| Téléchargement lancé, aucune version trouvée  | accès à Audible                                                        |

Conditions :

- Hubarr doit être ouvert en **HTTPS** (ou sur `localhost`) : les navigateurs refusent les notifications sur une adresse `http`. Derrière un [reverse proxy](./reverse-proxy.md), passez par son adresse HTTPS.
- Sur **iPhone et iPad** (iOS 16.4 ou plus récent), [ajoutez d'abord Hubarr à l'écran d'accueil](./application-mobile.md), puis activez les notifications depuis l'application installée.
- Hubarr doit joindre en HTTPS le service de push du navigateur (Google pour Chrome, Edge et Android, Mozilla pour Firefox, Apple pour Safari). Le message est chiffré de bout en bout pour le navigateur : le service de push ne peut pas le lire. Seuls les services de push de l'Internet public sont acceptés : un abonnement qui pointe vers une adresse du réseau local est refusé.

Un même événement n'est pas répété avant son délai, comme pour les canaux. Un clic sur une notification ouvre la page de Hubarr concernée (sans adresse publique). L'historique de **Paramètres → Notifications** montre une ligne **Web push** par envoi, réussie si un appareil au moins l'a reçue ; un appareil dont l'abonnement a expiré ou a été révoqué par le navigateur est retiré de lui-même. Hubarr garde jusqu'à 10 appareils par compte : en abonner un onzième remplace le plus ancien.

## Historique

**Derniers envois** liste les notifications des 30 derniers jours, la plus récente en tête : date, événement, canal, titre et, pour un échec, son motif (canal injoignable, jeton refusé, limite de débit, erreur HTTP…). L'historique d'un canal supprimé reste jusqu'à son expiration. Les entrées plus anciennes sont supprimées automatiquement.
