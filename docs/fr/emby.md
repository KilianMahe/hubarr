# Connecter Emby

Hubarr lit les sessions de votre serveur [Emby](https://emby.media) : lectures en cours, Direct Play ou transcodage, bande passante répartie entre réseau local et Internet. Elles s'affichent dans le widget d'activité du tableau de bord et sur la page **Emby** (`/emby`), troisième source du sélecteur **Activité** à côté de Tautulli et Tracearr.

## Page Emby

- **Votre suivi de lecture**, en haut de la page, une fois que l'administrateur a [relié votre compte Hubarr à un utilisateur Emby](./utilisateurs.md#utilisateur-emby) : **Reprendre** (avec une barre d'avancement) et **À suivre** en rangées, puis **Séries en pause** en grille : les séries commencées et pas finies qui ne sont dans aucune des deux rangées. Un clic ouvre l'aperçu rapide.
- **En cours de lecture** : une ligne de résumé, puis une carte par lecture (affiche, titre, utilisateur et lecteur, mode de lecture, codecs et qualité, progression en minutes, **42 / 112 min**), poussées par le flux temps réel ; un clic ouvre son détail.
- **Derniers ajouts** : les 16 derniers films et épisodes ajoutés à Emby, avec leur ancienneté ; un clic ouvre l'aperçu rapide quand Emby connaît la fiche TMDB. La liste est relue au plus une fois par minute.
- **Suivi des utilisateurs** (administrateurs seulement, second onglet, `/emby/suivi`) : une carte par utilisateur Emby actif, avec ses titres en cours, ses séries en pause et le compte Hubarr qui lui est relié ; une carte ouvre la page de l'utilisateur, construite comme la vôtre. Emby ne garde pas d'historique des lectures sans greffon : pour le temps de visionnage, voir [Tracearr](./tracearr.md) ou [Tautulli](./tautulli.md). La liste est relue au plus toutes les 5 minutes, la page d'un utilisateur toutes les minutes.

## Configurer le service

1. Dans Emby, créez une **clé d'API** (_Tableau de bord → Avancé → Clés d'API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Emby**, renseignez l'**URL** (par exemple `http://emby:8096`) et la clé. Le préfixe `/emby` est ajouté s'il manque.
3. **Tester** vérifie la connexion ; enregistrez.

Les affiches passent par Hubarr : votre navigateur ne contacte jamais Emby directement.
