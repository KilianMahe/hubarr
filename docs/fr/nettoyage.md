# Suggestions de nettoyage

Les films et séries qui occupent de la place sans être regardés, ou que tout le monde a déjà vus, s'oublient facilement. La page **Nettoyage** (`/nettoyage`, administrateurs) les liste, triés par place libérée, et permet de les supprimer, d'arrêter leur suivi ou de les exclure. **Rien n'est jamais supprimé automatiquement** : chaque action se confirme.

La page est l'onglet **Nettoyage** de la page **Maintenance**, en fin de section **Bibliothèque** du menu latéral (sur mobile : **Plus › Bibliothèque › Maintenance**), pour les administrateurs qui ont Radarr ou Sonarr. L'autre onglet est [Fichiers orphelins](./fichiers-orphelins.md).

## D'où viennent les lectures

- **Tracearr** : les lectures que Hubarr recopie de Tracearr pour les comptes reliés à un utilisateur Tracearr (voir [Tracearr](./tracearr.md)).
- **Plex** : l'état « vu » et la dernière lecture de chaque utilisateur du serveur Plex (propriétaire et utilisateurs partagés), lus avec le jeton de chacun.

L'une des deux au moins doit être configurée : sans lectures, tout passerait pour jamais regardé, et la page ne propose donc rien. Emby et Tautulli ne sont pas utilisés.

## Règles

Dans **Paramètres › Automatisations › Nettoyage** :

- **Proposer ce qui n'a pas été regardé depuis longtemps** (activée par défaut, 12 mois) : aucune lecture, par personne, depuis N mois. Un titre ajouté pendant cette période n'est pas proposé, ni une série dont un épisode a été diffusé pendant cette période (une nouvelle saison n'a pas encore eu le temps d'être vue).
- **Proposer ce que tous les comptes choisis ont vu en entier** (désactivée par défaut) : choisissez des comptes Hubarr reliés à Plex ou à Tracearr. Un film doit avoir été vu par chacun ; une série est proposée en entier quand ils ont vu toutes ses saisons présentes sur le disque (hors épisodes spéciaux), sinon saison par saison. Un compte a vu un titre dès que l'une de ses sources le dit. Si un compte choisi n'a plus aucune source, la règle ne propose rien et la page le signale.

Protections, qui écartent un titre de la liste :

- **Étiquettes protégées** : étiquettes Radarr et Sonarr, par leur nom (sans tenir compte de la casse) ;
- **Demandes Seerr épargnées** : un titre demandé dans Seerr il y a moins de N jours (30 par défaut, 0 pour désactiver). Si Seerr ne répond pas, le calcul échoue plutôt que de proposer un titre tout juste demandé ;
- **Titres exclus** : les titres exclus depuis la page ; retirez-en un de la liste pour qu'il puisse revenir. Exclure une série couvre aussi ses saisons.

## Calcul

Le calcul tourne en arrière-plan : c'est la tâche planifiée **Suggestions de nettoyage** (**Paramètres › Automatisations › Tâches**, désactivée par défaut, de toutes les heures à toutes les 24 heures), ou **Recalculer** sur la page. Le résultat est gardé jusqu'au calcul suivant. Si une source configurée (Plex, Seerr) ne répond pas, le calcul échoue et le résultat précédent reste affiché, avec un bandeau : une vue partielle ferait passer des titres vus pour jamais regardés. Une instance Radarr ou Sonarr injoignable est ignorée et nommée dans un bandeau.

## La page

- En-tête : date du calcul, **Recalculer** et un bouton vers les règles.
- Indicateurs : place récupérable, nombre de suggestions, jamais regardés, vus par tous (les deux derniers filtrent la liste). Deux filtres : **Tout / Films / Séries** (les saisons comptent avec les séries ; les indicateurs le suivent) et **Tout / Jamais regardés / Vus par tous**. La liste montre 50 titres par page.
- Une ligne par titre (ou par saison) : affiche, instance, année, dernière lecture et qui l'a regardé, la raison, **Non suivi** quand le titre n'est plus suivi, et sa taille. Toucher une ligne la sélectionne ; le menu d'une ligne ouvre la fiche du titre ou lance une action.
- Avec une sélection, la barre de sélection flottante affiche la taille sélectionnée et applique **Supprimer**, **Arrêter le suivi** ou **Exclure** à tous les titres choisis, l'un après l'autre.

## Actions

Chaque action ouvre une confirmation qui liste les titres concernés :

- **Supprimer** : retire le film ou la série de Radarr ou Sonarr, avec ses fichiers (**Supprimer aussi les fichiers**, cochée par défaut) et, si vous la cochez, ses demandes Seerr. Une **saison** perd toujours ses fichiers, et son suivi est arrêté d'abord pour qu'ils ne reviennent pas ; la série reste.
- **Arrêter le suivi** : Radarr ou Sonarr ne cherchent plus de nouvelle version (pour une saison : cette saison seulement). Les fichiers restent.
- **Exclure** : le titre n'est plus proposé (voir **Titres exclus** ci-dessus).

Chaque action est consignée au [journal d'activité](./parametres.md#journal-d-activite) (**Titre supprimé (nettoyage)**, **Suivi arrêté (nettoyage)**, **Titre exclu du nettoyage**), avec le titre, l'instance et, pour une suppression, les options et la taille.
