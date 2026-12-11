// SPDX-License-Identifier: AGPL-3.0-or-later
// Documentation en portugais européen (pt-PT), sous /pt/. Liens relatifs au
// dossier de la langue (préfixés par `config.js`).

export default {
  label: 'Português',
  lang: 'pt-PT',
  description: 'Documentação do Hubarr, a interface self-hosted para a sua stack multimédia.',
  themeConfig: {
    nav: [
      { text: 'Guia', link: '/instalacao' },
      { text: 'Apresentação', link: '/apresentacao' },
      { text: 'Arquitetura', link: '/arquitetura' },
    ],
    sidebar: [
      {
        text: 'Descobrir',
        items: [
          { text: 'Apresentação funcional', link: '/apresentacao' },
          { text: 'Comparação', link: '/comparacao' },
        ],
      },
      {
        text: 'Primeiros passos',
        items: [
          { text: 'Instalação', link: '/instalacao' },
          { text: 'Primeiro arranque', link: '/primeiro-arranque' },
          { text: 'Definições', link: '/definicoes' },
          { text: 'Notificações', link: '/notificacoes' },
          { text: 'Monitorização', link: '/monitorizacao' },
          { text: 'Host', link: '/host' },
          { text: 'Transferências bloqueadas', link: '/transferencias-bloqueadas' },
          { text: 'Alertas de reprodução', link: '/alertas-de-reproducao' },
          { text: 'Importação automática', link: '/importacao-automatica' },
          { text: 'Sugestões de limpeza', link: '/limpeza' },
          { text: 'Ficheiros órfãos', link: '/ficheiros-orfaos' },
          { text: 'Idiomas automáticos (Plex)', link: '/idiomas-automaticos' },
          { text: 'Utilizadores e acessos', link: '/utilizadores' },
          { text: 'Reverse proxy e acesso remoto', link: '/reverse-proxy' },
          { text: 'Aplicação móvel (PWA)', link: '/aplicacao-movel' },
          { text: 'Resolução de problemas e FAQ', link: '/resolucao-de-problemas' },
        ],
      },
      {
        text: 'Utilizar o Hubarr',
        items: [
          { text: 'Painel', link: '/painel' },
          { text: 'Atividade', link: '/atividade' },
          { text: 'Calendário', link: '/calendario' },
          { text: 'Resumo semanal', link: '/resumo-semanal' },
          { text: 'Descobrir e lista para ver', link: '/descobrir' },
        ],
      },
      {
        text: 'Serviços',
        items: [
          { text: 'Ligar o Radarr', link: '/radarr' },
          { text: 'Ligar o Sonarr', link: '/sonarr' },
          { text: 'Administração Radarr/Sonarr', link: '/administracao-arr' },
          { text: 'Ligar o Lidarr', link: '/lidarr' },
          { text: 'Ligar o Chaptarr', link: '/chaptarr' },
          { text: 'Ligar o Prowlarr', link: '/prowlarr' },
          { text: 'Ligar o Bazarr', link: '/bazarr' },
          { text: 'Ligar o qBittorrent', link: '/qbittorrent' },
          { text: 'Ligar o Transmission', link: '/transmission' },
          { text: 'Ligar o Deluge', link: '/deluge' },
          { text: 'Ligar o SABnzbd', link: '/sabnzbd' },
          { text: 'Ligar o NZBGet', link: '/nzbget' },
          { text: 'Ligar o Gluetun (VPN)', link: '/gluetun' },
          { text: 'Ligar o Tautulli', link: '/tautulli' },
          { text: 'Ligar o Tracearr', link: '/tracearr' },
          { text: 'Ligar o Emby', link: '/emby' },
          { text: 'Ligar o Jellyfin', link: '/jellyfin' },
          { text: 'Ligar o Plex', link: '/plex' },
          { text: 'Ligar o Seerr', link: '/seerr' },
          { text: 'Ligar o TrueNAS', link: '/truenas' },
          { text: 'Ligar o Glances', link: '/glances' },
        ],
      },
      {
        text: 'Técnico',
        items: [
          { text: 'Arquitetura técnica', link: '/arquitetura' },
          { text: 'Desenvolver o Hubarr', link: '/desenvolvimento' },
        ],
      },
    ],
    outline: { label: 'Nesta página' },
    docFooter: { prev: 'Página anterior', next: 'Página seguinte' },
    darkModeSwitchLabel: 'Aspeto',
    lightModeSwitchTitle: 'Mudar para o tema claro',
    darkModeSwitchTitle: 'Mudar para o tema escuro',
    sidebarMenuLabel: 'Menu',
    returnToTopLabel: 'Voltar ao topo',
    langMenuLabel: 'Idioma',
    notFound: {
      title: 'PÁGINA NÃO ENCONTRADA',
      quote: 'Esta página não existe ou foi movida.',
      linkLabel: 'Ir para o início',
      linkText: 'Voltar ao início',
    },
    footer: { message: 'Publicado sob a licença AGPL-3.0-or-later.' },
  },
};
