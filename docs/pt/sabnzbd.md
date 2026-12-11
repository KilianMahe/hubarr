# Ligar o SABnzbd

O Hubarr controla o [SABnzbd](https://sabnzbd.org): fila de transferências em direto, ações, limite de velocidade, adição de NZB e histórico. Estes ecrãs estão reservados aos administradores.

## Configurar o serviço

1. No SABnzbd, copie a **chave de API** (_Config → General → Security_).
2. No Hubarr, abra **Definições → Serviços → SABnzbd**, introduza o **URL** (por exemplo `http://sabnzbd:8080`) e a chave de API.
3. **Testar** verifica a ligação; guarde.

## A página

- **Cabeçalho**: **Adicionar NZB** e, depois, **Pausar tudo** e **Retomar tudo** como botões redondos; um distintivo **Em pausa** por baixo do título enquanto a fila está em pausa.
- **Cartão de estatísticas**: velocidade de transferência em letra grande, transferências ativas e em fila, tempo restante, espaço livre e o campo **Limite de velocidade** em MB/s (vazio = ilimitado).
- **Fila**: atualizada a cada 3 segundos, filtrada por estado (um painel à esquerda com contagens em ecrãs com 1600 px de largura ou mais, chips nos outros casos) e por nome, ordenada; vistas de lista (um cartão por transferência), tabela (apenas no computador) e compacta, no menu **Apresentação**, com o mesmo trilho de progresso colorido que os clientes de torrents. Pause, retome e elimine um elemento (os ficheiros parciais são removidos), ou vários depois de os selecionar (**Modo de seleção**). Um NZB a ser obtido mostra o seu tempo de espera.
- **Detalhes**: estado, categoria, tamanhos, progresso, velocidade, tempo restante, identificador e motivo da falha.
- **Adicionar NZB**: URL (um por linha) ou ficheiros `.nzb`, categoria opcional.
- **Histórico recente**: as últimas 15 transferências e **Ver tudo** para o histórico completo, 50 por página.

## Resolução de problemas

- **"Host not allowed"**: adicione o nome do host do SABnzbd, tal como o Hubarr o usa, a _Config → Special → host_whitelist_.
- **Chave de API recusada**: copie novamente a chave de API (não a chave NZB).
