# Ligar o Sonarr

O Hubarr controla uma ou mais instâncias do [Sonarr](https://sonarr.tv) (v4, API v3): biblioteca de séries, páginas de séries com temporadas e episódios, pesquisas, fila de transferências e páginas de acompanhamento. Estes ecrãs estão reservados aos administradores.

## Adicionar a instância

1. No Sonarr, copie a **chave de API** (_Settings → General → Security_).
2. No Hubarr, abra **Definições → Serviços → Sonarr** e clique em **Adicionar uma instância**.
3. Introduza um **nome** ("Sonarr", "Anime"…), o **URL** pelo qual o Hubarr o alcança (por exemplo `http://sonarr:8989` quando os dois contentores partilham uma rede Docker) e a chave de API.
4. **Testar** verifica a ligação; guarde.
5. Opcional: escolha o **perfil de qualidade predefinido**, proposto sempre que adicionar uma série.

O identificador no URL da instância (slug) aparece nos endereços: `/medias/<slug>/series`. Com várias instâncias, cada uma tem a sua própria linha por baixo de **Séries** no menu lateral, com o seu quadrado de cor. O menu lateral mostra também quantas séries cada instância contém, atualizado a cada cinco minutos a partir da cache da biblioteca.

::: tip Acesso de rede
O Hubarr chama o Sonarr a partir do seu próprio contentor: `localhost` designa o próprio Hubarr. Use o nome do serviço Docker ou o endereço da máquina anfitriã.
:::

## Biblioteca

Num computador, o cabeçalho da página **Séries** mostra o logótipo do Sonarr, **Séries** por cima do nome da instância e, depois, o número de séries, o tamanho da biblioteca, a versão do Sonarr, a pasta raiz (**+N** quando há várias), o seu espaço livre e **Ativo** (ou **Inacessível**, a vermelho); **Adicionar**, um menu **⋮** e as definições da instância ficam à direita. No telemóvel, o título **Séries** apresenta o número de séries, com botões redondos para pesquisar, mudar a vista, abrir o menu **⋮** (que contém também o **Modo de seleção**) e as definições; com várias instâncias, o seletor ao lado de **Séries** (um controlo segmentado no telemóvel) muda de instância na mesma página. A página mostra depois a **fila de transferências**, os **próximos episódios** dos próximos 14 dias (cartão recolhível) e os avisos do Sonarr (problemas de estado, importações bloqueadas). Cada aviso pode ser fechado com a sua cruz: fica oculto neste dispositivo enquanto o seu texto não mudar. Os avisos só são mostrados com acesso de **Escrita** à instância.

- **Chips de estado** (todas, monitorizadas, em curso, terminadas, anime, não monitorizadas, episódios em falta), com as contagens fornecidas pelo Sonarr e o chip selecionado invertido; **Limite de qualidade** fecha a fila e abre essa página da instância. Ficam a seguir ao campo de pesquisa e a **Filtros** num ecrã largo, e numa fila própria em ecrãs mais pequenos e no telemóvel, onde é possível deslocá-los. No telemóvel, o campo de pesquisa abre-se a partir do botão redondo de pesquisa ao lado do título e o botão flutuante **Filtrar · Ordenar** por cima da dock abre os filtros.
- **Pesquisa e filtros**: o género, a cadeia de televisão e a ordenação (incluindo o progresso) ficam num painel aberto por **Filtros** (o seu distintivo conta os filtros ativos). Cada filtro ativo aparece como um chip removível por baixo da barra de ferramentas, com **Limpar tudo**. Os critérios são mantidos no endereço da página.
- **Idioma em falta**: escolha um idioma (o idioma da sua interface aparece primeiro) e **Em falta em** (**Nem áudio nem legendas** por predefinição, **Áudio** ou **Legendas**) para listar as séries com pelo menos um ficheiro de episódio em que esse idioma falta; cada série mostra quantos episódios são afetados (**4 episódios afetados**). O Sonarr só fornece os ficheiros de episódio série a série, por isso o Hubarr analisa-os em segundo plano, quatro séries de cada vez, e guarda o resultado durante uma hora: da primeira vez, uma mensagem indica que a análise está em curso e a lista vai-se preenchendo sozinha. As faixas incorporadas vêm do Sonarr; as legendas externas (`.srt`) vêm do Bazarr quando este cobre a sua única instância do Sonarr; caso contrário, uma nota indica que não são tidas em conta. Os ficheiros que o Sonarr ainda não analisou e, para um critério de áudio, os ficheiros cujo idioma de áudio não está definido são excluídos.
- **Vistas**: grelha, mural de pósteres, lista detalhada, tabela ou prateleiras (em curso, anime, terminadas, brevemente, não monitorizadas). O ponto de um póster mostra o seu estado: completa, em dia, episódios em falta, brevemente ou não monitorizada; a barra mostra o progresso dos episódios. Os pósteres são grandes e arredondados (sete por fila num ecrã de 1920 px, dois no telemóvel), com a barra de progresso sobre um trilho suave. Os botões de ícone antes de **Modo de seleção** (o botão **Apresentação** ao lado do título no telemóvel) mudam de vista. A página abre na vista escolhida no seu **perfil** (por predefinição, grelha num computador e lista detalhada no telemóvel); uma vista escolhida no menu só dura a visita atual.
- **Marcador** num póster: monitorizar ou deixar de monitorizar a série sem a abrir.
- **Adicionar**: pesquise uma série pelo título. Cada resultado oferece **Ver** (a sua página TMDB, ou a sua página no Hubarr quando a série já está no Sonarr) e **Adicionar**, que abre o formulário, em dois grupos: **Biblioteca** (pasta raiz, perfil de qualidade, tipo: padrão, diária, anime) e **Monitorização** (episódios a monitorizar, pastas de temporada, pesquisa dos episódios em falta, etiquetas). O resultado da adição fica visível, com **Ver** para abrir a página da série. **Voltar** regressa aos resultados mantendo a sua pesquisa; a cruz fecha a janela. Antes de escrever, a janela sugere as séries em destaque desta semana (quando o TMDB está configurado): um clique pesquisa o título e abre o seu formulário. O botão **Adicionar** de uma página TMDB aberta com **Ver** também leva ao formulário.
- **Modo de seleção**: editar (monitorização, perfil, tipo, pasta raiz, pastas de temporada), etiquetar, mudar o nome dos ficheiros ou eliminar várias séries de uma vez. No computador, Shift+clique seleciona um intervalo.
- **Ações sobre o filtro**: atualizar as séries filtradas ou pesquisar os episódios em falta das séries filtradas.
- **Atualizar tudo** e **Sincronização RSS**, acompanhados até terminarem.

### Próximos episódios

O separador **Brevemente** (`/medias/<slug>/series/prochains`) lista os episódios dos próximos 14 dias, um bloco por dia (hoje, amanhã e, depois, a data): série, episódio, hora de emissão e estado (disponível, em falta se já foi emitido, brevemente). Um episódio abre a página da sua série.

### Fila de transferências

A fila tem o seu próprio separador, **Fila** (`/medias/<slug>/series/file-attente`); continua também no topo da biblioteca, recolhida. No separador, o nome de uma série abre a sua página e **Atualizar a lista** pede ao Sonarr para voltar a verificar os seus clientes de transferências e, depois, recarrega a fila.

Cada transferência mostra a série e o episódio, o seu progresso, o seu estado e as mensagens do Sonarr. Cada linha oferece:

- **Página do lançamento** (ícone de seta, também com acesso de **Leitura**): abre a página do lançamento no seu indexador, num novo separador, tal como o Sonarr a mostra em _Info URL_; também numa transferência bloqueada. Ausente quando o Sonarr não a conhece (lançamento manual, indexador sem página, histórico apagado);
- **Atualizar e analisar**: o Sonarr recarrega as informações da série e analisa os seus ficheiros no disco;
- **Gerir importação** (ícone de chave inglesa, a laranja numa importação bloqueada, aviso ou erro): a mesma janela que no painel, para corrigir a série, a temporada, os episódios, a qualidade e os idiomas de cada ficheiro antes de uma importação manual, ou para remover a transferência com as opções à sua escolha (ver [Importações bloqueadas](./painel#importacoes-bloqueadas));
- **forçar a transferência** de um elemento adiado e **removê-lo** (é também removido do cliente de transferências).

Não há nenhuma ação sobre a fila inteira: cada transferência é tratada na sua própria linha.

### Importações bloqueadas por um título TBA

O Sonarr não importa um episódio emitido recentemente cujo título ainda é "TBA" (ou está vazio): a transferência fica na fila até a tarefa _Refresh Series_ do próprio Sonarr, a cada 12 horas, obter o título real. A tarefa agendada **Importações do Sonarr bloqueadas por um título TBA** contorna esta espera: em cada execução, o Hubarr percorre a fila de cada instância do Sonarr ativada e inicia **Atualizar e analisar** na série de cada transferência bloqueada por esse motivo; o Sonarr volta então a tentar a importação sozinho. A tarefa está **desativada por predefinição**: um administrador ativa-a e escolhe a sua frequência (a cada hora por predefinição) em **Definições › Tarefas agendadas** (ver [Definições](./definicoes.md#tarefas-agendadas)). Só atua quando existe uma transferência deste tipo e regista as séries atualizadas nos registos.

## Página da série

Clicar numa série abre a sua **página**, em `/medias/<slug>/series/<id>` (os endereços antigos `?open=<id>` continuam a levar até lá). Uma faixa escura com um brilho quente (igual nos temas claro e escuro, sobre a imagem de fundo da série quando existe; um cartão arredondado num computador) contém o botão de voltar, o trilho de navegação (**Séries / ● instância / título**, num computador), o póster (clique nele para o ver em tamanho real e feche-o com a cruz, um clique ou Escape), a pílula de estado (episódios presentes, monitorização), o título, uma linha com a cadeia de televisão, a duração, a classificação etária, os géneros e a ligação ao Plex, uma linha com o estado de emissão, anime e o número de temporadas, os números-chave (classificação, temporadas, tamanho) e, depois, as ações num computador: **Pesquisar em falta**, **Monitorizar**, mudança de nome e atualização como ícone. Seguem-se os separadores, por baixo da faixa, mantidos no endereço (`?onglet=historique`…) e deslizáveis no telemóvel: **Temporadas** (resumo, um cartão de síntese com os episódios transferidos, o tamanho, o número em falta e uma barra de progresso e, depois, um cartão por temporada — distintivo **S1**, número de episódios, monitorização — com os seus episódios em linhas de 56 px cujo distintivo **E12** assume a cor do estado do episódio e, por fim, sugestões), **Ficheiros** (gestão dos ficheiros de toda a série), **Histórico** (uma cronologia: ponto colorido por tipo de evento, episódio, há quanto tempo, qualidade e indexador em monoespaçado, lançamento), **Elenco** (lido do TMDB, mostrado apenas quando o TMDB está configurado) e **Definições** (o formulário de edição e a eliminação). Apenas com acesso de **Leitura**, o separador **Ficheiros** lista os ficheiros como texto, sem seleção, gravação nem eliminação, e o separador **Definições** fica oculto. No telemóvel, uma barra flutuante substitui a dock: **Pesquisar em falta**, a monitorização como botão arredondado (preenchido quando monitorizada) e a atualização, a mudança de nome, os ficheiros e a edição no seu menu **⋮**. A pesquisa interativa, a mudança de nome e os ficheiros ou o histórico de uma temporada abrem-se num painel, a partir de baixo no telemóvel.

- **Pesquisar em falta**: episódios monitorizados já emitidos sem ficheiro; uma temporada totalmente em falta é pesquisada como pacote.
- **Temporadas e episódios**: a temporada mais recente está aberta e, dentro de cada temporada, o episódio mais recente aparece primeiro. Cada temporada mostra os episódios presentes e o progresso, com a monitorização e a pesquisa à mão; a pesquisa interativa, a gestão de ficheiros, a mudança de nome e o histórico estão no seu menu **⋮**. O número de cada episódio assume a cor do seu estado: transferido (verde), em transferência ou a aguardar importação, com o seu progresso (na fila do Sonarr, cor de destaque), em falta (laranja), brevemente (azul), não monitorizado (cinzento). Para cada episódio: monitorização (Shift+clique para um intervalo), qualidade, pontuação, pesquisa, pesquisa interativa e eliminação do ficheiro. Clicar no título de um episódio abre os seus **detalhes**: data de emissão, estado, sinopse e, quando transferido, o caminho completo do ficheiro (com um botão para copiar), qualidade, vídeo, áudio, idiomas, legendas, tamanho, grupo de lançamento, formatos personalizados, data de adição e **Lançamento**, uma ligação para a página do lançamento no indexador (lida do histórico do episódio).
- **Pesquisa interativa** de um episódio ou de uma temporada: lançamentos dos mais relevantes para os menos (os aceites e, depois, segundo a classificação do próprio Sonarr), ordenáveis por coluna, com a temporada ou os episódios que abrangem e a numeração TVDB quando difere.
- **Mudar o nome dos ficheiros**: nomes atuais e novos, a assinalar.
- **Gerir ficheiros**: temporada e episódio (reatribuir um ficheiro), qualidade, idiomas, grupo, tipo de lançamento e sinalizadores do indexador, editáveis linha a linha ou para uma seleção; no telemóvel, cada ficheiro é um cartão com os seus campos por baixo dos nomes das colunas.
- **Editar**: monitorização, novas temporadas, pastas de temporada, perfil, tipo, caminho (com um explorador das pastas do servidor Sonarr) e etiquetas.
- **Histórico**, **atualizar e analisar**, **eliminar** (com ou sem ficheiros).
- **Recomendações** e **Semelhantes** (quando o TMDB está configurado): duas filas de séries do TMDB, com as que já estão numa biblioteca assinaladas. Uma série que já tem abre a sua página no Hubarr; outra abre a sua página TMDB, a partir da qual a pode adicionar.

## Páginas da instância

Num computador, os separadores no topo de cada página levam às outras páginas. No telemóvel, um controlo segmentado por baixo do título dá acesso a **Séries**, **Brevemente**, **Fila** e **Servidor** (em falta, histórico, outras páginas e comandos da instância), e o botão flutuante **+** adiciona uma série.

| Página            | Conteúdo                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Histórico         | Eventos do Sonarr (obtidos, importados, eliminados, com nome alterado, falhados)                      |
| Lista de bloqueio | Lançamentos bloqueados, remoção individual ou em massa                                                |
| Em falta          | Episódios monitorizados sem ficheiro, com o póster da série; pesquisa um a um ou de todos os em falta |
| Limite            | Episódios abaixo do limite de qualidade do seu perfil, com o póster da série e a qualidade atual      |
| Sistema           | Versão, estado, espaço em disco, clientes de transferências, indexadores, registos recentes           |

O histórico e a lista de bloqueio mostram primeiro as entradas mais recentes; clicar num cabeçalho (data, série e, na lista de bloqueio, origem) ordena por essa coluna, um segundo clique inverte a ordem e o campo de pesquisa filtra pelo título da série. O limite pode ser filtrado pelo título da série e pelo perfil de qualidade. Estes critérios ficam no endereço da página.

Cada página tem o seu título e a sua contagem à esquerda e o seu campo de pesquisa e ações à direita. As páginas Em falta e Limite listam um episódio por linha num cartão arredondado (póster, série e, depois, código do episódio, título, data de emissão e qualidade). O histórico e a lista de bloqueio são tabelas num computador e uma entrada por linha no telemóvel, sem deslocação lateral.

## Resolução de problemas

- **"Não foi possível contactar o Sonarr"**: o URL não é alcançável a partir do contentor do Hubarr, ou o Sonarr está parado. A faixa da página indica a causa; **Tentar novamente** volta a executar a verificação.
- **Adição recusada**: a mensagem do Sonarr é mostrada tal como está (série já adicionada, pasta não encontrada…).
- **Importação impossível**: **Gerir importação** lista os motivos do Sonarr para cada ficheiro (episódio não reconhecido, ficheiro já presente…); corrija a série, a temporada ou os episódios do ficheiro, ou mude-lhe o nome, e importe novamente.
- **Biblioteca grande**: a lista é guardada em cache e atualizada em segundo plano; uma alteração feita no Hubarr aparece de imediato, uma alteração feita no Sonarr em menos de um minuto.

## Administração

As definições da instância (qualidade, indexadores, clientes, nomenclatura, cópias de segurança…) abrem-se a partir de **Definições → Serviços → Sonarr**, ícone **Definições** da instância: ver [Administração do Radarr e do Sonarr](./administracao-arr.md).
