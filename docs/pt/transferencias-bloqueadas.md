# Transferências bloqueadas

O Hubarr deteta as transferências que deixam de progredir e coloca-as no bloco **A tratar** do [painel](./painel.md#a-tratar), com o que precisa para as resolver.

## O que conta como bloqueada

O Hubarr verifica os clientes de transferências e as filas do Radarr, do Sonarr, do Lidarr e do Chaptarr a cada 2 minutos, em segundo plano:

- **qBittorrent**: um torrent que o próprio qBittorrent indica como bloqueado (`stalledDL`);
- **Transmission e Deluge**: um torrent em transferência, incompleto, sem fontes e sem velocidade;
- **Radarr, Sonarr, Lidarr e Chaptarr**: um elemento da fila com um aviso durante a transferência (para o Lidarr, a linha mostra o artista e o álbum; para o Chaptarr, o autor e o livro). As importações bloqueadas depois da transferência ficam na sua própria linha de **A tratar** (**Abrir a fila**).

Um torrent e o elemento da fila que o acompanha (mesma transferência) aparecem como uma só linha. As falhas Usenet são tratadas pelo próprio Radarr, Sonarr, Lidarr e Chaptarr (gestão das transferências falhadas).

Uma transferência passa a **bloqueada** após **30 minutos** sem progresso (ajustável). O momento em que o Hubarr a viu pela primeira vez fica guardado na base de dados: o prazo sobrevive a um reinício. Uma linha desaparece sozinha assim que a transferência volta a avançar. Enquanto um cliente ou uma instância não responder, as suas linhas mantêm-se como estavam.

## Em A tratar

Cada linha mostra a transferência, o seu progresso, o cliente ou a instância, há quanto tempo ficou bloqueada e, quando existe, o aviso do Radarr, do Sonarr, do Lidarr ou do Chaptarr. O seu menu propõe, consoante os seus direitos:

| Ação                              | Efeito                                                                                                                                                                                                                               | Direito necessário                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| **Tentar novamente**              | Pede ao cliente que volte a contactar os trackers (reanúncio). O prazo recomeça.                                                                                                                                                     | Escrita no cliente torrent                              |
| **Remover, bloquear e pesquisar** | Para uma transferência acompanhada pelo Radarr, Sonarr, Lidarr ou Chaptarr: remove-a do cliente, adiciona o lançamento à lista de bloqueio e inicia uma nova pesquisa. É pedida uma confirmação antes (o foco fica em **Cancelar**). | Escrita na instância Radarr, Sonarr ou Lidarr, Chaptarr |
| **Ignorar**                       | Oculta a linha até a transferência deixar de estar bloqueada.                                                                                                                                                                        | Um dos dois direitos acima                              |

Uma conta só vê as linhas dos clientes ou instâncias que pode ler.

## Definições

**Definições → Automatização → Transferências bloqueadas** (administradores):

| Definição                      | Predefinição | Utilização                                                                                                                                                                                                            |
| ------------------------------ | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bloqueada após**             | 30 min       | Tempo sem progresso antes de a transferência ser assinalada (1 a 1440 minutos).                                                                                                                                       |
| **Substituir automaticamente** | desativado   | Para uma transferência acompanhada pelo Radarr, Sonarr, Lidarr ou Chaptarr: remover, adicionar à lista de bloqueio e pesquisar de novo por si só, após o prazo adicional. Cada substituição é registada e notificada. |
| **Prazo adicional**            | 60 min       | Tempo restante após o aviso antes da substituição automática (15 a 1440 minutos).                                                                                                                                     |

**Verificar agora** executa imediatamente uma verificação.

## Notificações

Com as [notificações](./notificacoes.md) configuradas, uma transferência é assinalada uma vez quando fica bloqueada (**Transferência bloqueada**), e cada substituição automática é enviada como **Ação automática**.
