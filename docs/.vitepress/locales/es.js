// SPDX-License-Identifier: AGPL-3.0-or-later
// Documentation en espagnol, sous /es/. Liens relatifs au dossier de la
// langue (préfixés par `config.js`).

export default {
  label: 'Español',
  lang: 'es',
  description: 'Documentación de Hubarr, interfaz self-hosted para tu stack multimedia.',
  themeConfig: {
    nav: [
      { text: 'Guía', link: '/instalacion' },
      { text: 'Presentación', link: '/presentacion' },
      { text: 'Arquitectura', link: '/arquitectura' },
    ],
    sidebar: [
      {
        text: 'Descubrir',
        items: [
          { text: 'Presentación funcional', link: '/presentacion' },
          { text: 'Comparativa', link: '/comparativa' },
        ],
      },
      {
        text: 'Primeros pasos',
        items: [
          { text: 'Instalación', link: '/instalacion' },
          { text: 'Primer inicio', link: '/primer-inicio' },
          { text: 'Ajustes', link: '/ajustes' },
          { text: 'Notificaciones', link: '/notificaciones' },
          { text: 'Monitorización', link: '/monitorizacion' },
          { text: 'Host', link: '/host' },
          { text: 'Descargas bloqueadas', link: '/descargas-bloqueadas' },
          { text: 'Alertas de reproducción', link: '/alertas-de-reproduccion' },
          { text: 'Importación automática', link: '/importacion-automatica' },
          { text: 'Sugerencias de limpieza', link: '/limpieza' },
          { text: 'Archivos huérfanos', link: '/archivos-huerfanos' },
          { text: 'Idiomas automáticos (Plex)', link: '/idiomas-automaticos' },
          { text: 'Usuarios y acceso', link: '/usuarios' },
          { text: 'Proxy inverso y acceso remoto', link: '/reverse-proxy' },
          { text: 'Aplicación móvil (PWA)', link: '/aplicacion-movil' },
          { text: 'Solución de problemas y FAQ', link: '/solucion-de-problemas' },
        ],
      },
      {
        text: 'Uso',
        items: [
          { text: 'Panel', link: '/panel' },
          { text: 'Actividad', link: '/actividad' },
          { text: 'Calendario', link: '/calendario' },
          { text: 'Resumen semanal', link: '/resumen-semanal' },
          { text: 'Descubrir y lista de seguimiento', link: '/descubrir' },
        ],
      },
      {
        text: 'Servicios',
        items: [
          { text: 'Conectar Radarr', link: '/radarr' },
          { text: 'Conectar Sonarr', link: '/sonarr' },
          { text: 'Administración de Radarr/Sonarr', link: '/administracion-arr' },
          { text: 'Conectar Lidarr', link: '/lidarr' },
          { text: 'Conectar Chaptarr', link: '/chaptarr' },
          { text: 'Conectar Prowlarr', link: '/prowlarr' },
          { text: 'Conectar Bazarr', link: '/bazarr' },
          { text: 'Conectar qBittorrent', link: '/qbittorrent' },
          { text: 'Conectar Transmission', link: '/transmission' },
          { text: 'Conectar Deluge', link: '/deluge' },
          { text: 'Conectar SABnzbd', link: '/sabnzbd' },
          { text: 'Conectar NZBGet', link: '/nzbget' },
          { text: 'Conectar Gluetun (VPN)', link: '/gluetun' },
          { text: 'Conectar Tautulli', link: '/tautulli' },
          { text: 'Conectar Tracearr', link: '/tracearr' },
          { text: 'Conectar Emby', link: '/emby' },
          { text: 'Conectar Jellyfin', link: '/jellyfin' },
          { text: 'Conectar Plex', link: '/plex' },
          { text: 'Conectar Seerr', link: '/seerr' },
          { text: 'Conectar TrueNAS', link: '/truenas' },
          { text: 'Conectar Glances', link: '/glances' },
        ],
      },
      {
        text: 'Técnica',
        items: [
          { text: 'Arquitectura técnica', link: '/arquitectura' },
          { text: 'Desarrollar Hubarr', link: '/desarrollo' },
        ],
      },
    ],
    outline: { label: 'En esta página' },
    docFooter: { prev: 'Página anterior', next: 'Página siguiente' },
    darkModeSwitchLabel: 'Apariencia',
    lightModeSwitchTitle: 'Cambiar al tema claro',
    darkModeSwitchTitle: 'Cambiar al tema oscuro',
    sidebarMenuLabel: 'Menú',
    returnToTopLabel: 'Volver arriba',
    langMenuLabel: 'Idioma',
    notFound: {
      title: 'PÁGINA NO ENCONTRADA',
      quote: 'Esta página no existe o se ha movido.',
      linkLabel: 'Ir al inicio',
      linkText: 'Volver al inicio',
    },
    footer: { message: 'Publicado bajo la licencia AGPL-3.0-or-later.' },
  },
};
