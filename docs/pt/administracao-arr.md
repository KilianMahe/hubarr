# Administração do Radarr e do Sonarr

O Hubarr expõe as definições das suas instâncias [Radarr](https://radarr.video) e [Sonarr](https://sonarr.tv): perfis de qualidade, indexadores, clientes de transferências, nomenclatura, cópias de segurança… Os mesmos ecrãs servem os dois serviços, com as especificidades de cada um. Estão reservados aos administradores.

O [Lidarr](lidarr.md#administracao) usa os mesmos ecrãs para os seus perfis de qualidade, perfis de metadados e pastas raiz, tal como o [Chaptarr](chaptarr.md#administracao), com perfis por formato (livros, audiolivros) e pastas raiz tipadas.

## Abrir as definições

As páginas de configuração e de sistema de uma instância abrem a partir de **Definições → Serviços**, com o ícone **Definições** (roda dentada) da instância no cartão Radarr ou Sonarr, ou, para os administradores, a partir da roda dentada no topo das páginas da instância (Filmes, Séries, fila, histórico…), que abre as definições da instância apresentada. Cada página mantém o seu endereço (`/medias/<slug>/radarr/qualite`…) e mostra um botão **Voltar às definições** (**Voltar a** seguido do nome da instância quando aberta a partir de uma página da instância: leva de volta a essa página, mesmo depois de alternar entre páginas de definições), depois duas filas de separadores: os grupos abaixo e, em seguida, as páginas do grupo. No telemóvel, os grupos são os separadores por baixo do título, e um toque num grupo lista as suas páginas. As páginas do dia a dia (comandos, calendário do Sonarr, importação da biblioteca, sugestões, exclusões) ficam na navegação da instância: menu **Mais** num computador, separador **Servidor** no telemóvel. As páginas estão agrupadas como no Radarr e no Sonarr:

| Grupo       | Páginas                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Atividade   | Comandos; Calendário (Sonarr)                                                                                                      |
| Procurados  | Importar biblioteca                                                                                                                |
| Descobrir   | Sugestões (Radarr), Exclusões                                                                                                      |
| Perfis      | Qualidade, Perfis de atraso, Perfis de lançamento, Formatos personalizados, Filtros personalizados                                 |
| Integrações | Indexadores, Clientes de transferências, Listas de importação, Notificações                                                        |
| Geral       | Etiquetas automáticas, Etiquetas, Mudar o nome (Radarr), Gestão de multimédia, Interface, Pastas raiz, Caminhos remotos, Metadados |
| Sistema     | Geral (host), Tarefas, Registos, Estatísticas, Analisar um título, Cópias de segurança, Atualizações                               |

Todas as páginas mantêm o endereço original: `/medias/<slug>/radarr/qualite`, `/medias/<slug>/sonarr/indexeurs`…

Cada página mostra o seu título e a sua contagem, com as suas ações à direita (por baixo do título no telemóvel). As listas (indexadores, perfis, etiquetas, registos, tarefas…) são tabelas num cartão arredondado num computador; no telemóvel, listam um elemento por linha (nome e ações, depois os detalhes), sem deslocamento lateral, e uma caixa **Selecionar tudo** substitui o cabeçalho da tabela onde as linhas podem ser assinaladas. O separador **Servidor** de uma instância mostra os contadores da biblioteca como mosaicos e, em seguida, as suas páginas e comandos como cartões de linhas.

## Indexadores, clientes, listas, notificações, metadados

Estes elementos são descritos pela própria instância: o formulário mostra os campos que o Radarr ou o Sonarr declara para cada tipo.

1. **Adicionar** abre o formulário; escolha o **tipo** (Newznab, Torznab, qBittorrent, Discord…). O nome vem preenchido com o tipo.
2. Preencha os campos. As listas de categorias propõem as categorias Newznab padrão; as listas livres editam-se como etiquetas.
3. As opções da família aparecem acima dos campos: RSS, pesquisas e prioridade de um indexador; estado ativado e prioridade de um cliente; perfil e pasta raiz de uma lista; **acionadores** de uma notificação (os que o tipo suporta).
4. **Testar** pede à instância que verifique a configuração e mostra a sua resposta; **Guardar** cria ou atualiza o elemento.

Os consumidores de **Metadados** não são criados: ativam-se, desativam-se ou editam-se.

::: info Palavras-passe e chaves de API
O Hubarr nunca mostra uma palavra-passe ou chave de API guardada: o campo apresenta `********`. Se não lhe tocar, mantém o valor atual ao guardar; escreva um novo valor para o substituir. Se alterar o destino do recurso (URL, host, porta, implementação), volte a escrever a palavra-passe ou a chave: o Hubarr recusa-se a enviar a que está guardada para um novo destino. A chave de API da própria instância (página **Geral**) não é apresentada nem editável a partir do Hubarr.
:::

## Perfis

- **Qualidade**: perfis (nome, melhorias, idioma no Radarr, pontuações mínima e limite de formatos personalizados, pontuação de cada formato, qualidades permitidas ordenadas por arrastar e largar ou por setas, limite entre as qualidades permitidas) e **definições** (título, tamanhos mínimo, preferido e máximo em GiB por hora, com o tamanho de um filme de 60, 90 e 120 minutos), guardados em conjunto.
- **Perfis de atraso**: protocolos, atrasos Usenet e torrent, exceções; as etiquetas escolhem-se pelo nome. O perfil predefinido não pode ser eliminado.
- **Perfis de lançamento**: termos que o título do lançamento tem de conter (pelo menos um) ou não pode conter, escritos como etiquetas (`/regex/i` aceite), o indexador em causa (qualquer um, por predefinição) e etiquetas (todas as séries ou filmes sem etiqueta); um perfil pode ser desativado.
- **Formatos personalizados** e **etiquetas automáticas**: condições escolhidas entre os tipos da instância (título do lançamento, tamanho, género…), com negação e obrigatoriedade.
- **Filtros personalizados**: filtros da interface da instância, com as condições em JSON.

## Configuração

- **Gestão de multimédia**: nomenclatura (formatos, substituição dos dois pontos, estilo multiepisódio no Sonarr) com **Pré-visualização**, que calcula exemplos a partir dos formatos em edição, antes de guardar; gestão de ficheiros (pastas vazias, ligações físicas, ficheiros extra, propers, data dos ficheiros, reciclagem, permissões).
- **Interface**: datas, horas, tema, idiomas da instância.
- **Geral**: host, segurança, proxy, registos, atualizações, cópias de segurança; definições dos indexadores, clientes e listas apresentadas só de leitura.
- **Pastas raiz**, **caminhos remotos** e **etiquetas** (com o número de elementos que usam cada etiqueta; uma etiqueta em uso não pode ser eliminada).

## Sistema

| Página                | Conteúdo                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------- |
| Comandos              | Comandos recentes, atualizados a cada 5 s; cancelar um comando em fila ou em execução       |
| Tarefas               | Tarefas agendadas, última e próxima execução; executar agora                                |
| Registos              | Ficheiros de registo, linhas recentes por página, filtro por nível, pesquisa                |
| Estatísticas          | Contadores da biblioteca, discos, distribuição por qualidade, género, década ou canal       |
| Analisar um título    | A análise que a instância faz de um nome de lançamento e o filme ou série correspondente    |
| Cópias de segurança   | Criação acompanhada até ao fim, restauro (a instância reinicia), eliminação                 |
| Atualizações          | Versões instalada e disponíveis; num contentor, as atualizações passam pela imagem Docker   |
| Importar biblioteca   | Analisar uma pasta, pesquisa automática de cada subpasta, importação das linhas assinaladas |
| Sugestões (Radarr)    | Filmes sugeridos pelas listas de importação, adição com um clique                           |
| Mudar o nome (Radarr) | Propostas de mudança de nome de um filme e mudança de nome                                  |
| Calendário (Sonarr)   | Episódios dos próximos 30 dias                                                              |

Os ficheiros de registo e as cópias de segurança não podem ser transferidos a partir do Hubarr.

## Resolução de problemas

- **«Não foi possível contactar o Radarr/Sonarr»**: a instância está parada ou inacessível a partir do contentor do Hubarr (ver [Ligar o Radarr](./radarr.md)).
- **Gravação recusada**: a mensagem da instância é mostrada tal como está (campo em falta, falha de ligação…).
- **Teste falhado**: a resposta da instância indica o campo com erro; corrija-o e teste novamente antes de guardar.
