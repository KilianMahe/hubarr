# Descobrir e lista para ver

Descobrir (`/decouverte`, o separador **Descobrir** de [**Início**](./primeiro-arranque.md#inicio)) percorre o catálogo do [TMDB](https://www.themoviedb.org/) e mostra, em cada póster, se o título já está numa das suas bibliotecas: um ponto e uma etiqueta no fundo do póster (na biblioteca, em falta, anunciado, nos cinemas, parcial, não monitorizado ou **Fora da biblioteca**). Por baixo do póster aparecem o título e, depois, o ano e a classificação TMDB.

## Configurar o TMDB

1. Crie uma chave de API gratuita em [themoviedb.org](https://www.themoviedb.org/settings/api).
2. No Hubarr, abra **Definições → Serviços → TMDb**, cole a chave, clique em **Testar** e guarde.
3. O idioma dos títulos e das sinopses define-se em **Definições → Idiomas**.

## Início e pesquisa

Por baixo do campo de pesquisa, quatro chips dividem o início de Descobrir; só são carregadas as filas do chip apresentado. O chip é mantido no endereço (`/decouverte?onglet=tendances`), por isso pode ser guardado como marcador e sobrevive a um recarregamento. Sem chip, abre **Para si**, ou **Em destaque** quando Para si ainda não tem nada para mostrar.

- **Para si**:
  - **Recomendado para si**, em primeiro lugar: recomendações TMDB dos últimos 20 títulos que viu, em todas as fontes ligadas à sua conta: Tracearr (ver [Tracearr](./tracearr.md#visto)) e Plex, Emby ou Jellyfin quando pode abrir o seu separador **O meu Plex / O meu Emby / O meu Jellyfin**. Uma série conta uma vez, seja qual for o número de episódios que viu. Os títulos recomendados por vários deles aparecem primeiro e, depois, os mais populares; os títulos que já viu são excluídos, os que estão numa biblioteca ficam, assinalados, porque ter um título não significa tê-lo visto. Passar o ponteiro sobre um póster indica porque é proposto (**Porque viu …**). A fila mostra os primeiros 20; **Ver tudo** abre a página [Recomendado para si](#recomendado-para-si). A lista é calculada quando a abre e mantida durante 3 horas para a sua conta; o estado na biblioteca de cada título está sempre atualizado. A mesma lista é o widget **Recomendado para si** do [painel](./painel.md#widgets-adicionais).
  - **A partir da sua biblioteca**: recomendações com base nas suas últimas adições.
  - **Para “pasta”**: uma fila por pasta raiz de cada instância do Radarr e do Sonarr, por exemplo **Para “Crianças”**, com a instância em subtítulo (“Pasta de filmes”). Reúne as recomendações TMDB dos títulos adicionados mais recentemente a essa pasta (até 20), coloca primeiro os recomendados por vários deles e exclui os títulos que já estão numa biblioteca. As filas são calculadas em segundo plano e atualizadas a cada 6 horas; um título que adicionar desaparece delas de imediato.
  - **Vistos recentemente** (guardados no navegador).
- **Em destaque**: o **N.º 1 em destaque esta semana** num bloco compacto (póster, título, tipo, ano, classificação, sinopse), com **Adicionar ao [instância]**: a seta ao lado lista as suas instâncias do Radarr (ou do Sonarr), com a predefinida assinalada, e a janela de adição abre-se na instância escolhida; **Adicionar à lista para ver** fica ao lado. Seguem-se os destaques desta semana, os filmes e as séries populares, as próximas estreias nos cinemas e as séries em exibição.
- **Mais bem avaliados**: filmes e séries mais bem avaliados.
- **Por ano**: **Populares em [ano]**, os filmes ou séries mais populares de um ano, escolhido no seletor da fila (ano atual por predefinição), com os títulos que já estão numa biblioteca assinalados.

Cada póster mostra o seu estado na biblioteca; um título pedido no Seerr e ainda não presente numa biblioteca mostra **Pedido** (os pedidos do Seerr são lidos no máximo uma vez por minuto, e de imediato após uma ação no Seerr feita a partir do Hubarr). **Ver tudo**, no fim de uma fila Em destaque ou Mais bem avaliados, abre a lista TMDB completa em grelha (`/decouverte/section/popular-movies`…), com **Carregar mais**.

Durante uma pesquisa, os resultados substituem os chips.

Num computador, os pósteres alinham-se na mesma grelha em todo o Descobrir (oito por fila num ecrã de 1920 px, seis a 1440 px); uma fila com **Ver tudo →** limita-se a uma linha, ficando o resto na sua página. No telemóvel, as filas deslocam-se lateralmente até às margens do ecrã. As filas não têm barra de deslocamento: setas nas suas extremidades deslocam-nas, num computador como no telemóvel, e cada seta desaparece no fim da fila; num ecrã tátil, uma fila também pode ser deslizada.

- **Pesquisa** (tecla `/`) ordena os resultados por relevância: título exato, título que começa pela consulta, popularidade; um ano introduzido ("dune 1984") escolhe a versão certa. Corrige erros de escrita ("interstelar" → _Interstellar_) e propõe "Queria dizer…" quando encontra pouco; **Pesquisar antes** volta à consulta exata. Uma pessoa conhecida aparece primeiro quando escreve o seu nome.
- Filtros: tipo (todos, filmes, séries ou **Anime**), género, classificação mínima e ordenação, ao lado do campo de pesquisa; no telemóvel, o botão de filtros abre-os num painel inferior, com um distintivo que conta os filtros ativos. Sem texto, os filtros percorrem o catálogo ("Carregar mais").
- **Ocultar o que já tenho** não é um filtro de pesquisa: mantém a vista atual (chip do início ou resultados) e apenas retira os títulos que já estão numa biblioteca.

## Página do título

Um póster abre a página do título: sinopse, elenco, equipa técnica, temporadas, plataformas de streaming, classificação, críticas, galeria e títulos semelhantes. O seu endereço (`/decouverte?detail=movie/603`) pode ser partilhado. O trailer abre no YouTube. Tal como a página de um filme, mostra o estado na biblioteca como distintivo na sua faixa, o tipo, a classificação, a classificação etária e os géneros numa linha, a ação principal (**Adicionar ao Radarr**, **Pedir** ou **Ver em Filmes**) como botão preenchido e as outras com contorno, as suas secções como cartões arredondados e os títulos semelhantes como uma fila de pósteres.

## Recomendado para si

`/decouverte/recommandations` (**Ver tudo** na fila de Descobrir ou no widget do painel) mostra todas as suas recomendações pessoais, até 100, numa grelha, com o número de títulos mantidos. Filtros, numa linha por cima da grelha (no telemóvel, no painel **Filtros**, com o número de filtros ativos no seu botão):

- **Tipo**: todos, filmes ou séries;
- **Género**: apenas os géneros dos títulos recomendados;
- **Ano**: uma década (“Anos 2020”) ou um único ano, entre os das recomendações;
- **Com base em**: um dos títulos que viu, para manter apenas o que ele recomenda;
- **Classificação**: classificação TMDB mínima;
- **Ordenar**: **Mais relevantes** (os títulos recomendados pelo maior número de títulos vistos primeiro e, depois, os mais populares: a ordem da fila), **Mais populares**, **Mais bem avaliados** ou **Mais recentes**;
- **Ocultar o que já tenho**: exclui os títulos que já estão numa biblioteca.

**Repor** limpa os filtros. Sem nenhuma fonte ligada à sua conta, a página explica como obter recomendações.

## Adição rápida

Os administradores adicionam um título ao Radarr ou ao Sonarr a partir de um póster, de uma página de título, de uma vista rápida ou da pesquisa global: instância de destino (as que já o têm são assinaladas), perfil de qualidade (o da instância é pré-selecionado), pasta raiz e, depois, disponibilidade mínima e pesquisa automática (filme), ou tipo de série, episódios monitorizados, pastas de temporada e pesquisa dos em falta (série).

## Pedir com o Seerr

Quando o [Seerr](./seerr.md) está configurado, uma conta com **Pedido** (ou **Escrita**) no Seerr tem um botão **Pedir** na página de um título que não está em nenhuma biblioteca. A janela mostra em nome de quem o pedido é enviado no Seerr (ver [Utilizador do Seerr para os pedidos](./utilizadores.md#utilizador-seerr-para-pedidos)) e a quota desse utilizador e, depois:

- para um filme, envia o pedido;
- para uma série, lista as temporadas (especiais excluídos): as que já estão disponíveis ou pedidas são mostradas e não podem ser assinaladas, as outras estão assinaladas por predefinição.

Num computador, o póster de um título destes também oferece **Pedir** ao passar o ponteiro quando a conta não o pode adicionar ela própria ao Radarr ou ao Sonarr.

As **Opções** propõem depois o servidor Radarr ou Sonarr do Seerr (servidores 4K excluídos; o predefinido é pré-selecionado e a escolha só aparece quando o Seerr tem vários) e, depois, o seu perfil de qualidade, pasta raiz e etiquetas, preenchidos com as predefinições desse servidor: escolher outro servidor carrega as dele. O Seerr só mantém estas escolhas quando o utilizador do Seerr tem a permissão **Pedidos avançados** (ou **Gerir pedidos**): caso contrário, a janela indica que o Seerr aplica as suas predefinições. Um pedido enviado com a chave de API do Seerr (sem utilizador associado) pode sempre escolher. Uma permissão alterada no Seerr aplica-se da próxima vez que a janela for aberta.

O Seerr decide o resto: o pedido é aprovado de imediato ou fica a aguardar aprovação, consoante as permissões do utilizador do Seerr. Uma quota atingida, um título já pedido ou uma permissão do Seerr em falta são explicados na janela. O póster mostra então **Pedido**.

## Explorador

O TMDB não tem um tipo anime: o Hubarr trata como anime os títulos do género Animação cujo idioma original é o japonês, tal como faz quando define o tipo de uma série como anime antes de a adicionar ao Sonarr.

`/decouverte/explorer` (o separador **Explorador** de Início) filtra o TMDB, a partir de um cartão de filtros (à esquerda num computador), por tipo (filmes, séries, ou **Anime** com uma escolha séries / filmes), géneros, década ou um **ano** preciso (escolher um limpa o outro) e ordenação (populares, mais bem avaliados, mais recentes, bilheteira), em chips que mostram um visto quando selecionados; **Ocultar o que já tenho** retira de imediato dos resultados os títulos que já estão numa biblioteca. Também encontra uma **coleção** ou um **ator** para listar todos os seus títulos.

## Coleções

`/decouverte/collections` (o separador **Coleções** de Início) lista as coleções TMDB (sagas) dos seus filmes: **As suas coleções**, as que contêm mais filmes das suas bibliotecas Radarr, e depois **Coleções em destaque**, as dos filmes em destaque desta semana. Cada póster mostra quantos dos seus filmes tem, como distintivo (**2/3**, a verde quando completa) e por baixo do título (**2 / 3 filmes**); um clique abre a coleção com o estado na biblioteca de cada filme e a adição rápida. A lista é atualizada no máximo a cada hora.

## Temporada de anime

`/decouverte/animes` (separador **Temporada de anime** do início, visível quando a sua conta pode ler uma instância do Sonarr) importa para o Sonarr uma temporada inteira de anime do [AniList](https://anilist.co). Escolha a temporada (**Inverno**: de janeiro a março, **Primavera**: de abril a junho, **Verão**: de julho a setembro, **Outono**: de outubro a dezembro, período indicado sob as temporadas), o ano e, se houver várias, a instância do Sonarr; por predefinição abre a temporada atual, e a escolha fica no endereço. Só são listadas as séries de TV, em quatro grupos:

- **Novas séries**: associadas a uma série do TVDB e ausentes da instância, selecionadas por predefinição. Os ids do TVDB, IMDb e TMDB da tabela de correspondência [anime-lists](https://github.com/Fribb/anime-lists) são apenas indícios: um deles é mantido quando a biblioteca da instância contém essa série, ou quando a série do TVDB indicada tem um título próximo ou uma primeira emissão a no máximo 7 dias da do AniList. Caso contrário, uma pesquisa no Sonarr por título (inglês primeiro, depois sem número de temporada nem subtítulo) mantém um resultado com título idêntico ou próximo e primeira emissão a no máximo 7 dias.
- **A verificar**: sem correspondência segura. A linha indica quantas séries o Sonarr propõe (ou que a pesquisa no Sonarr não encontrou nada ou falhou: tente mais tarde) e fica desmarcada até escolher uma. **Correspondência manual**, sob a linha, abre a janela da escolha: **Propostas pelo Sonarr** lista os candidatos do Sonarr com o cartaz, o ano, o id TVDB e se já estão no Sonarr; abaixo, **Procurar outra série** pesquisa no **Sonarr** ou no **TMDB** (se o TMDB estiver configurado e a sua conta o puder ler), por título (o do AniList, pesquisado no Sonarr assim que a janela abre quando o Sonarr não propôs nada) ou por **identificador TVDB** ou **TMDB**, e mostra também o título original. **Escolher** faz de uma série a escolha da linha (uma série encontrada por pesquisa junta-se às propostas), marca a linha e mantém a janela aberta; a série escolhida fica assinalada como **Escolhida** e **Retirar** anula a escolha. Uma série do TMDB é importada pelo seu id TVDB: a que não o tem é mostrada, mas não pode ser escolhida. **Memorizar**, no fundo da janela, guarda a correspondência: nas pré-visualizações seguintes, o anime é associado diretamente a essa série (linha **Nova** ou **Já no Sonarr**, com o distintivo **Memorizada** e **Esquecer**). **Correspondências memorizadas**, junto aos filtros, lista-as para todas as temporadas e todas as instâncias do Sonarr, e permite esquecer qualquer uma.
- **Já no Sonarr** e **Sequelas** (nova temporada de uma série que talvez já siga): mostradas; as primeiras nunca são importadas. Uma sequela cuja série de origem não está no Sonarr pode ser selecionada (desmarcada por predefinição) para adicionar essa série inteira, com todas as temporadas monitorizadas; se a série de origem for desconhecida, escolha-a entre os candidatos do Sonarr, como numa linha a verificar. **Ocultar o que já está no Sonarr**, junto ao ano, retira da lista o primeiro destes grupos e as sequelas de séries já seguidas (escolha guardada no endereço). Cada sequela indica se a sua série de origem está no Sonarr (**Série seguida** ou **Série ausente do Sonarr**), quando os seus ids são conhecidos. Cada linha tem um botão para copiar o título do anime e uma ligação para a sua página do AniList. Uma série é reconhecida como já presente pelo seu id do TVDB, IMDb ou TMDB, mesmo quando a tabela de correspondências indica um id do TVDB desatualizado.

O cartão **Opções de adição** (à direita num computador) define o perfil de qualidade, a pasta raiz e **Procurar episódios de imediato**; as séries são adicionadas com o tipo anime. **Importar** (na barra flutuante no telemóvel) adiciona de uma vez as linhas selecionadas; depois, um relatório lista cada série importada com o seu resultado (adicionada, já presente ou com falha e o motivo) e uma notificação resume-o. Com acesso de **Leitura** ao Sonarr, a página mostra apenas a pré-visualização.

## Lista para ver

A estrela de um póster (mostrada quando o ponteiro está sobre o póster num computador; no telemóvel, na ficha do título) adiciona o título à **lista para ver**, partilhada por todos os utilizadores. A página `/decouverte/watchlist` (o separador **Lista para ver** de Início) filtra-a (filmes, séries, texto), ordena-a e permite adicionar uma nota e remover um título. Os seus pósteres seguem os de Descobrir: estado na biblioteca como distintivo, tipo, ano e classificação por baixo do título e, depois, a nota e os botões **Nota** e **Remover**.

## Pesquisa global

Para os administradores, a lupa no topo do menu lateral, ao lado do sino (`Ctrl+K`; no telemóvel, a lupa do painel ou da página **Mais**, em ecrã inteiro), pesquisa em todas as suas bibliotecas e, depois, online através do Radarr e do Sonarr, com o estado das legendas quando o Bazarr está ligado. Um resultado abre a sua vista rápida; um título em falta é adicionado em dois cliques. As pesquisas recentes são guardadas no navegador.

A pesquisa nas bibliotecas abrange filmes (Radarr), séries (Sonarr), artistas (Lidarr) e livros (Chaptarr, também encontrados por autor ou série). Ignora acentos e maiúsculas e tolera erros de escrita ("interstelar", "daft punck"), palavras em qualquer ordem e uma palavra ainda a ser escrita. Um título que corresponda bem (mesmo título, ou que começa pela sua consulta) é mostrado primeiro num cartão **Melhor resultado**. Chips por baixo do campo restringem os resultados por **tipo** (Todos, Filmes, Séries, Música, Livros: apenas os serviços que pode ler) e por **estado** (**Disponível**: ficheiros presentes; **Em falta**). Um ano no fim da consulta ("dune 2021") filtra por esse ano e mostra um chip **Ano** que o remove; quando nenhum título desse ano corresponde, o ano conta como parte do título ("blade runner 2049"). Quando nada corresponde, **Queria dizer…** sugere o título mais próximo das suas bibliotecas. Um artista ou um livro abre a sua página.
