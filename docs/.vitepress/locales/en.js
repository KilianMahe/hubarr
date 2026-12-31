// SPDX-License-Identifier: AGPL-3.0-or-later
// Documentation en anglais, à la racine. Liens relatifs au dossier de la
// langue (préfixés par `config.js`).

export default {
  label: 'English',
  lang: 'en',
  description: 'Documentation for Hubarr, a self-hosted interface for your media stack.',
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/installation' },
      { text: 'Overview', link: '/overview' },
      { text: 'Architecture', link: '/architecture' },
    ],
    sidebar: [
      {
        text: 'Discover',
        items: [
          { text: 'Functional overview', link: '/overview' },
          { text: 'Comparison', link: '/comparison' },
        ],
      },
      {
        text: 'Getting started',
        items: [
          { text: 'Installation', link: '/installation' },
          { text: 'First start', link: '/first-start' },
          { text: 'Settings', link: '/settings' },
          { text: 'Notifications', link: '/notifications' },
          { text: 'Monitoring', link: '/monitoring' },
          { text: 'Host', link: '/host' },
          { text: 'Stalled downloads', link: '/stalled-downloads' },
          { text: 'Playback alerts', link: '/playback-alerts' },
          { text: 'Automatic import', link: '/auto-import' },
          { text: 'Cleanup suggestions', link: '/cleanup' },
          { text: 'Orphan files', link: '/orphan-files' },
          { text: 'Automatic languages (Plex)', link: '/plex-languages' },
          { text: 'Users and access', link: '/users' },
          { text: 'Reverse proxy and remote access', link: '/reverse-proxy' },
          { text: 'Mobile app (PWA)', link: '/mobile-app' },
          { text: 'Troubleshooting and FAQ', link: '/troubleshooting' },
        ],
      },
      {
        text: 'Using Hubarr',
        items: [
          { text: 'Dashboard', link: '/dashboard' },
          { text: 'Activity', link: '/activity' },
          { text: 'Calendar', link: '/calendar' },
          { text: 'Weekly digest', link: '/weekly-digest' },
          { text: 'Discover and watchlist', link: '/discover' },
        ],
      },
      {
        text: 'Services',
        items: [
          { text: 'Connect Radarr', link: '/radarr' },
          { text: 'Connect Sonarr', link: '/sonarr' },
          { text: 'Radarr/Sonarr administration', link: '/arr-administration' },
          { text: 'Connect Lidarr', link: '/lidarr' },
          { text: 'Connect Chaptarr', link: '/chaptarr' },
          { text: 'Follow Audible releases', link: '/audible' },
          { text: 'Connect BookOrbit', link: '/bookorbit' },
          { text: 'Connect Audiobookshelf', link: '/audiobookshelf' },
          { text: 'Connect Prowlarr', link: '/prowlarr' },
          { text: 'Connect Bazarr', link: '/bazarr' },
          { text: 'Connect qBittorrent', link: '/qbittorrent' },
          { text: 'Connect Transmission', link: '/transmission' },
          { text: 'Connect Deluge', link: '/deluge' },
          { text: 'Connect SABnzbd', link: '/sabnzbd' },
          { text: 'Connect NZBGet', link: '/nzbget' },
          { text: 'Connect Gluetun (VPN)', link: '/gluetun' },
          { text: 'Connect Tautulli', link: '/tautulli' },
          { text: 'Connect Tracearr', link: '/tracearr' },
          { text: 'Connect Emby', link: '/emby' },
          { text: 'Connect Jellyfin', link: '/jellyfin' },
          { text: 'Connect Plex', link: '/plex' },
          { text: 'Connect Seerr', link: '/seerr' },
          { text: 'Connect TrueNAS', link: '/truenas' },
          { text: 'Connect Glances', link: '/glances' },
          { text: 'Connect gpu-dashboard', link: '/gpu-dashboard' },
        ],
      },
      {
        text: 'Technical',
        items: [
          { text: 'Technical architecture', link: '/architecture' },
          { text: 'Developing Hubarr', link: '/development' },
        ],
      },
    ],
    footer: { message: 'Released under the AGPL-3.0-or-later license.' },
  },
};
