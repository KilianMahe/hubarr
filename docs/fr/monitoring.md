# Monitoring

La page **Monitoring** suit la disponibilité de chaque service configuré (sauf TMDB, une API externe, et Gluetun) et de chaque instance Radarr/Sonarr active, garde leur historique et signale les mises à jour publiées. Elle est réservée aux administrateurs : ouvrez-la depuis la carte **Services** en bas du menu latéral (**Monitoring**), ou à l'adresse `/monitoring`.

## Fonctionnement

Hubarr interroge chaque service en arrière-plan, toutes les 60 secondes par défaut, qu'une page soit ouverte ou non. Une sonde est la même requête que celle de la carte **Services** et du bouton **Tester** des paramètres (`system/status` des \*arr, `app/version` de qBittorrent…) : elle retient si le service a répondu et en combien de temps.

- **Statut** : **En ligne** (réponse en 750 ms au plus), **Lent** (jusqu'à 2 secondes), **Très lent** (au-delà), **Injoignable**, ou **Injoignable (en pause)** quand Hubarr patiente un peu avant de réinterroger un service qui ne répond plus.
- **Disponibilité** : part des sondes réussies sur les dernières 24 heures, 7 jours et 30 jours.
- **Historique** : les sondes sont gardées en détail 48 heures, puis cumulées par heure et gardées 90 jours. L'historique survit aux redémarrages.

## La page

En haut, quatre indicateurs : services en ligne, disponibilité moyenne sur 24 heures, latence moyenne et nombre de mises à jour disponibles. **Actualiser** lance tout de suite une sonde de chaque service (mises à jour comprises).

Dessous, une carte par service ou instance :

| Élément       | Contenu                                                                                                                                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Statut        | Point de couleur et libellé ; pendant un incident, depuis combien de temps.                                                                                                                                                                                                                             |
| Latence       | Temps de réponse de la dernière sonde.                                                                                                                                                                                                                                                                  |
| Version       | Version installée, lue auprès du service.                                                                                                                                                                                                                                                               |
| Mise à jour   | **Version x.y.z disponible**, avec un lien vers les notes de version quand l'information vient de GitHub.                                                                                                                                                                                               |
| Disponibilité | 24 heures, 7 jours et 30 jours.                                                                                                                                                                                                                                                                         |
| Frise         | Un bloc par tranche de la période choisie (30 minutes sur 24 heures, 3 heures sur 7 jours, un jour sur 30 jours) : vert quand toutes les sondes ont réussi, orange pour une coupure partielle, rouge quand le service n'a jamais répondu, gris sans sonde. Survolez ou touchez un bloc pour son détail. |
| **Latence**   | Ouvre la courbe d'aire de la latence moyenne de la période (interrompue là où aucune sonde n'a réussi).                                                                                                                                                                                                 |

Le sélecteur **24 h / 7 jours / 30 jours** change la période de toutes les frises.

## Versions et mises à jour

La version installée est relue chaque heure, et au retour d'un service.

- **Radarr, Sonarr, Prowlarr, [Plex](./plex.md) et [TrueNAS](./truenas.md)** signalent eux-mêmes leurs mises à jour : Hubarr affiche la dernière version qu'ils proposent.
- Pour les autres services (Bazarr, qBittorrent, Transmission, Deluge, SABnzbd, NZBGet, Tautulli, Emby, Seerr, Tracearr), Hubarr compare la version installée à la **dernière version publiée sur GitHub** par le projet (préversions exclues), vérifiée toutes les 6 heures.

Gluetun n'a pas de version à comparer.

GitHub est interrogé sans compte, et seulement pour les services que vous utilisez. Décochez **Vérifier les mises à jour sur GitHub** dans les réglages et Hubarr ne contacte jamais GitHub.

## Réglages

Le bouton de réglage de la page mène à **Paramètres → Automatisations → Monitoring** (`/admin/settings/automation/monitoring`), communs à tous les administrateurs :

| Réglage                                  | Défaut | Usage                                                                                     |
| ---------------------------------------- | ------ | ----------------------------------------------------------------------------------------- |
| **Intervalle des sondes**                | 60 s   | Délai entre deux sondes de chaque service (30 à 3 600 secondes).                          |
| **Délai avant alerte**                   | 5 min  | Indisponibilité continue avant la notification **Service injoignable** (1 à 240 minutes). |
| **Vérifier les mises à jour sur GitHub** | coché  | Voir ci-dessus.                                                                           |

## Notifications

Si les [notifications](./notifications.md) sont configurées, le monitoring envoie :

- **Service injoignable**, une fois par incident, après le délai avant alerte : une courte coupure reste silencieuse ;
- **Service rétabli** quand un service signalé injoignable répond de nouveau ;
- **Mise à jour disponible**, une fois par nouvelle version.

Un incident en cours au redémarrage de Hubarr est repris là où il en était : il n'est ni signalé deux fois, ni oublié.
