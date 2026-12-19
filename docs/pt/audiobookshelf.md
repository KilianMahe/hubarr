# Ligar o Audiobookshelf

O [Audiobookshelf](https://www.audiobookshelf.org/) é um servidor auto-alojado de audiolivros e podcasts. O Hubarr mostra os seus últimos audiolivros e o que está a ouvir na [página inicial](./painel.md), as suas próprias estatísticas de audição na página [Atividade](./atividade.md), e acompanha o seu estado e as suas atualizações na página [Monitorização](./monitorizacao.md). O Hubarr apenas **lê** o Audiobookshelf: nunca altera os seus livros, o seu progresso de audição nem as suas definições. Só são usadas as bibliotecas de **audiolivros**; as de podcasts são ignoradas. É suportado o Audiobookshelf **2.26 e posteriores** (as chaves de API surgiram nessa versão).

## Configurar o serviço

1. No Audiobookshelf, inicie sessão como administrador e abra **Settings → Users** para criar um **utilizador normal** para o Hubarr, sem as permissões **Can Update**, **Can Delete** e **Can Upload**. Pode limitá-lo a algumas bibliotecas: o Hubarr só verá essas.
2. Abra **Settings → API Keys**, adicione uma chave para esse utilizador e confirme que está **ativa**. Copie a chave: o Audiobookshelf só a mostra uma vez.
3. No Hubarr, abra **Definições → Serviços → Audiobookshelf** e introduza o **URL** pelo qual o Hubarr o alcança (por exemplo `http://audiobookshelf:80` quando os dois contentores partilham uma rede Docker, ou `http://host:13378`) e a chave de API.
4. **Testar** verifica a chave; guarde.

O teste avisa, sem recusar a chave, quando ela concede mais do que o Hubarr precisa:

- **permissões de edição**: o utilizador da chave pode editar, eliminar ou enviar livros; o Hubarr nunca o faz, basta um utilizador normal sem estas permissões;
- **chave de administrador**: a chave pertence a um administrador do Audiobookshelf, que tem todos os direitos sobre o servidor.

O acesso concede-se em **Definições → Utilizadores** como para os outros serviços.

## Páginas de livros

O Audiobookshelf tem a sua linha no grupo **Livros** do menu, ao lado do Chaptarr, BookOrbit e Audible, e no seletor do cabeçalho da página (no telemóvel, sob o título). As suas páginas têm quatro separadores:

- **Livros**: os audiolivros das suas bibliotecas, em grelha, mural, lista alargada ou tabela (vista por omissão no perfil, **Preferências de apresentação**). Pesquisa por título, autor, narrador ou série; filtro por estado de audição (**Não iniciados**, **Em curso**, **Terminados**) e por biblioteca; ordenação por data de adição, título, autor, duração ou última audição. A pesquisa e os filtros ficam no endereço.
- **Audição**: os audiolivros que está a ouvir (o último ouvido primeiro, com o progresso), depois o volume seguinte das séries iniciadas.
- **Autores** e **Séries**: pesquisa, ordenação por nome, número de livros ou data de adição, e as mesmas vistas.

A **ficha de um livro** mostra a capa, os autores, a série, o ano, a duração e os narradores, depois o resumo, a sua audição, os capítulos e os detalhes (biblioteca, formatos, ficheiros, tamanho, editora, idioma, ISBN, ASIN, géneros, etiquetas). A **ficha de uma série** lista os seus livros por ordem, a de um **autor** os seus audiolivros.

O Hubarr não altera nada no Audiobookshelf; só são mostrados audiolivros (nem podcasts nem livros só eletrónicos), as capas e os retratos são servidos pelo Hubarr e nenhum caminho de ficheiro do servidor é mostrado.

## Página inicial

Dois widgets, no grupo **Livros** de **Adicionar um widget** (não fazem parte da disposição predefinida):

- **Audiolivros adicionados recentemente**: os 20 últimos audiolivros adicionados às suas bibliotecas, do mais recente para o mais antigo, numa fila de capas com o autor;
- **A ouvir**: os audiolivros que está a ouvir, o último ouvido primeiro, com uma barra de progresso sob cada capa.

O widget **Indicadores** ganha também um mosaico **Audiolivros**: o número de livros das suas bibliotecas de audiolivros e o número de bibliotecas.

Alguns pormenores:

- os widgets e o mosaico seguem o utilizador do Audiobookshelf dono da chave de API: as suas bibliotecas e o seu progresso de audição;
- as bibliotecas de podcasts são ignoradas; um livro sem ficheiro de áudio (só ebook) ou cujos ficheiros faltam no disco é omitido dos widgets;
- as capas são servidas pelo Hubarr, nunca diretamente pelo Audiobookshelf; um livro sem capa mostra um ícone de auscultadores;
- uma capa abre a ficha do livro no Hubarr (ver [Páginas de livros](#paginas-de-livros));
- o Audiobookshelf é lido no máximo uma vez por minuto; **A ouvir** é atualizado a cada minuto enquanto a página está aberta;
- um widget sem nada para mostrar (nenhum livro, nada em curso) oculta-se.

## Estatísticas de audição

O separador **O meu Audiobookshelf** da página [Atividade](./atividade.md) (`/activite/mon-audiobookshelf`) mostra as suas próprias estatísticas de audição, lidas no Audiobookshelf com **a sua chave de API pessoal**. A chave indicada em **Definições → Serviços → Audiobookshelf** continua a ser a dos widgets e das páginas: não é usada aqui.

Para adicionar a sua chave, peça a um administrador do Audiobookshelf que crie uma chave de API para o **seu próprio** utilizador do Audiobookshelf em **Settings → API Keys** (basta um utilizador sem **Can Update**, **Can Delete** e **Can Upload**), cole-a no cartão **Audiobookshelf** do seu **perfil** e clique em **Guardar**. O Hubarr verifica-a primeiro junto do Audiobookshelf: uma chave que o Audiobookshelf recusa não é guardada. O cartão mostra depois o utilizador do Audiobookshelf da chave; a própria chave nunca mais é mostrada. **Remover a chave** apaga-a, e o separador e o widget desaparecem.

O separador mostra primeiro onde está agora:

- seis mosaicos: o tempo de audição de hoje e dos últimos 7 dias (com a evolução face aos 7 dias anteriores), a série atual de dias de audição (com a mais longa dos últimos 12 meses), o número de dias de audição nos últimos 12 meses, os livros terminados (com os livros em curso) e o progresso médio dos livros começados;
- o tempo de audição por dia dos últimos 30 dias;
- **Em curso**: os cinco livros ouvidos mais recentemente, depois todos, com o avanço e a última vez que os ouviu.

Depois, em **No período**, um seletor escolhe os **últimos 12 meses** (por predefinição) ou um dos anos em que ouviu no Audiobookshelf, e os blocos seguintes seguem-no:

- quatro mosaicos de balanço: o tempo de audição (com a evolução face ao período anterior, da mesma duração), os livros terminados no período, os dias de audição sobre os dias do período e a maior série de dias de audição (com o dia em que terminou);
- um calendário do período, um quadrado por dia, tanto mais escuro quanto mais se ouviu nesse dia; ao passar sobre um dia veem-se o seu tempo de audição e o número de sessões;
- **Ritmo de audição**: uma linha por dia da semana e um quadrado por hora, tanto mais escuro quanto mais ouve a essa hora, com o momento de mais audição;
- **Duração das sessões**: a sua sessão típica (metade do seu tempo de audição passou-se em sessões desta duração ou menos), as sessões por duração (menos de 15 min, 15 a 30 min, 30 min a 1 h, 1 h ou mais) e a sessão típica de cada semana;
- **Géneros e autores**: os seis géneros que mais ouve (cada livro conta no seu primeiro género), a sua parte do seu tempo de audição e os seus principais autores.

No fim, **Livros terminados** lista os livros que terminou, agrupados pelo mês em que os terminou, 20 de cada vez (**Mostrar mais** para os seguintes), com a sua duração e o tempo que passou a ouvi-los.

O Hubarr serve as capas com a sua chave. Com acesso de **Leitura** ao Audiobookshelf, um livro abre a sua página no Hubarr.

Um widget **Estatísticas de audição**, no grupo **Livros** de **Adicionar um widget**, mostra a série atual, o tempo de audição dos últimos 7 dias e a audição por dia em 30 dias (só o gráfico num widget de uma linha); a sua ligação abre o separador.

Alguns pormenores:

- o cartão **Audiobookshelf** do perfil é proposto às contas com pelo menos o nível de acesso [**Pessoal**](./utilizadores.md#niveis-de-acesso) no Audiobookshelf; o separador e o widget só aparecem depois de guardada uma chave pessoal. **Pessoal** não dá mais nada: as páginas **Livros** do Audiobookshelf requerem acesso de **Leitura**. Quando é o único separador, a página **Atividade** mostra-o sozinho;
- o Audiobookshelf guarda as suas sessões de audição, mas não tem estatísticas próprias: o Hubarr calcula-as a partir dessas sessões, só de audiolivros (os episódios de podcast ficam de fora), com os dias no fuso horário do Hubarr (`TZ`);
- ao contrário do BookOrbit, o Audiobookshelf não tem objetivo de leitura e não regista onde um livro ficou ao longo do tempo: o separador não tem objetivo nem **Onde param os seus livros**;
- a série atual conta a partir de hoje, ou de ontem enquanto nada tiver sido ouvido hoje;
- o Audiobookshelf é lido no máximo uma vez por minuto;
- sem nenhuma audição nos últimos 12 meses, o separador indica-o em vez de mostrar gráficos vazios.

## Monitorização

O Audiobookshelf aparece na página [Monitorização](./monitorizacao.md): o seu estado (a verificação valida a chave de API), a sua versão e as atualizações publicadas no GitHub.
