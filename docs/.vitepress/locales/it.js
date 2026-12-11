// SPDX-License-Identifier: AGPL-3.0-or-later
// Documentation en italien, sous /it/. Liens relatifs au dossier de la
// langue (préfixés par `config.js`).

export default {
  label: 'Italiano',
  lang: 'it',
  description: 'Documentazione di Hubarr, l’interfaccia self-hosted per il tuo stack multimediale.',
  themeConfig: {
    nav: [
      { text: 'Guida', link: '/installazione' },
      { text: 'Panoramica', link: '/panoramica' },
      { text: 'Architettura', link: '/architettura' },
    ],
    sidebar: [
      {
        text: 'Scoprire',
        items: [
          { text: 'Panoramica delle funzioni', link: '/panoramica' },
          { text: 'Confronto', link: '/confronto' },
        ],
      },
      {
        text: 'Primi passi',
        items: [
          { text: 'Installazione', link: '/installazione' },
          { text: 'Primo avvio', link: '/primo-avvio' },
          { text: 'Impostazioni', link: '/impostazioni' },
          { text: 'Notifiche', link: '/notifiche' },
          { text: 'Monitoraggio', link: '/monitoraggio' },
          { text: 'Host', link: '/host' },
          { text: 'Download bloccati', link: '/download-bloccati' },
          { text: 'Avvisi di riproduzione', link: '/avvisi-di-riproduzione' },
          { text: 'Importazione automatica', link: '/importazione-automatica' },
          { text: 'Suggerimenti di pulizia', link: '/pulizia' },
          { text: 'File orfani', link: '/file-orfani' },
          { text: 'Lingue automatiche (Plex)', link: '/lingue-automatiche' },
          { text: 'Utenti e accessi', link: '/utenti' },
          { text: 'Reverse proxy e accesso remoto', link: '/reverse-proxy' },
          { text: 'App mobile (PWA)', link: '/app-mobile' },
          { text: 'Risoluzione dei problemi e FAQ', link: '/risoluzione-dei-problemi' },
        ],
      },
      {
        text: 'Utilizzo',
        items: [
          { text: 'Dashboard', link: '/dashboard' },
          { text: 'Attività', link: '/attivita' },
          { text: 'Calendario', link: '/calendario' },
          { text: 'Riepilogo settimanale', link: '/riepilogo-settimanale' },
          { text: 'Scopri e watchlist', link: '/scopri' },
        ],
      },
      {
        text: 'Servizi',
        items: [
          { text: 'Collegare Radarr', link: '/radarr' },
          { text: 'Collegare Sonarr', link: '/sonarr' },
          { text: 'Amministrazione Radarr/Sonarr', link: '/amministrazione-arr' },
          { text: 'Collegare Lidarr', link: '/lidarr' },
          { text: 'Collegare Chaptarr', link: '/chaptarr' },
          { text: 'Collegare Prowlarr', link: '/prowlarr' },
          { text: 'Collegare Bazarr', link: '/bazarr' },
          { text: 'Collegare qBittorrent', link: '/qbittorrent' },
          { text: 'Collegare Transmission', link: '/transmission' },
          { text: 'Collegare Deluge', link: '/deluge' },
          { text: 'Collegare SABnzbd', link: '/sabnzbd' },
          { text: 'Collegare NZBGet', link: '/nzbget' },
          { text: 'Collegare Gluetun (VPN)', link: '/gluetun' },
          { text: 'Collegare Tautulli', link: '/tautulli' },
          { text: 'Collegare Tracearr', link: '/tracearr' },
          { text: 'Collegare Emby', link: '/emby' },
          { text: 'Collegare Jellyfin', link: '/jellyfin' },
          { text: 'Collegare Plex', link: '/plex' },
          { text: 'Collegare Seerr', link: '/seerr' },
          { text: 'Collegare TrueNAS', link: '/truenas' },
          { text: 'Collegare Glances', link: '/glances' },
        ],
      },
      {
        text: 'Tecnica',
        items: [
          { text: 'Architettura tecnica', link: '/architettura' },
          { text: 'Sviluppare Hubarr', link: '/sviluppo' },
        ],
      },
    ],
    outline: { label: 'In questa pagina' },
    docFooter: { prev: 'Pagina precedente', next: 'Pagina successiva' },
    darkModeSwitchLabel: 'Aspetto',
    lightModeSwitchTitle: 'Passa al tema chiaro',
    darkModeSwitchTitle: 'Passa al tema scuro',
    sidebarMenuLabel: 'Menu',
    returnToTopLabel: 'Torna su',
    langMenuLabel: 'Lingua',
    notFound: {
      title: 'PAGINA NON TROVATA',
      quote: 'Questa pagina non esiste o è stata spostata.',
      linkLabel: 'Vai alla home',
      linkText: 'Torna alla home',
    },
    footer: { message: 'Pubblicato sotto licenza AGPL-3.0-or-later.' },
  },
};
