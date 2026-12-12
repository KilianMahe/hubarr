# Suivre les sorties Audible

La page **Audible** suit des séries et des livres audio sur le catalogue public d'Audible : Hubarr vous prévient quand un nouveau tome d'une série est annoncé, quand un livre sort et quand sa date de sortie change. Hubarr lit le catalogue public : ni compte Audible ni clé ne sont nécessaires.

Chaque compte a ses propres suivis. La page est dans le menu latéral, section **Bibliothèques** (dans **Plus** sur mobile), une fois Audible activé.

## Configuration

Dans **Paramètres → Services externes → Audible** :

| Réglage                 | Valeur                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Interrupteur            | Active le service. Audible est désactivé tant qu'un administrateur ne l'a pas activé.                                                                                                                                                                        |
| Marché par défaut       | Le marché Audible proposé à la recherche : `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` ou `audible.co.jp`. Chaque suivi garde le marché sur lequel il a été ajouté. |
| Vérification des suivis | Fréquence de vérification des suivis : toutes les 1, 3, 6 (par défaut), 12 ou 24 heures.                                                                                                                                                                     |

**Tester** demande un produit au catalogue d'`audible.com`. Hubarr doit joindre `api.audible.<marché>` et les couvertures sur `m.media-amazon.com` ; les couvertures passent toujours par Hubarr, le navigateur ne contacte jamais Amazon.

Pour ouvrir la page à un compte qui n'est pas administrateur, cochez **Audible** dans ses accès (**Paramètres → Utilisateurs** ; **Lecture** suffit pour suivre et ne plus suivre).

## Suivre une série ou un livre

**Suivre** ouvre une recherche sur le marché par défaut (modifiable dans la fenêtre). Saisissez un titre, un auteur, une série, un ASIN, ou collez le lien d'une page Audible (`https://www.audible.fr/pd/…`) : l'ASIN du lien est utilisé directement.

Chaque résultat se suit tel quel : une **série**, ou un **livre** seul. Un livre qui fait partie d'une série propose aussi **Suivre la série**. Les résultats déjà suivis l'indiquent. Un compte peut suivre jusqu'à 200 éléments.

À l'ajout d'un suivi, Hubarr enregistre les tomes déjà connus **sans rien notifier** : seuls les changements suivants sont envoyés.

## La page

La page a trois onglets, gardés dans l'adresse : **Suivis**, **À venir** et **Sorties**.

Les suivis s'affichent en grille de couvertures, comme la bibliothèque des Séries. Sur chaque couverture, la puce indique les tomes disponibles sur les tomes connus d'une série (avec une barre de progression), ou l'état d'un livre suivi seul ; sous la couverture, le titre et le prochain tome annoncé avec sa date (sinon l'auteur). Si la dernière vérification a échoué, la puce indique **Erreur** (le motif est dans le détail) ; le suivi est vérifié de nouveau au passage suivant.

Un clic sur une couverture ouvre le détail : auteur, marché, prochain tome annoncé, heure de la dernière vérification, et les tomes, triés par numéro, chacun avec son état : **Disponible**, **Annoncé** (date à venir) ou **Date inconnue**. **Ouvrir sur Audible** ouvre la page du livre sur son marché. **Vérifier** vérifie ce suivi tout de suite ; **Ne plus suivre** le supprime. **Tout vérifier**, dans l'en-tête, vérifie tous vos suivis.

L'onglet **À venir** liste les 15 prochains tomes annoncés de vos suivis, du plus proche au plus lointain ; ceux dont Audible ne donne pas encore la date viennent à la fin, avec **Date inconnue**. L'onglet **Sorties** liste les 15 derniers tomes sortis de vos suivis, du plus récent au plus ancien. Les deux donnent la série, l'auteur et la date de sortie ; un clic ouvre le suivi, la flèche ouvre le livre sur Audible.

### Chaptarr

Quand [Chaptarr](./chaptarr.md) est configuré et lisible par votre compte, chaque tome affiche :

- **Dans Chaptarr** si Chaptarr l'a (même ASIN, sinon même titre et même auteur), avec un lien vers sa fiche ;
- sinon **Ajouter à Chaptarr**, qui ouvre la fenêtre d'ajout habituelle de Chaptarr, déjà remplie avec le titre et l'auteur, en livre audio.

Rien n'est ajouté à Chaptarr automatiquement.

### Suivre depuis Chaptarr

Sur la fiche d'un livre de [Chaptarr](./chaptarr.md), **Suivre sur Audible** (dans **Plus** sur mobile) retrouve le livre sur le marché par défaut (modifiable dans la fenêtre) : par l'ASIN que connaît Chaptarr, sinon par titre et auteur. Si plusieurs éditions correspondent, choisissez la bonne. Suivez le livre lui-même, ou sa série. Une fois le livre suivi, seul ou par sa série, le bouton devient **Ne plus suivre sur Audible**, avec une confirmation.

Sur la fiche d'un auteur, **Suivre sur Audible** liste ses séries trouvées sur le marché, avec le nombre de tomes trouvés : cochez celles à suivre, puis **Suivre**. Les séries déjà suivies sont cochées et grisées.

Le bouton n'apparaît que si Audible est activé et que votre compte peut lire Audible et Chaptarr. Nouvelles routes : `GET /api/audible/chaptarr/livres/:id` et `GET /api/audible/chaptarr/auteurs/:id` (`market` facultatif).

### Calendrier

Les tomes à date de sortie connue apparaissent aussi dans le [Calendrier](./calendrier.md) et son flux iCal, pour vos propres suivis seulement : **Annoncé** avant leur date, **Disponible** ensuite. Un clic dans le calendrier ouvre le suivi ici.

## Vérifications et notifications

À chaque passage (et avec **Vérifier**), Hubarr lit une seule fois chaque élément suivi, même s'il est suivi par plusieurs comptes, avec une pause d'une seconde entre deux éléments. Il compare les tomes à ceux qu'il connaît :

| Changement                                                             | Notification                                                |
| ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| Un nouveau tome apparaît dans une série, ou un livre suivi est annoncé | **Annoncé** (avec sa date prévue, ou « date inconnue »)     |
| La date de sortie d'un tome est atteinte                               | **Disponible**, une seule fois                              |
| La date connue d'un tome à venir change                                | **Date de sortie modifiée** (ancienne date → nouvelle date) |

Les dates au-delà de 2100, utilisées par Audible pour les livres sans date, comptent comme inconnues. Une fiche sans date en double d'un tome qui a déjà une fiche datée est ignorée.

L'événement de notification est **Sortie Audible** :

- il part vers les **notifications du navigateur** du compte qui suit l'élément, sur chaque appareil où **Sortie Audible** est coché (**Profil → Notifications**). Un nouvel appareil l'a coché ; un appareil abonné avant doit le cocher. Si aucun de vos appareils ne reçoit les notifications, la page vous le rappelle ;
- les suivis des **administrateurs** partent aussi vers les [canaux](./notifications.md) (ntfy, Discord, Pushover, webhook) qui ont coché **Sortie Audible** dans **Paramètres → Notifications**.

Chaque notification porte la couverture, ouvre la page Audible de Hubarr et ajoute un bouton **Ouvrir sur Audible** (action ntfy, lien dans Discord, URL Pushover, champ `link` du webhook).

Les accès sont vérifiés de nouveau à chaque envoi : un compte qui perd son accès à Audible ne reçoit plus rien.
