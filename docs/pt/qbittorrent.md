# Ligar o qBittorrent

O Hubarr controla o [qBittorrent](https://www.qbittorrent.org) (4.x e 5.x): lista de torrents em direto, ações individuais e em massa, adição de ligações e de ficheiros `.torrent`, limites de velocidade e um cartão VPN com o [Gluetun](./gluetun). Estes ecrãs estão reservados aos administradores.

## Configurar o serviço

1. No qBittorrent, ative a **Web UI** (_Tools → Options → Web UI_) e anote o nome de utilizador e a palavra-passe.
2. No Hubarr, abra **Definições → Serviços → qBittorrent**, introduza o **URL** (por exemplo `http://qbittorrent:8080`), o nome de utilizador e a palavra-passe.
3. **Testar** verifica a ligação; guarde.

Atrás de um proxy que faz a autenticação em vez do qBittorrent (ou com "Bypass authentication for clients on localhost/whitelisted subnets"), deixe o nome de utilizador **ou** a palavra-passe vazios: o Hubarr não abre então nenhuma sessão.

## A página

- **Cabeçalho**: **Adicionar** e, depois, **Pausar tudo** e **Retomar tudo** como botões redondos.
- **Cartão de estatísticas**: velocidades de transferência e de envio em letra grande com o ponto de ligação, um botão **Limite de velocidade** (limites de velocidade alternativos; um botão redondo no telemóvel) e, depois, o espaço livre, o rácio, a sessão atual (volumes, duração) e, em ecrãs grandes, os totais globais e os picos da sessão; a linha VPN fica em último lugar.
- **Filtros**: estados com o número de torrents, num painel à esquerda com as categorias e as etiquetas em ecrãs com 1600 px de largura ou mais, e como chips por cima da lista (com campos de categoria e etiqueta) nos mais pequenos.
- **Lista**: atualizada a cada 3 segundos, ordenada, filtrada (estado, categoria, etiqueta, pesquisa) e paginada. Cada torrent tem um trilho de progresso: azul durante a transferência, verde quando concluído ou a semear, laranja quando em pausa, vermelho em caso de erro. Três vistas, no menu **Apresentação** tal como no Radarr e no Sonarr: lista (um cartão por torrent), tabela (predefinida num computador) e compacta; no telemóvel, onde a pesquisa se abre a partir de um botão redondo ao lado do título, a vista de tabela mostra os cartões. A página abre na vista e no filtro de estado escolhidos no seu **perfil** (por predefinição, tabela e todos os torrents), tanto para o qBittorrent como para o Transmission e o Deluge; uma vista ou um filtro escolhidos na página só duram a visita atual. A ordenação e o tamanho da página são memorizados no dispositivo.
- **Distintivo de categoria**: uma categoria do Radarr (`movies`, `films`, `radarr`) ou do Sonarr (`tv`, `series`, `sonarr`…) é clicável e abre o filme ou a série correspondente no Hubarr, em todas as instâncias.
- **Página do lançamento** (ícone de seta, também com acesso de **Leitura**): num torrent de uma categoria do Radarr ou do Sonarr, abre a página do lançamento no seu indexador num novo separador (o _Info URL_ do Radarr e do Sonarr), encontrada pelo hash do torrent nas instâncias que pode ler. Ausente quando o Radarr ou o Sonarr não a conhecem (torrent adicionado à mão, histórico apagado, torrent concluído obtido há muito tempo).
- **Seleção**: caixas de verificação (Shift+clique para um intervalo), ou **Modo de seleção** (com **Selecionar tudo**; no telemóvel, um botão redondo ou um toque prolongado, que mostra as caixas de verificação) e, depois, retomar, pausar, verificar novamente, mudar a categoria ou eliminar (com ou sem ficheiros).
- **Detalhes do torrent**: propriedades, ficheiros (prioridade editável), trackers e peers; pausar ou retomar, verificar novamente, reanunciar, eliminar. O painel **Mais ações** oferece início forçado, transferência sequencial, primeiras e últimas partes primeiro, mudança de nome, categoria e limites de velocidade por torrent.
- Com acesso de **Leitura** ao cliente, os detalhes só mostram os separadores **Geral** e **Ficheiros**, sem ações; a prioridade dos ficheiros é mostrada mas não pode ser alterada. Os trackers (os seus endereços contêm a sua passkey) e os peers ficam ocultos.
- **Adicionar**: ligações magnet ou URL de `.torrent` (um por linha), ficheiros `.torrent` por arrastar e largar, categoria, caminho de gravação (proposto como no qBittorrent: a sua pasta predefinida ou a pasta da categoria escolhida), iniciar já ou em pausa. Os endereços de metadados da cloud são recusados.
- **Limites de velocidade**: limites globais em MB/s (vazio = ilimitado) e o interruptor dos limites de velocidade alternativos.

## Resolução de problemas

- **"Não foi possível contactar o qBittorrent"**: o URL não é alcançável a partir do contentor do Hubarr, ou a Web UI está desativada.
- **Credenciais recusadas**: o qBittorrent bane um endereço após várias falhas; verifique as credenciais e aguarde que o banimento expire.
- **Ação recusada**: a mensagem do qBittorrent é mostrada tal como está.
