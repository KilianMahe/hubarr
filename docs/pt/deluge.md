# Ligar o Deluge

O Hubarr gere o [Deluge](https://deluge-torrent.org) através da API JSON da sua interface web (Web UI), com a mesma página que o qBittorrent. Estes ecrãs estão reservados aos administradores.

## Configurar o serviço

1. Ative a **Web UI** do Deluge e anote a sua palavra-passe.
2. No Hubarr, abra **Definições → Serviços → Deluge**, introduza o **URL** (por exemplo `http://deluge:8112`) e a palavra-passe.
3. **Testar** verifica a ligação; guarde.

A Web UI tem de estar ligada ao daemon do Deluge: se não estiver, o Hubarr liga-a ao primeiro daemon conhecido. Atrás de um proxy que faça a autenticação, deixe a palavra-passe vazia.

## Diferenças em relação ao qBittorrent

A página é descrita no guia do [qBittorrent](./qbittorrent). No caso do Deluge:

- a **categoria** é a etiqueta do torrent (plugin _Label_);
- **Pausar tudo** e **Retomar tudo** atuam sobre toda a sessão;
- os detalhes permitem **mover os dados de um torrent** e definir os seus limites de velocidade;
- não há etiquetas múltiplas, nem início forçado, nem cartão VPN.

## Resolução de problemas

- **"A Web UI do Deluge não está ligada ao daemon"**: inicie o daemon do Deluge, ou ligue-o a partir do gestor de ligações da Web UI.
- **Palavra-passe recusada**: é a palavra-passe da Web UI, não a do daemon.
