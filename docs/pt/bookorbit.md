# Ligar o BookOrbit

O [BookOrbit](https://github.com/bookorbit/bookorbit) é um servidor de leitura auto-alojado para ebooks e audiolivros. O Hubarr lê-o para percorrer as suas bibliotecas nas suas páginas de **Livros**, para mostrar os seus livros mais recentes e as suas leituras em curso na [página inicial](./painel.md), e acompanha o seu estado e as suas atualizações na página [Monitorização](./monitorizacao.md). A sua página em **Pedidos** lista os pedidos de livros dos seus utilizadores do BookOrbit e permite aprová-los ou recusá-los: é a única alteração que o Hubarr faz no BookOrbit. É suportado o BookOrbit **3.12 e posteriores**. Com a sua própria chave de API pessoal, cada conta vê as suas estatísticas de leitura no separador **O meu BookOrbit** da página [Atividade](./atividade.md#uma-pagina-dados-combinados).

## Configurar o serviço

1. No BookOrbit, crie uma **chave de API** (começa por `bok_`). Basta uma chave **só de leitura**, que pode ser limitada a algumas bibliotecas: o Hubarr vê então apenas essas. Para os [pedidos de livros](#pedidos-de-livros), dê à chave a permissão **Manage book requests**; para aprovar e recusar pedidos a partir do Hubarr, a chave tem também de ser **de leitura e escrita**.
2. No Hubarr, abra **Definições → Serviços → BookOrbit** e introduza o **URL** tal como o Hubarr o alcança (por exemplo `http://bookorbit:3000` quando os dois contentores partilham uma rede Docker) e a chave de API.
3. **Testar** verifica a chave; guarde.

O teste avisa, sem recusar a chave, quando esta concede mais direitos do que o necessário:

- **acesso de escrita**: a chave pode alterar o seu progresso de leitura e os seus livros, mas não gerir os pedidos de livros, a única escrita do Hubarr; basta uma chave só de leitura;
- **chave de administrador**: a chave abre a administração do BookOrbit.

O acesso é concedido em **Definições → Utilizadores** como nos outros serviços: **Leitura** mostra as páginas, os widgets e o mosaico do BookOrbit, bem como os pedidos de livros; **Escrita** permite ainda aprovar e recusar os pedidos.

## Página inicial

Dois widgets, no grupo **Livros** de **Adicionar um widget** (não fazem parte da disposição predefinida):

- **Livros recentes**: os 20 últimos livros adicionados ao BookOrbit, do mais recente para o mais antigo, numa fila de capas com o autor e o formato (ebook ou audiolivro);
- **A ler agora**: os ebooks que está a ler e os audiolivros que está a ouvir, o último lido primeiro, com uma barra de progresso sob cada capa.

O widget **Indicadores** ganha também um mosaico **Livros**: o número de livros das suas bibliotecas, repartido entre ebooks e audiolivros. Um livro conta como audiolivro quando o seu ficheiro principal é um ficheiro de áudio (M4B, MP3, M4A, Opus, Ogg, FLAC).

Alguns pormenores:

- os widgets e o mosaico seguem o utilizador do BookOrbit dono da chave de API: as suas bibliotecas e as suas leituras;
- um livro cujos ficheiros desapareceram do disco é omitido;
- as capas são servidas pelo Hubarr, nunca diretamente pelo BookOrbit; um livro sem capa mostra um ícone de livro ou de auscultadores;
- uma capa abre a página BookOrbit do livro;
- o BookOrbit é lido no máximo uma vez por minuto; **A ler agora** é atualizado a cada minuto enquanto a página está aberta;
- um widget sem nada para mostrar (nenhum livro, nenhuma leitura em curso) oculta-se.

## Páginas do BookOrbit

No menu, **Livros** funciona como as instâncias do Radarr: com o [Chaptarr](./chaptarr.md) também mostrado, é um grupo com uma linha **Chaptarr** e uma linha **BookOrbit**; com apenas um dos dois, **Livros** abre-o diretamente. Nas páginas do BookOrbit (`/livres/bookorbit`), um seletor ao lado de **Livros** no cabeçalho muda para o Chaptarr; no telemóvel, o título é **Livros** e o seletor fica por baixo.

O BookOrbit tem quatro separadores (no telemóvel, na fila de separadores sob o título):

- **Livros** (`/livres/bookorbit`): as suas bibliotecas do BookOrbit, 48 livros por página, com um campo de pesquisa (título ou autor; no topo do ecrã no telemóvel), o **estado de leitura** (**Todos**, **Não lidos**, **Em curso**, **Para ler**, **Terminados**), o **tipo de multimédia** (**Todos**, **Livros** para os ebooks, **Audiolivros**), a **biblioteca** quando o BookOrbit tem várias, e a **ordenação** (**Adicionados recentemente**, **Título**, **Autor**, **Última leitura**). Quatro vistas: **Grelha**, **Mural** (capas mais pequenas, sem legenda), **Expandido** (uma linha por livro com os autores, o ano, a série e o número, o tipo de multimédia, o estado de leitura e o progresso) ou **Tabela**; o separador abre na vista escolhida no seu **perfil** (**Perfil → Preferências de apresentação**; por omissão a grelha, também no telemóvel), e uma vista escolhida na página só vale para a visita atual;
- **Leitura** (`/livres/bookorbit/lecture`): três prateleiras, **A ler** (com o progresso sob cada capa), **Seguinte da série** e **Para ler**;
- **Autores** (`/livres/bookorbit/auteurs`): todos os autores, com o retrato quando o BookOrbit tem um (senão a capa de um dos seus livros) e o número de livros;
- **Séries** (`/livres/bookorbit/series`): todas as séries, com os autores, o número de livros e quantos já leu.

**Autores** e **Séries** têm um campo de pesquisa e três ordenações: **Nome**, **Mais livros**, **Adicionados recentemente**. Os critérios de cada separador ficam no endereço: uma lista filtrada pode ser guardada nos marcadores ou partilhada. Os dois separadores oferecem as mesmas vistas que o separador **Livros** (**Grelha**, **Mural**, **Expandido**, **Tabela**) e abrem na vista escolhida para o BookOrbit no seu **perfil**.

Um livro abre a sua página (`/livres/bookorbit/<id>`): capa, autores, série e número do volume, ano, duração (audiolivros) ou páginas, narradores, depois a descrição, um cartão **Leitura** (progresso, datas de início e de fim) e um cartão **Informações** (biblioteca, formatos, ficheiros, tamanho, editora, idioma, ISBN, géneros, etiquetas, data de adição). A série abre a sua página (`/livres/bookorbit/series/<id>`) com os livros pela ordem da série e quantos já leu; um autor abre a sua (`/livres/bookorbit/auteurs/<id>`) com o retrato, a apresentação e os livros (até 100 livros por página).

Fora os pedidos, o Hubarr só lê o BookOrbit: ler, alterar o progresso ou um estado continua a fazer-se no BookOrbit. Os caminhos dos ficheiros no servidor do BookOrbit nunca são mostrados.

## Pedidos de livros

No menu, **Pedidos** funciona como **Livros**: com o [Seerr](./seerr.md) também mostrado, é um grupo com uma linha **Seerr** e uma linha **BookOrbit**; com apenas um dos dois, **Pedidos** abre-o diretamente. A página de pedidos do BookOrbit (`/demandes/bookorbit`) tem o título **Pedidos**, com o BookOrbit e o número de pedidos por tratar sob o título, como os pedidos do Seerr; quando ambos são mostrados, um seletor alterna aí entre o Seerr e o BookOrbit (no telemóvel, sob o título).

A página mostra a fila de aprovação do BookOrbit em quatro secções, cada uma com o seu número de pedidos: **Por tratar** (pedidos pendentes, o mais antigo primeiro, pedidos aprovados ainda não pesquisados e pedidos que falharam ou que é preciso verificar no BookOrbit), **Em curso** (pesquisa, transferência com o seu progresso, importação), **Disponíveis** e **Fechados** (recusados ou cancelados); as três últimas mostram o mais recente primeiro. Um campo de pesquisa (título ou autor; no topo do ecrã no telemóvel) e o **tipo de multimédia** (**Todos**, **Livros**, **Audiolivros**) restringem a lista, 20 pedidos por página.

Cada pedido mostra o título, os autores, a série, o ano, o formato, quem o fez e quando, e a nota do requerente. Um pedido que chegou à sua biblioteca abre a página do livro.

Para um pedido pendente, uma conta com acesso de **Escrita** ao BookOrbit dispõe de:

- um seletor de **Biblioteca**, definido para a biblioteca escolhida pelo requerente (ou para a sua única biblioteca); deixado vazio, o BookOrbit usa o seu destino predefinido, e pede para escolher uma biblioteca se não tiver nenhum;
- **Aprovar**: o BookOrbit pesquisa então o livro e transfere-o para essa biblioteca;
- **Recusar**: uma janela de confirmação aceita uma nota opcional, mostrada ao requerente no BookOrbit.

Cada decisão fica registada no [registo de atividade](./definicoes.md#registo-de-atividade). Os pedidos só são criados no BookOrbit.

A página precisa de uma chave de API com a permissão **Manage book requests**: sem ela, a página explica como corrigir a chave. Com uma chave só de leitura, os pedidos são listados mas as decisões ficam no BookOrbit, o que a página indica acima da lista. As capas vêm apenas da sua biblioteca: um pedido cujo livro ainda não está no BookOrbit mostra um ícone, nunca uma imagem de outro site.

Dois eventos de [notificação](./notificacoes.md), desativados por predefinição, acompanham os pedidos, verificados a cada 2 minutos: **Novo pedido de livro (BookOrbit)** para cada novo pedido pendente (enviado às contas com acesso de **Escrita** ao BookOrbit para as notificações do navegador), e **Livro pedido disponível (BookOrbit)** quando um pedido chega à sua biblioteca. Clicar neles abre a página de pedidos do BookOrbit.

## Estatísticas de leitura

O separador **O meu BookOrbit** da página [Atividade](./atividade.md) (`/activite/mon-bookorbit`) mostra as suas próprias estatísticas de leitura e de audição, lidas no BookOrbit com **a sua chave de API pessoal**, nas bibliotecas dessa chave. A chave indicada em **Definições → Serviços → BookOrbit** continua a ser a dos widgets, das páginas e dos pedidos: não é usada aqui.

Para adicionar a sua chave, crie uma chave de API no BookOrbit com sessão iniciada na **sua própria** conta do BookOrbit (basta uma chave **só de leitura**), cole-a no cartão **BookOrbit** do seu **perfil** e clique em **Guardar**. O Hubarr verifica-a primeiro junto do BookOrbit: uma chave que o BookOrbit recusa não é guardada. O cartão mostra depois a conta do BookOrbit da chave; a própria chave nunca mais é mostrada. **Remover a chave** apaga-a, e o separador e o widget desaparecem.

O separador mostra:

- seis mosaicos: o tempo de leitura de hoje e dos últimos 7 dias (com a evolução face aos 7 dias anteriores), a série atual de dias de leitura (com a mais longa do ano), o número de dias de leitura no ano, os livros terminados (com os livros em curso) e o progresso médio dos livros abertos;
- o tempo de leitura por dia dos últimos 30 dias;
- um mapa de calor do ano, um quadrado por dia, tanto mais escuro quanto mais se leu nesse dia; ao passar sobre um dia veem-se o seu tempo de leitura e o número de sessões.

Um widget **Estatísticas de leitura**, no grupo **Livros** de **Adicionar um widget**, mostra a série atual, o tempo de leitura dos últimos 7 dias e a leitura por dia em 30 dias (só o gráfico num widget de uma linha); a sua ligação abre o separador.

Alguns pormenores:

- o cartão **BookOrbit** do perfil é proposto às contas com pelo menos o nível de acesso [**Pessoal**](./utilizadores.md#niveis-de-acesso) no BookOrbit; o separador e o widget só aparecem depois de guardada uma chave pessoal. **Pessoal** não dá mais nada: as páginas **Livros** e **Pedidos** do BookOrbit requerem acesso de **Leitura**. Quando é o único separador, a página **Atividade** mostra-o sozinho;
- os dias seguem o calendário do BookOrbit; a série atual conta a partir de hoje, ou de ontem enquanto nada tiver sido lido hoje;
- o BookOrbit é lido no máximo uma vez por minuto;
- sem nenhuma leitura no ano, o separador indica-o em vez de mostrar gráficos vazios.

## Monitorização

O BookOrbit aparece na página [Monitorização](./monitorizacao.md): o seu estado (a verificação valida a chave de API), a sua versão e as atualizações publicadas no GitHub.
