// SPDX-License-Identifier: AGPL-3.0-or-later
// Documentation en français, sous /fr/. Liens relatifs au dossier de la
// langue (préfixés par `config.js`).

export default {
  label: 'Français',
  lang: 'fr',
  description: 'Documentation de Hubarr, interface self-hosted pour votre stack média.',
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/installation' },
      { text: 'Présentation', link: '/presentation' },
      { text: 'Architecture', link: '/architecture' },
    ],
    sidebar: [
      {
        text: 'Découvrir',
        items: [
          { text: 'Présentation fonctionnelle', link: '/presentation' },
          { text: 'Comparatif', link: '/comparatif' },
        ],
      },
      {
        text: 'Prise en main',
        items: [
          { text: 'Installation', link: '/installation' },
          { text: 'Premier démarrage', link: '/premier-demarrage' },
          { text: 'Paramètres', link: '/parametres' },
          { text: 'Notifications', link: '/notifications' },
          { text: 'Monitoring', link: '/monitoring' },
          { text: 'Hôte', link: '/hote' },
          { text: 'Téléchargements bloqués', link: '/telechargements-bloques' },
          { text: 'Alertes de lecture', link: '/alertes-de-lecture' },
          { text: 'Import automatique', link: '/import-automatique' },
          { text: 'Suggestions de nettoyage', link: '/nettoyage' },
          { text: 'Fichiers orphelins', link: '/fichiers-orphelins' },
          { text: 'Langues automatiques (Plex)', link: '/langues-automatiques' },
          { text: 'Utilisateurs et accès', link: '/utilisateurs' },
          { text: 'Reverse proxy et accès distant', link: '/reverse-proxy' },
          { text: 'Application mobile (PWA)', link: '/application-mobile' },
          { text: 'Dépannage et FAQ', link: '/depannage' },
        ],
      },
      {
        text: 'Utilisation',
        items: [
          { text: 'Tableau de bord', link: '/tableau-de-bord' },
          { text: 'Activité', link: '/activite' },
          { text: 'Calendrier', link: '/calendrier' },
          { text: 'Résumé de la semaine', link: '/resume-de-la-semaine' },
          { text: 'Découverte et watchlist', link: '/decouverte' },
        ],
      },
      {
        text: 'Services',
        items: [
          { text: 'Connecter Radarr', link: '/radarr' },
          { text: 'Connecter Sonarr', link: '/sonarr' },
          { text: 'Administration Radarr/Sonarr', link: '/administration-arr' },
          { text: 'Connecter Lidarr', link: '/lidarr' },
          { text: 'Connecter Chaptarr', link: '/chaptarr' },
          { text: 'Suivre les sorties Audible', link: '/audible' },
          { text: 'Connecter BookOrbit', link: '/bookorbit' },
          { text: 'Connecter Audiobookshelf', link: '/audiobookshelf' },
          { text: 'Connecter Prowlarr', link: '/prowlarr' },
          { text: 'Connecter Bazarr', link: '/bazarr' },
          { text: 'Connecter qBittorrent', link: '/qbittorrent' },
          { text: 'Connecter Transmission', link: '/transmission' },
          { text: 'Connecter Deluge', link: '/deluge' },
          { text: 'Connecter SABnzbd', link: '/sabnzbd' },
          { text: 'Connecter NZBGet', link: '/nzbget' },
          { text: 'Connecter Gluetun (VPN)', link: '/gluetun' },
          { text: 'Connecter Tautulli', link: '/tautulli' },
          { text: 'Connecter Tracearr', link: '/tracearr' },
          { text: 'Connecter Emby', link: '/emby' },
          { text: 'Connecter Jellyfin', link: '/jellyfin' },
          { text: 'Connecter Plex', link: '/plex' },
          { text: 'Connecter Seerr', link: '/seerr' },
          { text: 'Connecter TrueNAS', link: '/truenas' },
          { text: 'Connecter Glances', link: '/glances' },
        ],
      },
      {
        text: 'Technique',
        items: [
          { text: 'Architecture technique', link: '/architecture' },
          { text: 'Développer Hubarr', link: '/developpement' },
        ],
      },
    ],
    outline: { label: 'Sur cette page' },
    docFooter: { prev: 'Page précédente', next: 'Page suivante' },
    darkModeSwitchLabel: 'Apparence',
    sidebarMenuLabel: 'Menu',
    returnToTopLabel: 'Haut de page',
    langMenuLabel: 'Langue',
    footer: { message: 'Publié sous licence AGPL-3.0-or-later.' },
  },
};
