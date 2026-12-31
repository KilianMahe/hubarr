// SPDX-License-Identifier: AGPL-3.0-or-later
// Documentation en allemand, sous /de/. Liens relatifs au dossier de la
// langue (préfixés par `config.js`).

export default {
  label: 'Deutsch',
  lang: 'de',
  description:
    'Dokumentation von Hubarr, der selbst gehosteten Oberfläche für deinen Medien-Stack.',
  themeConfig: {
    nav: [
      { text: 'Anleitung', link: '/installation' },
      { text: 'Überblick', link: '/ueberblick' },
      { text: 'Architektur', link: '/architektur' },
    ],
    sidebar: [
      {
        text: 'Kennenlernen',
        items: [
          { text: 'Funktionsüberblick', link: '/ueberblick' },
          { text: 'Vergleich', link: '/vergleich' },
        ],
      },
      {
        text: 'Erste Schritte',
        items: [
          { text: 'Installation', link: '/installation' },
          { text: 'Erster Start', link: '/erster-start' },
          { text: 'Einstellungen', link: '/einstellungen' },
          { text: 'Benachrichtigungen', link: '/benachrichtigungen' },
          { text: 'Monitoring', link: '/monitoring' },
          { text: 'Host', link: '/host' },
          { text: 'Blockierte Downloads', link: '/blockierte-downloads' },
          { text: 'Wiedergabe-Warnungen', link: '/wiedergabe-warnungen' },
          { text: 'Automatischer Import', link: '/automatischer-import' },
          { text: 'Bereinigungsvorschläge', link: '/bereinigung' },
          { text: 'Verwaiste Dateien', link: '/verwaiste-dateien' },
          { text: 'Automatische Sprachen (Plex)', link: '/automatische-sprachen' },
          { text: 'Benutzer und Zugriff', link: '/benutzer' },
          { text: 'Reverse Proxy und Fernzugriff', link: '/reverse-proxy' },
          { text: 'Mobile App (PWA)', link: '/mobile-app' },
          { text: 'Fehlerbehebung und FAQ', link: '/fehlerbehebung' },
        ],
      },
      {
        text: 'Nutzung',
        items: [
          { text: 'Dashboard', link: '/dashboard' },
          { text: 'Aktivität', link: '/aktivitaet' },
          { text: 'Kalender', link: '/kalender' },
          { text: 'Wochenbericht', link: '/wochenbericht' },
          { text: 'Entdecken und Merkliste', link: '/entdecken' },
        ],
      },
      {
        text: 'Dienste',
        items: [
          { text: 'Radarr verbinden', link: '/radarr' },
          { text: 'Sonarr verbinden', link: '/sonarr' },
          { text: 'Radarr/Sonarr-Verwaltung', link: '/arr-verwaltung' },
          { text: 'Lidarr verbinden', link: '/lidarr' },
          { text: 'Chaptarr verbinden', link: '/chaptarr' },
          { text: 'Audible-Veröffentlichungen folgen', link: '/audible' },
          { text: 'BookOrbit verbinden', link: '/bookorbit' },
          { text: 'Audiobookshelf verbinden', link: '/audiobookshelf' },
          { text: 'Prowlarr verbinden', link: '/prowlarr' },
          { text: 'Bazarr verbinden', link: '/bazarr' },
          { text: 'qBittorrent verbinden', link: '/qbittorrent' },
          { text: 'Transmission verbinden', link: '/transmission' },
          { text: 'Deluge verbinden', link: '/deluge' },
          { text: 'SABnzbd verbinden', link: '/sabnzbd' },
          { text: 'NZBGet verbinden', link: '/nzbget' },
          { text: 'Gluetun (VPN) verbinden', link: '/gluetun' },
          { text: 'Tautulli verbinden', link: '/tautulli' },
          { text: 'Tracearr verbinden', link: '/tracearr' },
          { text: 'Emby verbinden', link: '/emby' },
          { text: 'Jellyfin verbinden', link: '/jellyfin' },
          { text: 'Plex verbinden', link: '/plex' },
          { text: 'Seerr verbinden', link: '/seerr' },
          { text: 'TrueNAS verbinden', link: '/truenas' },
          { text: 'Glances verbinden', link: '/glances' },
          { text: 'gpu-dashboard verbinden', link: '/gpu-dashboard' },
        ],
      },
      {
        text: 'Technik',
        items: [
          { text: 'Technische Architektur', link: '/architektur' },
          { text: 'Hubarr entwickeln', link: '/entwicklung' },
        ],
      },
    ],
    outline: { label: 'Auf dieser Seite' },
    docFooter: { prev: 'Vorherige Seite', next: 'Nächste Seite' },
    darkModeSwitchLabel: 'Darstellung',
    lightModeSwitchTitle: 'Zum hellen Design wechseln',
    darkModeSwitchTitle: 'Zum dunklen Design wechseln',
    sidebarMenuLabel: 'Menü',
    returnToTopLabel: 'Nach oben',
    langMenuLabel: 'Sprache',
    notFound: {
      title: 'SEITE NICHT GEFUNDEN',
      quote: 'Diese Seite existiert nicht oder wurde verschoben.',
      linkLabel: 'Zur Startseite',
      linkText: 'Zurück zur Startseite',
    },
    footer: { message: 'Veröffentlicht unter der Lizenz AGPL-3.0-or-later.' },
  },
};
