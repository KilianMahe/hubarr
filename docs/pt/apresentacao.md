# Apresentação funcional

Esta página descreve **o que o Hubarr faz**: a quem se destina, os conceitos com que trabalha, o que cada módulo oferece e as regras que regem a sua utilização. Para a instalação, consulte [Instalação](./instalacao.md); para o funcionamento interno, consulte [Arquitetura técnica](./arquitetura.md).

## Numa frase

O Hubarr é uma **aplicação web alojada por si** que reúne, atrás de uma única interface e de um único início de sessão, as ferramentas de uma stack multimédia doméstica: bibliotecas de filmes e séries, indexadores, legendas, clientes de transferências, pedidos, estatísticas de reprodução e descoberta de novos títulos.

## O problema que resolve

Uma stack multimédia típica tem uma dúzia de serviços (Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, SABnzbd, Seerr, Tautulli…), cada um com a sua interface, a sua palavra-passe, a sua porta e a sua navegação. Acompanhar um filme "do pedido à reprodução" obriga a saltar de um para outro, e a maioria destas interfaces é pouco prática num telemóvel.

O Hubarr não substitui nenhum destes serviços: **gere-os** através das respetivas API. Oferece:

- **um ponto de entrada único**, uma só sessão, a mesma navegação em todo o lado;
- **uma visão transversal**: painel, calendário, pesquisa global e estado dos serviços agregam todas as fontes;
- **uma interface pensada primeiro para o telemóvel**, instalável como aplicação (PWA);
- **uma exposição mais segura**: o navegador só comunica com o Hubarr, nunca diretamente com os serviços, cujos endereços e chaves ficam no servidor.

## Funcionalidades em resumo

<!-- Même liste que la section « Features » de README.md : garder les deux à jour ensemble. -->

- **Bibliotecas**: várias instâncias Radarr e Sonarr, grelha, lista ou tabela com filtros e ações em massa, páginas de detalhe com ficheiros, histórico e pesquisa interativa de lançamentos, adição rápida a partir de qualquer ecrã; uma página **Música** para o Lidarr (artistas, álbuns, faixas, lançamentos); uma página **Livros** para o Chaptarr (livros e audiolivros, autores, lançamentos); administração completa do Radarr, do Sonarr e do Prowlarr, legendas do Bazarr. → [Administração do Radarr/Sonarr](./administracao-arr.md), [Lidarr](./lidarr.md), [Chaptarr](./chaptarr.md)
- **Descobrir e pesquisar**: tendências, coleções e pessoas do TMDB com o estado de cada título nas suas bibliotecas, lista para ver partilhada, calendário de todas as instâncias com feed iCal, pesquisa global (`Ctrl+K`). → [Descobrir](./descobrir.md), [Calendário](./calendario.md)
- **Pedidos**: aprovar ou recusar os pedidos do Seerr e gerir os seus utilizadores; um nível de acesso **Pedido** permite a uma conta pedir filmes e séries a partir de Descobrir. → [Seerr](./seerr.md)
- **Transferências**: uma lista única para todos os clientes torrent e Usenet, fichas de detalhe, ações em massa, limites de velocidade, estado da VPN; deteção das transferências bloqueadas e importação automática das transferências que o Radarr ou o Sonarr não conseguiram importar. → [Transferências bloqueadas](./transferencias-bloqueadas.md), [Importação automática](./importacao-automatica.md)
- **Atividade e estatísticas**: uma página Atividade única que junta as transmissões em direto e o histórico do Plex, Emby, Jellyfin, Tautulli e Tracearr (uma reprodução vista por vários deles conta uma só vez), filtro por servidor, resumos de visualização (principais espectadores, títulos, clientes), continuar a ver e a seguir; as escolhas de áudio e legendas acompanham cada utilizador Plex de um episódio para o seguinte; alertas quando as transmissões transcodificam demasiado ou consomem demasiada largura de banda. → [Atividade](./atividade.md), [Plex](./plex.md), [Idiomas automáticos](./idiomas-automaticos.md), [Alertas de reprodução](./alertas-de-reproducao.md)
- **Manutenção da biblioteca**: sugestões de limpeza (títulos que ninguém vê, ou que todos já viram, ordenados pelo espaço que libertariam) e ficheiros órfãos no disco. → [Limpeza](./limpeza.md), [Ficheiros órfãos](./ficheiros-orfaos.md)
- **Monitorização e notificações**: estado, latência e disponibilidade de cada serviço, widgets TrueNAS, alertas via ntfy, Discord, Pushover, webhook assinado ou notificações push do navegador. → [Monitorização](./monitorizacao.md), [Notificações](./notificacoes.md)
- **Página inicial**: cada conta organiza os seus próprios widgets (lançamentos, filas, pedidos, atividade, débito, atalhos…) numa grelha, por baixo de uma lista **A tratar** com o que precisa de atenção. → [Painel](./painel.md)
- **Utilizadores e acessos**: administradores e utilizadores, acesso de leitura, de pedido ou de escrita por serviço e por instância, início de sessão com o Plex e importação dos utilizadores Plex, registo de atividade. → [Utilizadores e acessos](./utilizadores.md)
- **Telemóvel e PWA**: interface pensada primeiro para o telemóvel e instalável como aplicação, dock flutuante, toque prolongado para selecionar, puxar para atualizar; temas escuro e claro, inglês, francês, espanhol, alemão, italiano e português europeu. → [Aplicação móvel](./aplicacao-movel.md)

## Utilizadores e funções

| Função            | Quem                                   | O que pode fazer                                                                                                                                     |
| ----------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrador** | Criado pelo assistente de configuração | Tudo: configuração dos serviços, definições, administração do Radarr/Sonarr/Prowlarr/Bazarr/Seerr, clientes de transferências, adições e eliminações |
| **Utilizador**    | Criado por um administrador            | Os serviços que o administrador lhe abre, em só leitura, pedido (Seerr) ou leitura e escrita, por serviço e por instância Radarr/Sonarr              |

As contas e os respetivos acessos são geridos em **Definições → Utilizadores** ([Utilizadores e acessos](./utilizadores.md)). Cada conta gere o seu **perfil** (nome apresentado, e-mail, palavra-passe, avatar) e as suas **preferências de apresentação**: a vista em que abrem as bibliotecas Radarr e Sonarr e as páginas de livros (Chaptarr, BookOrbit, Audiobookshelf, Audible), a vista e o filtro da lista de torrents, a ordenação da página Transferências, a **frequência de atualização** e as entradas do **dock** móvel. Estas preferências acompanham a conta em todos os dispositivos.

A **frequência de atualização** define a periodicidade com que os dados em direto de cada página são lidos de novo:

| Frequência | Velocidades e filas | Sistema (TrueNAS) | Em reprodução | Monitorização e estado |
| ---------- | ------------------- | ----------------- | ------------- | ---------------------- |
| **Eco**    | a cada 9 s          | a cada 30 s       | a cada 30 s   | a cada 90 s            |
| **Normal** | a cada 3 s          | a cada 10 s       | a cada 10 s   | a cada 30 s            |
| **Rápida** | a cada segundo      | a cada 2 s        | a cada 5 s    | a cada 15 s            |

Estes são os valores das páginas principais (a lista de torrents, a página TrueNAS, a página Atividade, a página Monitorização): todas as atualizações de uma família seguem a mesma regra (Eco: três vezes menos frequente; Rápida: até ao mínimo da família). Vários separadores ou contas em **Rápida** nunca levam o Hubarr a chamar um serviço mais de uma vez por segundo para os mesmos dados. Um separador oculto há mais de 15 segundos deixa de ler o que quer que seja até voltar a ser apresentado.

## Conceitos-chave

| Conceito                      | Definição                                                                                                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Serviço**                   | Uma aplicação de terceiros gerida pelo Hubarr (17 no total, ver abaixo). Um serviço está _configurado_ (URL e credenciais guardados), _ativado_ ou não, e _apresentado no menu_ ou não.                                                                |
| **Instância**                 | Uma instalação de um serviço. O Radarr, o Sonarr e o Lidarr aceitam **várias instâncias** (por exemplo "Filmes" e "Filmes 4K"); uma delas é a instância _predefinida_. Cada instância tem um **slug** usado nos endereços (`/medias/movies-4k/films`). |
| **Biblioteca**                | Todos os filmes (Radarr) ou séries (Sonarr) de uma instância, com o seu estado: monitorizado, transferido, em falta, abaixo do limite de qualidade.                                                                                                    |
| **Fila**                      | As transferências em curso tal como o Radarr ou o Sonarr as veem, com os seus problemas (importação bloqueada, falha).                                                                                                                                 |
| **Lançamento**                | Uma versão transferível de um filme ou episódio, encontrada pelos indexadores, que pode ser obtida manualmente.                                                                                                                                        |
| **Indexador**                 | Uma fonte de lançamentos, gerida pelo Prowlarr e sincronizada com o Radarr e o Sonarr.                                                                                                                                                                 |
| **Cliente de transferências** | qBittorrent, Transmission, Deluge (torrent) ou SABnzbd, NZBGet (Usenet).                                                                                                                                                                               |
| **Pedido**                    | Um pedido de filme ou série feito no Seerr por um utilizador do servidor multimédia, a aprovar ou recusar.                                                                                                                                             |
| **Lista para ver**            | Uma lista de títulos TMDB a ter em mente, partilhada por toda a instalação, com notas.                                                                                                                                                                 |
| **Estado**                    | Se cada serviço e cada instância estão acessíveis, verificado continuamente.                                                                                                                                                                           |

## Serviços suportados

| Família                | Serviços                                                              | Papel no Hubarr                                                                           |
| ---------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Bibliotecas            | **Radarr**, **Sonarr** (multi-instância)                              | Filmes e séries: navegar, adicionar, monitorizar, pesquisar, gerir ficheiros, administrar |
| Indexadores            | **Prowlarr**                                                          | Indexadores, pesquisa manual, aplicações, sistema                                         |
| Legendas               | **Bazarr**                                                            | Legendas em falta, pesquisa manual e automática, histórico                                |
| Transferências torrent | **qBittorrent**, **Transmission**, **Deluge**, mais **Gluetun** (VPN) | Lista, detalhes, ações em massa, adição, limites, estado da VPN                           |
| Transferências Usenet  | **SABnzbd**, **NZBGet**                                               | Fila, histórico, pausa e retoma, limite de velocidade, adição de NZB                      |
| Pedidos                | **Seerr** (Jellyseerr / Overseerr)                                    | Pedidos, utilizadores, definições                                                         |
| Atividade              | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex**   | Transmissões ativas, histórico, estatísticas, gráficos                                    |
| Metadados              | **TMDB**                                                              | Descobrir, detalhes, tendências, recomendações, lista para ver                            |
| Infraestrutura         | **TrueNAS**                                                           | CPU, memória, rede e pools ZFS, monitorização                                             |

## Módulos

### Painel

Página inicial predefinida. Um banner (saudação, um título em destaque), contadores e depois secções independentes: lançamentos dos próximos 7 dias, filas, pedidos pendentes, estado dos serviços, atividade de reprodução, transferências, lista para ver, tendências, adicionados recentemente. Cada secção carrega de forma independente: um serviço em falha não impede as outras de aparecer. Cada conta organiza a sua própria página inicial em widgets (posição, tamanho, visibilidade). Detalhes: [Painel](./painel.md).

### Filmes e séries

Para cada instância Radarr ou Sonarr: biblioteca filtrável e ordenável (grelha, lista, tabela), página detalhada (ficheiros, histórico, elenco, episódios por temporada para as séries), pesquisa interativa de lançamentos, ações em massa (monitorização, perfil de qualidade, etiquetas, eliminação), páginas adicionais (fila, histórico, em falta, limite não atingido, lista de bloqueio, coleções, calendário). Um administrador pode adicionar um título a partir de qualquer ecrã (adição rápida). A administração completa do Radarr e do Sonarr (perfis, formatos personalizados, indexadores, clientes, listas, notificações, nomenclatura, tarefas, registos, cópias de segurança…) está integrada: consulte [Administração do Radarr/Sonarr](./administracao-arr.md). Para os administradores, a página **Limpeza** sugere títulos a remover: não vistos há meses, ou vistos por todas as contas escolhidas, segundo o Plex e o Tracearr, ordenados pelo espaço que libertariam (consulte [Sugestões de limpeza](./limpeza.md)). A página **Ficheiros órfãos** lista os ficheiros das pastas raiz que nenhuma aplicação utiliza (vídeos não acompanhados, vídeos ausentes do Plex ou do Emby, extras soltos, pastas vazias), com importação e atualização do servidor multimédia (consulte [Ficheiros órfãos](./ficheiros-orfaos.md)).

### Transferências

A página **Transferências** (`/telechargements`) reúne todos os clientes numa só lista, organizada como a página de um cliente: um cartão de estatísticas no topo com a velocidade de receção e de envio, o espaço livre (com um indicador da capacidade do disco quando o Radarr ou o Sonarr veem o disco da pasta de transferências), o rácio, a VPN e o **Limite de velocidade**, seguido de filtros por cliente (com contagens; ocultos quando só existe um cliente configurado), por estado (incluindo **Ativos**: algo a ser enviado ou recebido) e por categoria, todos com contagens, num painel à esquerda em ecrãs com 1600 px de largura ou mais e como chips nos restantes, e uma ordenação (ativos primeiro, adicionados recentemente, nome, progresso, tamanho, velocidades, conclusão mais próxima), e depois uma tabela (um cartão por elemento no telemóvel) com o nome do lançamento, o estado, o cliente, o progresso, o tamanho, as velocidades, o tempo restante e a data de adição (torrents e SABnzbd; o NZBGet não a fornece), um botão de pausa ou retoma por linha e, para uma transferência obtida pelo Radarr ou pelo Sonarr (torrent ou elemento SABnzbd), um botão que abre a página do lançamento no respetivo indexador num novo separador (o _Info URL_ do Radarr e do Sonarr, também com acesso de **Leitura**). O filtro de estado e a ordenação partem das escolhas do seu **perfil** (filtro de estado dos torrents, ordenação das transferências). Clicar num torrent abre a sua ficha (ficheiros, trackers, peers, ações, eliminação); no telemóvel, abre primeiro um detalhe em ecrã inteiro: nome, progresso em letra grande com o estado, velocidades e tempo restante, o filme ou a série associados (categoria Radarr ou Sonarr), tamanho, seeds e peers, rácio, categoria, data de adição e pasta, com uma barra em baixo para pausar ou retomar, forçar o início (qBittorrent), abrir a ficha completa e eliminar; **Adicionar** (um botão flutuante por cima do dock no telemóvel, com escolha do cliente quando existem vários) e **Limite de velocidade** abrem as mesmas janelas que na página do cliente, para o cliente filtrado ou para um escolhido num menu (**Adicionar** também abrange o SABnzbd e o NZBGet: ligações NZB e ficheiros `.nzb`, com uma categoria); um elemento Usenet abre a sua ficha (estado, tamanhos, progresso, velocidade, tempo restante, motivo da falha) com **Eliminar**; ao adicionar, a pasta de destino é proposta como na interface web do cliente (a sua pasta predefinida, ou a pasta da categoria escolhida). **Pausar tudo** e **Retomar tudo** atuam sobre o cliente filtrado, ou sobre todos os clientes. Cada cliente mantém a sua página, com uma vista para os três clientes torrent e outra para os dois clientes Usenet: contadores por estado, velocidades, lista paginada e filtrada do lado do servidor, seleção múltipla, ações em massa, ficha de detalhe (ficheiros, trackers, peers), adição por ligação ou ficheiro, limites de velocidade. Um torrent associado a um filme ou a uma série tem uma ligação para a respetiva página. O cartão VPN (Gluetun) mostra o IP público e a porta reencaminhada. Em todas as páginas, a entrada **Transferências** do menu lateral mostra a velocidade total de receção de todos os clientes a verde enquanto algo está a ser transferido, enviada pelo fluxo em direto (sem pedidos adicionais).

### Indexadores e legendas

Prowlarr: lista de indexadores com estatísticas, testes, ações em massa, pesquisa manual e obtenção, aplicações e definições. Bazarr: legendas em falta, pesquisa por fornecedor, transferência, histórico.

### Pedidos

Seerr: lista de pedidos com aprovação, recusa, nova tentativa e eliminação; gestão de utilizadores (permissões, quotas, importação); definições do serviço.

### Atividade

Uma só página para o Tautulli, o Tracearr, o Emby, o Jellyfin e o Plex: transmissões ativas (qualidade, transcodificação, largura de banda), histórico e estatísticas recalculados a partir de todas as fontes, uma reprodução vista por várias fontes contada uma só vez, filtro por servidor; depois, os separadores próprios de cada aplicação (o seu progresso de visualização, utilizadores, comparação, estatísticas detalhadas do Tautulli). Consulte [Atividade](./atividade.md).

### Descobrir, calendário e pesquisa

- **Descobrir** (TMDB): secções temáticas, filtros, detalhes, coleções, pessoas e, para cada título, o seu estado nas suas bibliotecas. **Lista para ver** partilhada com notas.
- **Calendário**: estreias de filmes e datas de emissão de episódios de todas as instâncias, vistas por mês, por semana e em lista, e um feed iCal para importar num calendário.
- **Pesquisa global** (`Ctrl+K`): primeiro as suas bibliotecas de filmes, séries, música e livros, tolerante a erros de escrita, com filtros por tipo, estado e ano, e depois o TMDB, com histórico de pesquisas.

### Definições

Apenas para administradores: ligação e teste dos serviços, instâncias Radarr/Sonarr, preferências de apresentação (página inicial, formatos, fuso horário), disposição do painel, idiomas dos serviços, exportação e importação da configuração. Detalhes: [Definições](./definicoes.md).

## Percursos típicos

**Adicionar um filme pedido.** Chega um pedido ao Seerr → aparece nos _Pedidos pendentes_ do painel → o administrador aprova-o → o Seerr passa-o ao Radarr → a transferência aparece na _fila_ e na vista do cliente → depois de importado, o filme junta-se a _Adicionados recentemente_ e à biblioteca.

**Substituir um mau lançamento.** Página do filme → _Pesquisa interativa_ → escolher um lançamento (qualidade, tamanho, indexador, pontuação) → _Obter_ → acompanhá-lo na fila; o lançamento anterior pode ser adicionado à lista de bloqueio.

**Diagnosticar uma falha.** O ícone de estado fica laranja → o menu indica o serviço inacessível → a respetiva página mostra um banner com a causa (tempo esgotado, credenciais recusadas…) e um botão _Tentar novamente_; o teste de ligação nas definições dá o diagnóstico completo.

## Regras de funcionamento

- **Configuração inicial**: enquanto não existir o primeiro administrador, todas as páginas levam ao assistente. Depois de criada a conta, o assistente guia o administrador na ligação dos serviços e nas primeiras preferências, e os seus primeiros passos fecham-se definitivamente.
- **Início de sessão**: 5 falhas em 15 minutos bloqueiam o início de sessão para essa conta e esse endereço IP até ao fim do intervalo; após 10 tentativas numa conta, venham de onde vierem, cada tentativa espera um prazo que duplica, exceto a partir dos endereços onde a conta iniciou sessão recentemente. Uma sessão dura 7 dias após a última visita.
- **Palavra-passe**: pelo menos 8 caracteres. Não há reposição por e-mail: uma ferramenta de linha de comandos trata disso e termina todas as sessões da conta.
- **Segredos**: uma chave de API ou palavra-passe guardada nunca é devolvida ao navegador; um campo deixado vazio mantém o valor existente.
- **Endereços dos serviços**: os esquemas que não sejam `http`/`https` e os endereços link-local (metadados da cloud) são recusados; os endereços da rede local são aceites.
- **Serviços indisponíveis**: um serviço não configurado ou desativado desaparece do menu e a sua página remete para as definições; um serviço inacessível mostra um banner sem bloquear o resto da aplicação.
- **Alterações**: qualquer ação que altere um estado (adicionar, eliminar, aprovar…) exige uma sessão válida e um token anti-CSRF.
- **Dados**: o Hubarr só guarda a sua própria configuração, as contas e a lista para ver, além de uma cópia dos históricos de reprodução do Plex, do Tautulli e do Tracearr (365 dias), para que só as reproduções recentes sejam pedidas de novo. As bibliotecas, as filas e os restantes históricos ficam nos serviços e são lidos (com uma cache curta) em cada visita.

## Idiomas, tema e acessibilidade

A interface está disponível em **inglês**, **francês**, **espanhol**, **alemão**, **italiano** e **português europeu**. O Hubarr tem um único tema, escuro por predefinição, com uma variante clara: **Definições → Apresentação** (administradores) propõe **Claro**, **Escuro** ou **Automático** (segue o sistema), o botão claro/escuro no fundo do menu lateral (a página **Mais** no telemóvel) alterna entre eles, e a escolha é memorizada por cada navegador. Cada serviço é identificado por um pequeno quadrado colorido junto ao seu nome. A interface usa Sora para os títulos e DM Sans para o texto e os números, com JetBrains Mono apenas para o código (registos, caminhos), todos servidos pelo próprio Hubarr. A interface pode ser utilizada com o teclado e respeita as relações de contraste recomendadas.

## Origem

O Hubarr inspira-se no [Prismarr](https://github.com/Shoshuo/Prismarr), do qual reutiliza e adapta alguns elementos. É distribuído sob a licença AGPL-3.0-or-later; consulte o ficheiro `NOTICE.md` do repositório.

Em que difere o Hubarr do Prismarr e do StreamForge, outro projeto do mesmo tipo: consulte a [comparação](./comparacao.md).
