# Connecter Emby

Hubarr lit les sessions de votre serveur [Emby](https://emby.media) : lectures en cours, Direct Play ou transcodage, bande passante répartie entre réseau local et Internet. Elles s'affichent dans le widget d'activité du tableau de bord et sur la page **Emby** (`/emby`), troisième source du sélecteur **Activité** à côté de Tautulli et Tracearr.

## Page Emby

- **En cours de lecture** : une ligne de résumé, puis une carte par lecture (affiche, titre, utilisateur et lecteur, mode de lecture, codecs et qualité, progression en minutes, **42 / 112 min**), poussées par le flux temps réel ; un clic ouvre son détail.
- **Derniers ajouts** : les 16 derniers films et épisodes ajoutés à Emby, avec leur ancienneté ; un clic ouvre l'aperçu rapide quand Emby connaît la fiche TMDB. La liste est relue au plus une fois par minute.

## Configurer le service

1. Dans Emby, créez une **clé d'API** (_Tableau de bord → Avancé → Clés d'API_).
2. Dans Hubarr, ouvrez **Paramètres → Services → Emby**, renseignez l'**URL** (par exemple `http://emby:8096`) et la clé. Le préfixe `/emby` est ajouté s'il manque.
3. **Tester** vérifie la connexion ; enregistrez.

Les affiches passent par Hubarr : votre navigateur ne contacte jamais Emby directement.
