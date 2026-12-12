# Calendário

O calendário (`/calendrier`, o separador **Calendário** do [**Início**](./primeiro-arranque.md#inicio)) junta as estreias de filmes (cinema, digital, físico) de todas as instâncias Radarr, os episódios de todas as instâncias Sonarr, os lançamentos de álbuns de todas as instâncias [Lidarr](./lidarr.md) e os lançamentos de livros e audiolivros do [Chaptarr](./chaptarr.md), bem como os volumes com data dos seus próprios acompanhamentos [Audible](./audible.md), 90 dias para trás e para a frente. Um filme ou um episódio acompanhado por várias instâncias (1080p e 4K, por exemplo) aparece uma só vez, com as instâncias que o acompanham e o estado da mais avançada (transferido antes de em curso, em falta, brevemente).

## Mês e lista do dia

- O **cartão do mês** não mostra títulos: cada dia tem um ponto por tipo presente — **amarelo** para os filmes, **azul** para os episódios, **verde** para os álbuns, **rosa** para os livros — e uma etiqueta **Nova temporada** por cima do número quando uma temporada começa nesse dia, também num telemóvel. A grelha mantém-se legível com centenas de lançamentos por mês; os leitores de ecrã anunciam as contagens de cada dia. O número do dia de hoje fica realçado; o dia selecionado fica enquadrado. Uma legenda por baixo da grelha identifica as cores.
- Num computador, o cartão do mês (640 px no máximo) fica à esquerda e a lista do dia ocupa o resto da largura; num ecrã mais estreito, a lista passa para baixo da grelha.
- Clique num dia para mostrar os seus lançamentos na **lista do dia**, à direita num ecrã grande, por baixo da grelha no telemóvel: um cartão por lançamento com uma barra da cor do tipo, o cartaz, o título, o tipo de lançamento (cinema, digital, físico) ou o código e o título do episódio, a hora e a instância (todas as suas instâncias, com as respetivas marcas coloridas, quando várias o acompanham; no telemóvel, apenas as marcas; passe o cursor sobre um nome para ver o seu próprio estado), e o estado à direita. Um cartão de álbum mostra a capa, o título e o artista; um cartão de livro mostra a capa, o título, o autor e o formato (livro ou audiolivro). Os filmes aparecem primeiro, depois os álbuns, depois os livros, depois os episódios por hora de emissão, todos listados. Vários episódios da mesma série no mesmo dia partilham um cartão (intervalo de episódios, como `3x01 – 3x04`, e o número de episódios): clique nele para mostrar um cartão por episódio. O primeiro episódio de uma temporada é assinalado como **Estreia de temporada**.
- Os lançamentos que já viu (filmes e episódios; um cartão de série depois de vistos todos os seus episódios) aparecem esbatidos, com uma marca de verificação, quando a sua conta está associada ao [Tracearr](./tracearr.md#visto), ao [Plex](./plex.md#visto), ao Emby ou ao Jellyfin.
- **Hoje**, **Anterior** e **Seguinte** permitem navegar entre os meses. Um endereço como `/calendrier?date=2026-11-25` abre diretamente um dia.
- Clicar num lançamento abre a sua vista rápida; um álbum abre a sua [página de álbum](./lidarr.md#pagina-do-album), um livro a sua [página de livro](./chaptarr.md).

## Filtros

- Chips **Todos · Filmes · Episódios · Álbuns · Livros · Audible**, no topo da página (**Filmes** quando pode ler o Radarr, **Episódios** quando pode ler o Sonarr, **Álbuns** quando existe uma instância Lidarr configurada, **Livros** quando pode ler o Chaptarr, **Audible** quando pode ler a Audible e acompanha pelo menos um item).
- **Filtros** abre um painel com os **estados**, as **instâncias** (quando tem várias, incluindo o Chaptarr; um lançamento acompanhado por várias instâncias mostra então o estado da mais avançada entre as escolhidas), **Ocultar não monitorizados** (um interruptor, ativado por predefinição) e os **lançamentos de filmes** (cinema, digital, físico). O botão mostra o número de filtros ativos (**Filtros · 1**); **Repor** volta às predefinições. O navegador memoriza os seus filtros.
- No telemóvel, o botão redondo de filtro junto ao título, com um indicador que conta os filtros ativos, abre uma folha inferior com o tipo, os filtros e o endereço iCal.

Quando uma instância não responde, um banner indica-o sem ocultar as outras. Um serviço que não utiliza (sem instância ativada) nunca mostra um banner.

## Estados

Cada lançamento mostra o seu **estado de transferência**, como um indicador com a respetiva etiqueta sobre um fundo colorido:

| Cor      | Estado           | Significado                                                                                                                                                                                                                                |
| -------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Verde    | Transferido      | O ficheiro está presente.                                                                                                                                                                                                                  |
| Azul     | A transferir     | O filme, episódio, álbum ou livro está na fila da instância.                                                                                                                                                                               |
| Laranja  | Em falta         | Lançado (ou emitido) e monitorizado, sem ficheiro. Para um filme, "lançado" segue a sua disponibilidade mínima no Radarr: anunciado, no cinema ou lançado (lançamento digital ou físico, caso contrário 90 dias após a estreia no cinema). |
| Azul     | Brevemente       | Monitorizado, ainda não lançado.                                                                                                                                                                                                           |
| Cinzento | Não monitorizado | Não monitorizado e sem ficheiro (oculto por predefinição).                                                                                                                                                                                 |

### Volumes Audible

Cada conta vê os volumes dos **seus próprios** acompanhamentos [Audible](./audible.md), lidos a partir do que o Hubarr já conhece (o calendário nunca consulta a Audible). Só aparecem os volumes com data de lançamento conhecida; um volume com data desconhecida não aparece. Um cartão mostra o título do volume, a série acompanhada e o número do volume (senão o autor) e o mercado, e o indicador diz **Anunciado** (azul, data por vir) ou **Disponível** (verde, data atingida); para o filtro de estados, contam como **Brevemente** e **Transferido**. Um volume acompanhado duas vezes (a sua série e ele próprio) aparece uma só vez. Um clique abre o acompanhamento na página Audible. Nada aparece se o serviço Audible estiver desativado ou se não acompanhar nada.

## Subscrição iCal

O botão **iCal** dá o endereço do feed: `https://your-hubarr/calendrier.ics`. Adicione-o como calendário subscrito na sua aplicação. O feed abrange 30 dias para trás e 180 dias para a frente, incluindo álbuns, livros e os seus volumes Audible (com uma ligação para o livro na Audible); cada evento mantém o mesmo identificador entre instâncias, pelo que a sua aplicação o atualiza em vez de o duplicar.

::: warning Sessão obrigatória
O feed exige uma sessão Hubarr: funciona num navegador com sessão iniciada, mas ainda não nas aplicações que não enviam o cookie de sessão.
:::
