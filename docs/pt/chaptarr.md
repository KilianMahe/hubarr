# Ligar o Chaptarr

O Hubarr controla um servidor [Chaptarr](https://github.com/Chaptarr/chaptarr) (API nativa v1) numa página **Livros**: livros e audiolivros numa única biblioteca, páginas de autor e de livro, pesquisa e adição de livros, publicações e fila de transferências.

## Adicionar o serviço

1. No Chaptarr, copie a **chave de API** (_Settings → General → Security_).
2. No Hubarr, abra **Definições → Serviços → Chaptarr** e introduza o **URL** tal como o Hubarr o alcança (por exemplo `http://chaptarr:8789` quando os dois contentores partilham uma rede Docker) e a chave de API.
3. **Testar** verifica a ligação; guarde.

O Chaptarr é um serviço único, não um serviço por instâncias: a página fica em `/livres`, em **Livros** no menu lateral (na página **Mais** no telemóvel). O acesso é concedido em **Definições → Utilizadores** como nos outros serviços: acesso de leitura para consultar, acesso de escrita para monitorizar, pesquisar, adicionar ou eliminar.

::: tip Acesso à rede
O Hubarr contacta o Chaptarr a partir do seu próprio contentor: `localhost` designa o próprio Hubarr. Use o nome do serviço Docker ou o endereço da máquina anfitriã.
:::

## Biblioteca

O Chaptarr mantém uma entrada por formato: o mesmo título pode existir como **livro** (livro digital) e como **audiolivro**, cada um com os seus ficheiros e a sua monitorização. A página **Livros** mostra ambos numa única lista, com um distintivo em cada capa.

- Controlo segmentado **Tipo de multimédia** (**Todos**, **Livros**, **Audiolivros**), com contagens.
- **Filtros** (todos, monitorizados, não monitorizados, em falta, presentes) em pastilhas com contagens.
- **Pesquisa** por título, autor ou série (sem ter em conta os acentos) e **ordenação** por título, autor, data de adição, data de publicação ou tamanho. Os critérios são mantidos no endereço da página.
- **Capas**: por baixo de cada capa, o ponto de estado (presente, em falta, a transferir, brevemente, não monitorizado) e o autor. O **marcador** monitoriza ou deixa de monitorizar o livro sem o abrir.
- **Vistas**: **Grelha**, **Mural** (capas mais pequenas, sem legenda), **Expandido** (uma linha por livro com o autor, o ano, o tamanho, o estado, o tipo de multimédia e o marcador) ou **Tabela** (título, autor, ano, tipo de multimédia, tamanho, estado), a escolher com os botões de ícone depois da ordenação no computador, ou com o botão **Apresentação** no telemóvel. A página abre na vista escolhida no seu **perfil** (**Perfil → Preferências de apresentação**; por omissão a grelha, também no telemóvel); uma vista escolhida na página só vale para a visita atual.
- **Adicionar um livro** (botão no computador, botão flutuante **+** no telemóvel): escolha **Livro** ou **Audiolivro** e pesquise depois no servidor de metadados do Chaptarr por título, autor ou ISBN (pelo menos duas letras). Um exemplar do formato escolhido já presente na biblioteca abre a sua página; outro resultado abre o formulário: pasta raiz, perfil de qualidade e perfil de metadados desse formato, **Monitorizar este livro** e **Pesquisar o livro agora**.

O Chaptarr pode responder a uma adição de várias formas, que o Hubarr mostra tal como são:

- **Adicionado**: a página do novo livro abre-se.
- **Pendente**: o Chaptarr ainda está a preparar os metadados. Não é uma falha: o livro aparece na biblioteca quando estiver pronto.
- **Várias edições possíveis**: o título corresponde a vários exemplares que o Chaptarr já conhece; o Hubarr lista-os (formato, narrador, ficheiros) e abre o que escolher.
- **Recusado**: o servidor de metadados recusa este título (um omnibus, por exemplo). O motivo é mostrado e a adição não é repetida.
- **Servidor de metadados indisponível**: o servidor de metadados do Chaptarr não responde de momento; tente novamente alguns minutos mais tarde.

## Página do livro

Clicar num livro abre a sua página, em `/livres/<id>`: capa, estado, formato, autor (ligação para a sua página, também no trilho de navegação), data de publicação, série, número de páginas ou duração, narrador, tamanho e géneros, depois **Pesquisar este livro**, **Monitorizar** e **Eliminar livro** (com ou sem os seus ficheiros e, opcionalmente, adicionado à lista de exclusão de importação). Segue-se o resumo e depois os ficheiros presentes com o caminho, a qualidade e o tamanho. No telemóvel, uma barra fixa no fundo reúne as ações. Na página de um livro, **Seguir no Audible** acompanha o livro ou a sua série no [Audible](./audible.md#acompanhar-a-partir-do-chaptarr) quando esse serviço está ativado.

## Autores

O separador **Autores** (`/livres/auteurs`) mostra todos os autores com o seu retrato, os livros presentes sobre os livros conhecidos e o seu número de livros; uma caixa de pesquisa filtra a lista. A página de um autor (`/livres/auteurs/<id>`) mostra a biografia, os géneros e as ligações, a monitorização de **cada formato** configurado para o autor (livros, audiolivros), **Pesquisar livros monitorizados**, **Atualizar e analisar** e **Eliminar autor** (todos os seus livros, nos dois formatos), e depois os seus livros do mais recente para o mais antigo, cada um com o formato, o estado, a pesquisa e a monitorização. Na página de um autor, **Seguir no Audible** propõe as séries do autor encontradas no [Audible](./audible.md#acompanhar-a-partir-do-chaptarr).

Os separadores **Autores** e **Séries** oferecem as mesmas vistas que a biblioteca: **Grelha**, **Mural**, **Expandido** (uma linha por autor ou série, com o número de livros, o estado, o tipo de multimédia e os livros presentes) ou **Tabela**, e abrem na vista escolhida para o Chaptarr no seu **perfil**; uma vista escolhida na página só vale para a visita atual.

## Publicações e fila

- **Publicações** (`/livres/sorties`): livros monitorizados publicados nos últimos 14 dias ou previstos nos próximos 90, em dois blocos (**Brevemente** e depois **Recentes**) com a respetiva contagem, um livro por linha (capa, título e estado, depois formato, autor e data). Um livro abre a sua página.
- **Fila** (`/livres/file-attente`): livros em transferência ou em importação, com o progresso, o tempo restante, o cliente, a qualidade, o formato e as mensagens do Chaptarr, lidos de novo a cada 10 segundos. Uma transferência cuja importação aguarda uma confirmação no Chaptarr indica-o. Um livro abre a sua página; o caixote do lixo remove a transferência, opcionalmente do cliente e adicionando o lançamento à lista de bloqueio.

## Administração

Os administradores gerem parte das definições do Chaptarr a partir do Hubarr, com os mesmos ecrãs que para o [Lidarr](lidarr.md#administracao) e para o [Radarr e o Sonarr](administracao-arr.md). Abrem-se a partir de **Definições → Serviços → Chaptarr**, ou a partir da roda dentada no topo da página **Livros**, cujo botão **Voltar a** reconduz então à página.

- **Perfis → Qualidade**: os perfis de qualidade, cada um para um formato (**Livros** ou **Audiolivros**, indicado na coluna **Formato**), com as qualidades permitidas, o limite e as melhorias, e as definições de qualidade (limites de tamanho por qualidade). **Adicionar** pede o formato e parte do modelo que o Chaptarr fornece para ele; o formato de um perfil existente não muda.
- **Perfis → Perfis de metadados**: o que o Chaptarr guarda de um autor: o tipo de perfil (**Geral**, **Livros** ou **Audiolivros**), a popularidade e o número de páginas mínimos, os idiomas aceites (códigos ISO separados por vírgulas, vazio para todos os idiomas), os termos ignorados e as edições a ignorar (sem data de lançamento, ISBN ou ASIN, edições omnibus, partes e coleções, obras secundárias de uma série). Adicione um perfil (a partir do modelo do Chaptarr), edite-o ou elimine-o; o tipo de um perfil existente não muda.
- **Geral → Pastas raiz**: as pastas onde o Chaptarr guarda os livros. Uma pasta raiz do Chaptarr tem um **nome** (por predefinição, a última pasta do caminho), um **tipo** (**Livros**, **Audiolivros** ou **Mista**) e, para cada formato que recebe, o **perfil de qualidade** e o **perfil de metadados** atribuídos aos autores lá adicionados. As bibliotecas Calibre são mostradas com um distintivo **Calibre** e podem ser eliminadas, mas são criadas no Chaptarr.

As outras definições do Chaptarr (indexadores, clientes de transferências, nomes, Calibre, cópias de segurança…) ficam na interface do próprio Chaptarr.

## Noutros pontos do Hubarr

- **[Calendário](./calendario.md)**: as publicações de livros e audiolivros, monitorizados ou não, com o filtro **Livros**; um livro abre a sua página.
- **[Transferências bloqueadas](./transferencias-bloqueadas.md)**: um item da fila do Chaptarr com um aviso durante a transferência aparece em **A tratar** (autor · livro), com **Remover, bloquear e pesquisar**.
- **[Ficheiros órfãos](./ficheiros-orfaos.md#livros-chaptarr)**: as pastas raiz do Chaptarr (não as bibliotecas Calibre) são percorridas à procura de livros digitais e ficheiros de áudio que nenhum autor gere; **Importar…** entrega à sua importação manual os livros que o próprio Chaptarr identifica.
- **[Importação automática](./importacao-automatica.md#livros-chaptarr)**: as transferências bloqueadas na importação na fila do Chaptarr são importadas quando o próprio Chaptarr identifica o livro obtido.

## Resolução de problemas

- **"Unable to reach Chaptarr"**: o URL não é acessível a partir do contentor do Hubarr, ou o Chaptarr está parado. A faixa de aviso da página indica a causa.
- **Sem capa**: o Hubarr mostra as imagens que o Chaptarr guarda na sua cache (_MediaCover_); um livro acabado de adicionar recebe as suas imagens assim que o Chaptarr o tiver atualizado.
- **Biblioteca grande**: a lista fica em cache durante um minuto e é atualizada em segundo plano; uma alteração feita no Hubarr aparece de imediato, uma alteração feita no Chaptarr no prazo de um minuto.
