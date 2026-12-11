# Ligar o Lidarr

O Hubarr pilota uma ou mais instâncias do [Lidarr](https://lidarr.audio) (v2 ou posterior, API v1) numa página **Música**: biblioteca de artistas, páginas de artista e de álbum, pesquisa e adição de artistas, saídas de álbuns e fila de transferências.

## Adicionar a instância

1. No Lidarr, copie a **chave de API** (_Settings → General → Security_).
2. No Hubarr, abra **Definições → Serviços → Lidarr** e clique em **Adicionar uma instância**.
3. Introduza um **nome** ("Música", "Lidarr"…), o **URL** tal como o Hubarr o alcança (por exemplo `http://lidarr:8686` quando os dois contentores partilham uma rede Docker) e a chave de API.
4. **Testar** verifica a ligação; guarde.

O identificador da instância no URL (slug) aparece nos endereços: `/medias/<slug>/musique`. Com várias instâncias, cada uma tem a sua própria linha sob **Música** no menu lateral, com o seu quadrado de cor. Tal como para o Radarr e o Sonarr, o acesso é concedido por instância em **Definições → Utilizadores**: acesso de leitura para navegar, acesso de escrita para monitorizar, pesquisar, adicionar ou eliminar. Em telemóvel, **Música** está na página **Mais**.

::: tip Acesso de rede
O Hubarr contacta o Lidarr a partir do seu próprio contentor: `localhost` designa o próprio Hubarr. Utilize o nome do serviço Docker ou o endereço da máquina anfitriã.
:::

## Biblioteca

O cabeçalho da página **Música** mostra o nome da instância, o número de artistas, o tamanho da biblioteca e se a instância responde; com várias instâncias, o seletor ao lado de **Música** muda de instância na mesma página.

- **Filtros** (todos, monitorizados, não monitorizados, faixas em falta, completos) como chips em forma de pílula com contagens, ao lado do campo de pesquisa num computador.
- **Pesquisa** por nome de artista, desambiguação ou género (acentos ignorados), e **ordenação** por nome, data de adição, tamanho, número de álbuns ou número de faixas. Os critérios são guardados no endereço da página.
- **Cartazes quadrados**: sob cada cartaz, o ponto de estado e as faixas presentes sobre as faixas esperadas (completo, parcial, em falta, não monitorizado), e o número de álbuns; a barra mostra o progresso das faixas. O **marcador** monitoriza ou deixa de monitorizar o artista sem o abrir.
- **Adicionar um artista** (botão num computador, botão flutuante **+** em telemóvel): pesquisa no servidor de metadados do Lidarr por nome (pelo menos duas letras). Um artista já presente na biblioteca abre a sua página; os outros abrem o formulário: pasta raiz, perfil de qualidade, perfil de metadados, álbuns a monitorizar (todos, futuros, em falta, existentes, o mais recente, o primeiro ou nenhum) e **Pesquisar os álbuns em falta**. A página do novo artista abre assim que é adicionado.

## Página do artista

Clicar num artista abre a sua página, em `/medias/<slug>/musique/<id>`: cartaz quadrado, imagem de fundo, estado das faixas, tipo, estado, número de álbuns, tamanho, géneros e ligações (MusicBrainz, Discogs…), e depois as ações: **Pesquisar álbuns monitorizados**, **Monitorizar**, **Atualizar e analisar** e **Eliminar o artista** (com ou sem os seus ficheiros e, opcionalmente, adicionado à lista de exclusão de importação). Em telemóvel, uma barra fixa em baixo contém estas ações.

Segue-se a biografia e depois os álbuns agrupados por tipo (**Álbuns**, **EP**, **Singles**…), do mais recente para o mais antigo: capa, ano, faixas presentes e estado. Cada álbum é uma linha num cartão arredondado; pode ser monitorizado ou pesquisado a partir da sua linha, e clicar nele abre a sua página.

## Página do álbum

A página do álbum (`/medias/<slug>/musique/albums/<id>`) mostra a capa, o artista (ligação para a sua página, também na navegação estrutural), a data de lançamento, o tipo, a duração e o tamanho, e depois **Pesquisar este álbum** e **Monitorizar**. Seguem-se as faixas, por disco no caso de um lançamento com vários discos: número, título, duração e a qualidade do ficheiro presente (**FLAC**, **MP3-320**…) ou **Em falta**.

## Saídas e fila

- **Saídas** (`/medias/<slug>/musique/sorties`): álbuns monitorizados saídos nos últimos 14 dias ou previstos para os próximos 90, em dois blocos (**Brevemente**, depois **Recentes**) com a sua contagem, um álbum por linha (capa, título e estado, depois artista, tipo e data). Um álbum abre a sua página.
- **Fila** (`/medias/<slug>/musique/file-attente`): álbuns em transferência ou em importação, com progresso, tempo restante, cliente, qualidade e mensagens do Lidarr, lidos de novo a cada 10 segundos, um álbum por linha num cartão arredondado. Um álbum abre a sua página; o caixote do lixo remove a transferência, opcionalmente do cliente e adicionando o lançamento à lista de bloqueio.

## Administração

Os administradores gerem parte das definições da instância a partir do Hubarr, com os mesmos ecrãs da [administração do Radarr e do Sonarr](administracao-arr.md). Abrem-se a partir de **Definições → Serviços → Lidarr**, com o ícone **Definições** (roda dentada) da instância, ou a partir da roda dentada no topo da página **Música**, cujo botão **Voltar a** leva então de volta à página.

- **Perfis → Qualidade**: perfis de qualidade (qualidades permitidas, limite, melhorias, pontuações dos formatos personalizados) e definições de qualidade (limites de tamanho por qualidade).
- **Perfis → Perfis de metadados**: os tipos de álbum (Album, EP, Single…), os tipos secundários (Studio, Live, Compilation…) e os estados de lançamento (Official, Bootleg…) que o Lidarr mantém para um artista. Adicione um perfil (a partir do modelo fornecido pelo Lidarr), marque os tipos, edite-o ou elimine-o.
- **Geral → Pastas raiz**: as pastas onde o Lidarr guarda a música. Uma pasta raiz do Lidarr tem um **nome** (por predefinição, a última pasta do caminho) e o **perfil de qualidade** e o **perfil de metadados** atribuídos aos artistas que recebe; o Hubarr sugere o perfil de qualidade predefinido e o primeiro perfil de metadados.

As outras definições do Lidarr (indexadores, clientes de transferências, nomenclatura, cópias de segurança…) ficam na própria interface do Lidarr.

## Noutros locais do Hubarr

- **[Calendário](./calendario.md)**: saídas de álbuns de todas as instâncias Lidarr, com o filtro **Álbuns**; um álbum abre a sua página.
- **[Transferências bloqueadas](./transferencias-bloqueadas.md)**: um elemento da fila do Lidarr com um aviso durante a transferência aparece em **A tratar** (artista · álbum), com **Remover, bloquear e pesquisar**.
- **[Ficheiros órfãos](./ficheiros-orfaos.md#musica-lidarr)**: as pastas raiz do Lidarr são percorridas em busca de ficheiros de áudio que nenhum artista acompanha; os que o Lidarr identifica podem ser importados.
- **[Importação automática](./importacao-automatica.md#musica-lidarr)**: uma transferência que o Lidarr não importou é importada quando o Lidarr identifica as suas faixas, a partir do álbum que foi obtido.

## Resolução de problemas

- **"Não foi possível contactar o Lidarr"**: o URL não é acessível a partir do contentor do Hubarr, ou o Lidarr está parado. O banner da página indica a causa.
- **Sem cartaz**: o Hubarr mostra as imagens que o Lidarr guarda na sua cache (_MediaCover_); um artista acabado de adicionar recebe as suas imagens assim que o Lidarr o tiver atualizado.
- **Biblioteca grande**: a lista é guardada em cache e atualizada em segundo plano; uma alteração feita no Hubarr aparece imediatamente, uma alteração feita no Lidarr em menos de um minuto.
