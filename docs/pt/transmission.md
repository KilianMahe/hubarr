# Ligar o Transmission

O Hubarr controla o [Transmission](https://transmissionbt.com) através da sua API RPC, com a mesma página que o qBittorrent. Estes ecrãs estão reservados aos administradores.

## Configurar o serviço

1. No Transmission, ative o acesso remoto (RPC) e, se desejar, um nome de utilizador e uma palavra-passe.
2. No Hubarr, abra **Definições → Serviços → Transmission**, introduza o **URL** (por exemplo `http://transmission:9091`) e, se existirem, o nome de utilizador e a palavra-passe. Um URL terminado em `/transmission`, `/transmission/rpc` ou `/transmission/web` é aceite tal como está.
3. **Testar** verifica a ligação; guarde.

## Diferenças em relação ao qBittorrent

A página é descrita no guia do [qBittorrent](./qbittorrent). No caso do Transmission:

- a **categoria** é a primeira etiqueta do torrent; os filtros propõem as etiquetas encontradas nos torrents;
- **Pausar tudo** e **Retomar tudo** atuam sobre toda a sessão;
- os detalhes permitem **mover os dados de um torrent** e definir os seus limites de velocidade; a prioridade dos ficheiros é apresentada, mas não é editável;
- não há etiquetas múltiplas, nem início forçado, nem cartão VPN.

## Resolução de problemas

- **«Não é possível contactar o Transmission»**: o URL não está acessível, ou o endereço do contentor do Hubarr não está na lista de endereços permitidos do RPC do Transmission (`rpc-whitelist`).
- **401**: nome de utilizador ou palavra-passe errados.
