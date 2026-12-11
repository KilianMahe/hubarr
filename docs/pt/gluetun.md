# Ligar o Gluetun

O [Gluetun](https://github.com/qdm12/gluetun) encaminha o qBittorrent através de uma VPN. Depois de ligado, o Hubarr mostra um **cartão VPN** na página do qBittorrent: estado do túnel, IP público, país e cidade, fornecedor, porta reencaminhada pela VPN e porta de escuta do qBittorrent.

## Configurar o serviço

1. Ative o **servidor de controlo** do Gluetun (porta 8000 por predefinição). Se estiver protegido, crie uma chave de API.
2. No Hubarr, abra **Definições → Serviços → Gluetun**, introduza o **URL** (por exemplo `http://gluetun:8000`) e, se existir, a chave de API.
3. Guarde: o Gluetun não tem teste de ligação; o cartão VPN aparece na página do qBittorrent.

## Sincronização da porta

O distintivo do cartão compara a porta reencaminhada pela VPN com a porta de escuta do qBittorrent:

- **✓ Sincronizado**: o qBittorrent escuta na porta reencaminhada;
- **✗ Dessincronizado**: o qBittorrent não adotou a porta (verifique o script ou o contentor que a atualiza);
- **—**: a porta reencaminhada ou o qBittorrent não estão disponíveis.

As informações são atualizadas a cada 30 segundos; uma falha do Gluetun nunca impede o carregamento da página do qBittorrent.
