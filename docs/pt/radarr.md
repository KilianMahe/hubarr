# Ligar o Radarr

O Hubarr gere uma ou várias instâncias do [Radarr](https://radarr.video) (v4 ou v5, API v3): biblioteca de filmes, páginas de filme, pesquisas, fila de transferências e páginas de acompanhamento. Estes ecrãs estão reservados aos administradores.

## Adicionar a instância

1. No Radarr, copie a **chave de API** (_Settings → General → Security_).
2. No Hubarr, abra **Definições → Serviços → Radarr** e clique em **Adicionar instância**.
3. Preencha um **nome** ("Radarr", "Radarr 4K"…), o **URL** tal como o Hubarr o alcança (por exemplo `http://radarr:7878` quando os dois contentores partilham uma rede Docker) e a chave de API.
4. **Testar** verifica a ligação; guarde.
5. Opcional: escolha o **perfil de qualidade predefinido**, proposto sempre que adicionar um filme.

O identificador da instância no URL (slug) aparece nos endereços: `/medias/<slug>/films`. Com várias instâncias, cada uma tem a sua linha em **Filmes** no menu lateral, com o seu quadrado colorido. O menu lateral mostra também quantos filmes tem cada instância, atualizado a cada cinco minutos a partir da cache da biblioteca (sem chamada adicional enquanto a lista estiver atualizada).

::: tip Acesso à rede
O Hubarr consulta o Radarr a partir do seu próprio contentor: `localhost` designa o próprio Hubarr. Use o nome do serviço Docker ou o endereço do host. Os endereços da sua rede local são aceites.
:::

## Biblioteca

Num computador, o cabeçalho da página **Filmes** mostra o logótipo do Radarr, **Filmes** por cima do nome da instância, e depois o número de filmes, o tamanho da biblioteca, a versão do Radarr, a pasta raiz (**+N** quando existem várias), o seu espaço livre e **Ativo** (ou **Inacessível**, a vermelho); **Adicionar**, um menu **⋮** (atualizar tudo, sincronização RSS) e as definições da instância ficam à direita. No telemóvel, o título **Filmes** apresenta o número de filmes, com botões redondos para pesquisar, mudar a vista, abrir o menu **⋮** (que também contém o **Modo de seleção**) e as definições. Com várias instâncias, o seletor junto a **Filmes** (um controlo segmentado no telemóvel) muda de instância na mesma página. A página mostra depois a **fila de transferências** (recolhível, atualizada a cada dois segundos) e os avisos do Radarr (nenhum indexador ativo, problemas de estado, importações bloqueadas). Cada aviso pode ser fechado com a sua cruz: fica oculto neste dispositivo enquanto o seu texto não mudar. Os avisos só são apresentados com acesso de **Escrita** à instância.

- **Chips de estado** (todos, monitorizados, transferidos, em falta, não monitorizados), com as contagens fornecidas pelo Radarr; a contagem dos em falta fica a laranja e o chip selecionado aparece invertido. **Limite de qualidade** e **Coleções** fecham a linha e abrem essas páginas da instância. Num ecrã largo, ficam a seguir ao campo de pesquisa e a **Filtros**; em ecrãs mais pequenos e no telemóvel, ficam numa linha própria, que pode deslizar.
- **Pesquisa e filtros**: qualidade, género, idioma e ordenação ficam num painel aberto por **Filtros** (o seu indicador conta os filtros ativos; abre-se sozinho quando há um filtro ativo). No telemóvel, o campo de pesquisa abre-se com o botão redondo de pesquisa junto ao título, e o botão flutuante **Filtrar · Ordenar** por cima do dock abre os filtros (com o número de filtros ativos). Cada filtro ativo aparece como um chip por baixo da barra de ferramentas (**Qualidade: Bluray-1080p**…), que se remove com a sua cruz; **Limpar tudo** remove-os de uma vez. Os critérios ficam no endereço da página: um marcador devolve a mesma seleção.
- **Idioma em falta**: escolha um idioma (o idioma da sua interface aparece primeiro) para listar os filmes cujo ficheiro não o tem; **Em falta em** escolhe **Nem áudio nem legendas** (a predefinição: filmes a substituir ou a legendar), **Áudio** ou **Legendas**. O Hubarr lê as faixas que o Radarr encontrou em cada ficheiro: idiomas de áudio e legendas incorporadas, além das legendas externas (`.srt`) que o Bazarr conhece quando abrange a sua única instância Radarr. Caso contrário, uma nota por baixo dos filtros indica que as legendas externas não são tidas em conta. Os filmes sem ficheiro, os ficheiros que o Radarr ainda não analisou e, para um critério de áudio, os ficheiros cujo idioma de áudio não está definido ficam de fora. O filtro ativo aparece como um chip (**Idioma em falta: Francês (nem áudio nem legendas)**) e as ações de filtro aplicam-se a ele. Este filtro é distinto de **Idioma**, que é o idioma do lançamento anunciado pelo Radarr.
- **Vistas**: grelha, mural de cartazes, lista detalhada, tabela ou prateleiras por estado, escolhidas nos botões de ícone antes de **Modo de seleção** num computador, ou no botão **Apresentação** junto ao título no telemóvel. A página abre na vista escolhida no seu **perfil** (por predefinição, grelha num computador e lista detalhada no telemóvel); uma vista escolhida no menu só dura a visita atual.
- **Cartazes**: cartazes grandes de cantos arredondados (sete por linha num ecrã de 1920 px, dois no telemóvel), com o indicador de estado no canto superior esquerdo e o botão de monitorização no canto superior direito, seguidos do título e do ano; no telemóvel, o ano é seguido da qualidade, ou de **Em falta** quando não há ficheiro. A qualidade aparece também na dica.
- **Marcador** num cartaz: monitorizar ou deixar de monitorizar o filme sem o abrir.
- **Adicionar**: pesquise um filme pelo título. Cada resultado propõe **Ver** (a sua página TMDB, ou a sua página Hubarr quando o filme já está no Radarr) e **Adicionar**, que abre o formulário: o filme no topo e depois as suas definições em dois grupos, **Biblioteca** (pasta raiz, perfil de qualidade) e **Monitorização** (pesquisa automática). O resultado da adição fica visível, com **Ver** para abrir a página do filme. **Voltar** regressa aos resultados mantendo a sua pesquisa; a cruz fecha a janela. Depois da adição, o Hubarr acompanha a pesquisa do Radarr durante um minuto. Antes de escrever, a janela sugere os filmes em tendência desta semana (quando o TMDB está configurado): um clique pesquisa o título e abre o seu formulário. O botão **Adicionar** de uma página TMDB aberta com **Ver** também leva ao formulário.
- **Modo de seleção**: editar (monitorização, perfil, disponibilidade, pasta raiz), etiquetar, mudar o nome dos ficheiros ou eliminar vários filmes de uma vez. No computador, Shift+clique seleciona um intervalo.
- **Ações de filtro**: atualizar os filmes filtrados, ou pesquisar os filmes em falta do filtro.
- **Atualizar tudo** e **Sincronização RSS**, acompanhados até terminarem.

### Fila de transferências

A fila tem o seu próprio separador, **Fila** (`/medias/<slug>/films/file-attente`); também fica no topo da biblioteca, recolhida. No separador, o título de um filme abre a sua página, e **Atualizar a lista** pede ao Radarr que volte a verificar os seus clientes de transferências e depois recarrega a fila.

Cada transferência mostra o seu progresso, o seu estado (a transferir, importação pendente, importação bloqueada…) e as mensagens do Radarr. Cada linha propõe:

- **Página do lançamento** (ícone de seta, também com acesso de **Leitura**): abre a página do lançamento no respetivo indexador, num novo separador, tal como o Radarr a mostra em _Info URL_; também numa transferência bloqueada. Ausente quando o Radarr não a conhece (lançamento manual, indexador sem página, histórico limpo);
- **Atualizar e analisar**: o Radarr recarrega as informações do filme e analisa os seus ficheiros no disco;
- **Gerir importação** (ícone de chave inglesa, a laranja numa importação bloqueada, num aviso ou num erro): a mesma janela que no painel, para corrigir o filme, a qualidade e os idiomas de cada ficheiro antes de uma importação manual, ou para remover a transferência (consulte [Importações bloqueadas](./painel#importacoes-bloqueadas));
- **forçar a transferência** de um elemento adiado, e **removê-lo** (removendo-o também do cliente de transferências, ou adicionando-o à lista de bloqueio).

Não há ações sobre a fila inteira: cada transferência é tratada na sua própria linha. Quando um filme sai da fila, a biblioteca é atualizada.

## Página do filme

Clicar num filme abre a sua **página**. Um banner escuro com um brilho quente (o mesmo nos temas claro e escuro, sobre a imagem de fundo do filme quando existe; um cartão arredondado num computador) contém o botão de retrocesso, o caminho de navegação (**Filmes / ● instância / título**, num computador), o cartaz (clique nele para o ver em tamanho real, feche-o com a cruz, um clique ou Escape), a pílula de estado (transferido, em falta, ainda não disponível, com a monitorização, a qualidade e o tamanho), o título, uma linha com a duração, a classificação etária, os géneros e as ligações (IMDb, TMDB, Plex), os números-chave (data de estreia, avaliações, qualidade, tamanho): **Lançado** indica a estreia no cinema ou, na falta dela, o primeiro lançamento digital ou físico; um filme ainda não lançado mostra **Previsto** com a próxima data anunciada e o seu tipo (cinema, digital, físico), e depois as ações num computador: **Pesquisar**, **Pesquisa interativa**, **Monitorizar** e a atualização como ícone. Seguem-se os separadores, por baixo do banner, guardados no endereço (`?onglet=historique`…) e deslizáveis no telemóvel:

- **Resumo**: sinopse e legendas, o ficheiro (ou, sem ficheiro, o motivo e o que o Radarr vai fazer; a sua linha **Lançamento** tem uma ligação para a página do lançamento no indexador, lida a partir do histórico do filme), os últimos eventos do histórico, o elenco como chips com avatar (foto ou iniciais, personagem; **Ver tudo** a partir de 12) e as sugestões;
- **Ficheiros**: detalhes técnicos, extras, nomenclatura e gestão de ficheiros;
- **Histórico**: todos os eventos numa cronologia (um ponto colorido pelo tipo de evento, há quanto tempo, e depois a qualidade, o indexador e o cliente de transferências em monoespaçado, e o lançamento), e a lista de bloqueio do filme;
- **Elenco**: elenco e equipa técnica;
- **Definições**: o formulário de edição, os títulos alternativos e a eliminação; oculto com acesso de **Leitura** apenas.

No telemóvel, o cartaz e o título partilham o banner, e uma barra flutuante substitui o dock: **Pesquisar**, depois a pesquisa interativa e a monitorização (preenchida quando o filme é monitorizado) como botões arredondados, e a atualização e a edição (o separador **Definições**) no seu menu **⋮**. No separador **Resumo**, a sinopse ocupa toda a largura da página, depois **Ficheiro** e **Histórico** lado a lado num computador, e depois o elenco como cartões de pessoa. O seu endereço, `/medias/<slug>/films/<id>`, pode ser partilhado ou guardado nos marcadores; os antigos endereços `?open=<id>` continuam a levar até lá. Os lançamentos abrem num painel, a partir de baixo no telemóvel.

- **Pesquisar**: o Radarr consulta os seus indexadores; quando nada é obtido, o Hubarr consulta diretamente os indexadores e transfere o melhor lançamento aceite pelo perfil.
- **Pesquisa interativa**: todos os lançamentos encontrados (até 90 segundos), os mais relevantes primeiro (lançamentos aceites e depois a classificação do próprio Radarr: qualidade, pontuação de formatos personalizados, protocolo, prioridade do indexador, seeders), ordenáveis por coluna (um terceiro clique num cabeçalho volta à relevância), com o detalhe da pontuação de formatos personalizados e os motivos de rejeição; transfira o que pretender.
- **Atualizar e analisar**, **monitorizar**, **remover do Radarr**, **eliminar o ficheiro** ou **eliminar tudo**.
- **Nomenclatura**: nome atual e nome esperado pelo Radarr, com mudança de nome num clique.
- **Editar**: monitorização, disponibilidade mínima, perfil, caminho (com um explorador das pastas do servidor Radarr) e etiquetas.
- **Gerir ficheiros**: qualidade, idiomas e grupo de lançamento de cada ficheiro.
- Elenco e equipa técnica (marcar uma pessoa cria uma lista de importação no Radarr que adiciona os seus filmes), títulos alternativos, histórico e lista de bloqueio do filme.
- **Recomendações** e **Semelhantes** (quando o TMDB está configurado): duas linhas de títulos TMDB, com os que já estão numa biblioteca assinalados. Um filme que já tem abre a sua página Hubarr; os outros abrem a sua página TMDB, a partir da qual os pode adicionar.

## Páginas da instância

Num computador, os separadores no topo de cada página levam às outras páginas. No telemóvel, um controlo segmentado por baixo do título dá acesso a **Filmes**, **Em falta**, **Fila** e **Servidor**; este último reúne o histórico, as outras páginas e os comandos da instância (atualizar tudo, sincronização RSS, pesquisar todos os em falta). O botão flutuante **+** adiciona um filme a partir de qualquer página da instância.

| Página            | Conteúdo                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------- |
| Histórico         | Eventos do Radarr, filtráveis (obtido, importado, falhado, eliminado, nome mudado)          |
| Lista de bloqueio | Lançamentos bloqueados, remoção individual ou em massa                                      |
| Em falta          | Filmes monitorizados sem ficheiro; pesquisa um a um ou de todos os filmes em falta          |
| Limite            | Filmes abaixo do limite do seu perfil; "Melhorar" inicia uma nova pesquisa                  |
| Coleções          | Coleções TMDb, monitorização, filmes em falta a adicionar                                   |
| Sistema           | Versão, estado, espaço em disco, clientes de transferências, indexadores, registos recentes |

O histórico e a lista de bloqueio mostram primeiro as entradas mais recentes; clicar num cabeçalho (data, filme e, para a lista de bloqueio, origem e indexador) ordena por essa coluna, um segundo clique inverte a ordem, e o campo de pesquisa filtra pelo título do filme. Os filmes em falta podem ser filtrados por título, perfil de qualidade e estado (lançado, no cinema, anunciado) e ordenados por data de lançamento, data de adição, título ou ano (lançamento mais recente primeiro por predefinição); **Pesquisar todos os em falta** abrange sempre todos os filmes em falta da instância. A página Limite pode ser filtrada por título e perfil de qualidade, e as coleções por título e estado (monitorizadas, não monitorizadas, com filmes em falta). Estes critérios ficam no endereço da página.

Cada página tem o seu título e a sua contagem à esquerda, e o seu campo de pesquisa e as suas ações à direita. O histórico e a lista de bloqueio são tabelas num computador; no telemóvel, listam uma entrada por linha (filme e evento ou qualidade, depois data e indexador, depois o lançamento), sem deslocação lateral.

## Resolução de problemas

- **"Não foi possível contactar o Radarr"**: o URL não é acessível a partir do contentor do Hubarr, ou o Radarr está parado. O banner da página indica a causa; **Tentar novamente** volta a verificar.
- **Chave recusada**: o teste de ligação indica-o; copie novamente a chave de API.
- **A pesquisa interativa demora demasiado**: alguns indexadores são lentos; o Hubarr desiste ao fim de 90 segundos e indica-o.
- **Biblioteca grande**: a lista é guardada em cache e atualizada em segundo plano; uma alteração feita no Hubarr aparece imediatamente, uma alteração feita no Radarr no espaço de um minuto.

## Administração

As definições da instância (qualidade, indexadores, clientes, nomenclatura, cópias de segurança…) abrem-se a partir de **Definições → Serviços → Radarr**, ícone **Definições** da instância: consulte [Administração do Radarr e do Sonarr](./administracao-arr.md).
