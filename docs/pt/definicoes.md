# Definições

A página **Definições** (`/admin/settings`, a partir do menu da conta ou do fundo do menu lateral) está reservada aos administradores. As suas secções estão organizadas em seis grupos e cada secção tem o seu próprio endereço, prático como marcador:

| Grupo             | Secções                                                                                                                                                                                                                                                                           | Endereço                                                                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Serviços**      | [Serviços externos](#servicos-externos)                                                                                                                                                                                                                                           | `/admin/settings/services`                                                                                                         |
| **Utilizadores**  | [Utilizadores](#utilizadores)                                                                                                                                                                                                                                                     | `/admin/settings/users`                                                                                                            |
| **Interface**     | [Apresentação](#apresentacao), [Idiomas](#idiomas)                                                                                                                                                                                                                                | `/admin/settings/interface/display`, `…/interface/languages`                                                                       |
| **Automatização** | [Tarefas](#tarefas-agendadas), [Transferências bloqueadas](#transferencias-bloqueadas), [Alertas de reprodução](#alertas-de-reproducao), [Limpeza](#limpeza), [Ficheiros órfãos](#ficheiros-orfaos), [Idiomas automáticos](#idiomas-automaticos), [Monitorização](#monitorizacao) | `/admin/settings/automation/tasks`, `…/stalled`, `…/playback-alerts`, `…/cleanup`, `…/orphans`, `…/plex-languages`, `…/monitoring` |
| **Notificações**  | [Notificações](#notificacoes)                                                                                                                                                                                                                                                     | `/admin/settings/notifications`                                                                                                    |
| **Sistema**       | [Cópia de segurança](#copia-de-seguranca), [Registo de atividade](#registo-de-atividade), [Registos](#registos)                                                                                                                                                                   | `/admin/settings/system/backup`, `…/audit`, `…/logs`                                                                               |

Num computador, os seis grupos são separadores por baixo do título da página e um grupo com várias secções apresenta-as como chips por baixo dos separadores; `/admin/settings` abre **Serviços externos**. O conteúdo tem no máximo 1000 px de largura e as definições aparecem em linhas (título e ajuda à esquerda, controlo à direita). No telemóvel, `/admin/settings` lista as secções em cartões agrupados por família; cada uma abre como uma página cujo título a identifica e cujo subtítulo indica o seu grupo, com um botão para voltar à lista. Os endereços antigos (`/admin/settings#section-users`…) continuam a levar à respetiva secção.

**Pesquisar definições** encontra uma definição pelo nome ou pelo texto de ajuda, no idioma da interface, ignorando maiúsculas e acentos: o campo fica à direita do título num computador e por cima da lista de secções no telemóvel. Os resultados são agrupados por secção, com as melhores correspondências primeiro, e incluem secções e serviços pelo nome; as definições de um serviço não configurado são excluídas. Use as setas e **Enter**, ou clique num resultado: a secção abre-se, a página desloca-se até à definição, destaca-a por instantes e coloca nela o cursor. **Escape** fecha a lista e, depois, limpa o campo.

## Serviços externos

Os serviços estão agrupados por categoria: multimédia (TMDb, Radarr, Sonarr, Lidarr, Chaptarr, Audible, BookOrbit, Audiobookshelf), indexadores e pedidos (Prowlarr, Seerr), transferências (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun), monitorização (Tautulli, Tracearr, Emby, Jellyfin, Plex, Bazarr) e infraestrutura (TrueNAS, Glances, gpu-dashboard). Os serviços ligados aparecem primeiro, expandidos.

A secção **Serviços externos** mostra junto ao título quantos serviços estão ligados, com um campo de pesquisa à direita. Os serviços estão agrupados por família, um cartão por família, e cada serviço é uma linha que pode expandir (seta); cada um mostra o seu estado com um ponto (**Online**, **Inacessível**, **Não configurado**…). Para o Radarr e o Sonarr, cada instância é uma linha: a sua marca de cor, o nome e o distintivo **Predefinida**, o URL, o estado (ou o resultado do último teste), **No menu**, o interruptor de ativação, **Testar**, **Editar** e um menu (definir como predefinida, eliminar); no telemóvel, **No menu** é um interruptor ao lado de **Editar** e a ativação da instância passa para o seu menu. **+ Adicionar uma instância Radarr** fica por baixo.

Para cada serviço:

- **URL** e **credenciais** (chave de API, ou nome de utilizador e palavra-passe). Uma chave ou palavra-passe guardada nunca volta a ser mostrada: deixe o campo vazio para a manter ou introduza um novo valor para a substituir.
- **Testar** verifica a ligação com os valores introduzidos, mesmo antes de guardar. Uma falha indica o motivo: serviço inacessível, credenciais recusadas, acesso negado (403), URL errado (404), erro do serviço ou host recusado pelo SABnzbd (`host_whitelist`).
- **Limpar** (nome de utilizador e palavra-passe do qBittorrent, Deluge, Transmission, NZBGet) esvazia explicitamente a credencial, útil quando um proxy se autentica em nome do serviço.
- **Ativado** desliga um serviço sem perder a sua configuração: o Hubarr deixa de o consultar e trata-o como não configurado.
- **Menu** mostra-o ou oculta-o no menu lateral (para o Radarr e o Sonarr, define-se por instância: ver abaixo).
- **Remover** apaga toda a sua configuração, segredos incluídos.

Os URL `file://`, `gopher://`… e os endereços link-local (`169.254.x.x`, metadados da cloud) são recusados. Os endereços da sua rede local (`192.168.x.x`, `10.x.x.x`) são aceites.

### Administração dos serviços

Os cartões do Prowlarr e do Seerr têm um botão **Definições** ao lado de **Guardar**; para o Radarr e o Sonarr, é o ícone de roda dentada ao lado do botão de teste de cada instância ativada. Abre uma página dedicada às definições do serviço no Hubarr, com duas filas de separadores: os **grupos** (configuração, sistema…) e, depois, as **páginas** do grupo (perfis, indexadores, clientes, notificações, geral, estado, tarefas, registos, cópias de segurança, atualizações…). Cada página mantém o seu endereço e oferece um botão **Voltar às definições**. No telemóvel, os grupos são os separadores por baixo do título (um toque num grupo lista as suas páginas) e o título indica o serviço e a página ("Sonarr · Tarefas").

### Várias instâncias do Radarr ou do Sonarr

O Radarr e o Sonarr aceitam várias instâncias (por exemplo "Radarr" e "Radarr 4K"):

- a primeira instância torna-se a **instância predefinida**; pode escolher outra;
- o **identificador no URL** (slug), derivado do nome, aparece nos endereços (`/medias/radarr-4k/films`): alterá-lo quebra os marcadores;
- uma instância **desativada** sai do menu; desativar ou eliminar a última instância ativada oculta o serviço;
- **No menu** mostra ou oculta uma instância no menu lateral (substitui o interruptor **Menu** do serviço inteiro); o serviço sai do menu quando nenhuma das suas instâncias está nele;
- cada linha mostra o estado da instância com o seu tempo de resposta (**Online · 38 ms**), como os outros serviços;
- o **perfil de qualidade predefinido** é pré-selecionado nas adições rápidas.
- a **marca de cor** escolhe-se numa paleta de dez tons legíveis nos dois temas (ou **Predefinida**: a cor do serviço para a primeira instância e, depois, um tom rotativo); identifica a instância no menu lateral, nos seletores de instância, no calendário e nos botões de adição, e é mantida nas cópias de segurança.

## Estado dos serviços

Para os administradores, a entrada **Serviços** do menu lateral (a página **Mais** no telemóvel) conta os serviços configurados que respondem e abre a página [**Monitorização**](./monitorizacao.md). Um serviço ou uma instância inacessível recebe também um ponto vermelho no menu lateral. O estado é verificado a cada minuto; um serviço visto como inacessível não volta a ser consultado durante 10 segundos. Os detalhes das chamadas falhadas (estado, código de erro de rede, duração) estão na página [**Registos**](./resolucao-de-problemas.md#logs-page).

Quando um serviço não responde, a sua página mostra uma faixa com o motivo; **Tentar novamente** volta a verificar de imediato. A página de um serviço não configurado leva a estas definições e a de um serviço desativado à página inicial.

## Utilizadores

As contas que podem iniciar sessão no Hubarr, o seu papel e o seu acesso a cada serviço: ver [Utilizadores e acessos](./utilizadores.md).

## Apresentação

Num computador, as preferências estão agrupadas em cartões (**Geral**, **Data e hora**, **Dados em direto**), com as escolhas curtas como controlos segmentados, as listas longas como listas pendentes e as definições ligar/desligar como interruptores; os formatos de data e hora mostram uma pré-visualização (**Pré-visualização: 21/04/2026**). No telemóvel, são campos num cartão **Preferências**. Cada alteração nesta página é guardada e aplicada de imediato, sem botão de guardar (**Guardado** aparece ao lado do título); se a gravação falhar, o valor anterior é reposto.

- **Tema**: **Claro**, **Escuro** ou **Automático**, próprio deste navegador. **Automático** segue a definição clara ou escura do seu sistema e muda quando esta muda. O botão claro/escuro do menu lateral força o oposto do tema apresentado.
- **Página inicial**: painel, pesquisa (TMDb), filmes, séries, qBittorrent ou última página visitada. Se a página escolhida estiver indisponível, o Hubarr abre o primeiro serviço configurado.
- **Avisos**: quando desativados, só os erros continuam a mostrar um aviso; as confirmações das suas ações vão então para o [centro de notificações](./painel.md#centro-de-notificacoes).
- **Fuso horário**, **formatos de data e hora**; por predefinição, o fuso horário do sistema (`TZ`).
- **Frequência de atualização** do qBittorrent, Transmission e Deluge (mostrada apenas para os clientes configurados), **fonte da atividade em direto** e **elementos por página**.
- **Indicadores de legendas nas bibliotecas**: o indicador do Bazarr ("n em falta", "Legendas") nos pósteres do Radarr e do Sonarr; as páginas de detalhe mostram sempre os idiomas ([Bazarr](./bazarr.md#legendas-nas-paginas-de-detalhe)).
- **Menu lateral**: num computador, um chip assinalado por serviço e para o calendário, agrupados por família, com o número de entradas visíveis, **Ocultar tudo** e **Mostrar tudo**, e uma **Pré-visualização do menu** que risca as entradas que desmarcar; no telemóvel, uma linha por serviço com o nome da sua entrada no menu (**Filmes** · Radarr), e um serviço que não esteja ativado aparece a cinzento; Descobrir (com Explorador e Lista para ver) e o calendário são separadores de **Início**, ocultados juntamente com a sua entrada. Por baixo, **Na dock** define as entradas da sua própria dock móvel (uma preferência da sua conta, também no seu perfil: ver [Primeiro arranque](./primeiro-arranque.md#no-telemovel)).
- **Disposição predefinida do início**: ordem (arraste uma secção pela sua pega, ou use os botões Mover para cima/Mover para baixo) e secções visíveis, para as contas que não organizaram a sua própria página inicial ([disposição](./painel.md#disposicao-widgets)).

::: tip Frequência de atualização e tempo real
A frequência de atualização de um cliente de torrents comanda a vigilância global nas páginas multimédia: número de transferências ativas no menu lateral e uma notificação no [centro de notificações](./painel.md#centro-de-notificacoes) quando uma transferência termina (ou falha), uma única vez para todos os separadores. `0` desativa-a. Os ecrãs atualizam-se através de um fluxo em tempo real: o Hubarr consulta cada serviço uma vez por intervalo, seja qual for o número de separadores abertos, e recorre sozinho a consultas periódicas quando o fluxo é cortado (proxy, rede).
:::

**Repor** restaura todas as preferências e a disposição do painel para os valores predefinidos.

## Idiomas

O idioma da interface do Hubarr e o idioma dos metadados do TMDb e, depois, o idioma da interface de cada serviço ligado: Radarr (interface e informações dos filmes, por instância), Sonarr (interface, por instância), Prowlarr e Seerr. Os idiomas do próprio Hubarr são listados pelo seu nome nativo; os idiomas dos serviços são designados no idioma da interface, seja qual for o serviço. Um serviço inacessível é assinalado; os outros são guardados na mesma.

## Tarefas agendadas

Tarefas que o Hubarr executa sozinho no servidor, mesmo quando ninguém tem a aplicação aberta. Estão **desativadas por predefinição**. Para cada tarefa, um administrador ativa-a ou desativa-a e escolhe o seu **agendamento**: **A intervalos regulares** (a cada 15 ou 30 minutos, a cada hora, ou a cada 2, 3, 6, 12 ou 24 horas), **Todos os dias a uma hora fixa** (hora e minuto) ou **Todas as semanas** (dia da semana, hora e minuto); as alterações são guardadas de imediato. O cartão mostra a última execução e o seu resultado (com as eventuais instâncias inacessíveis) e a próxima execução prevista. **Executar agora** inicia uma execução imediatamente, mesmo com a tarefa desativada.

Uma tarefa a intervalos regulares volta a ser executada um intervalo depois da execução anterior, ou depois de as suas definições serem guardadas; quando o Hubarr reinicia, a primeira execução acontece um intervalo completo após o arranque. Uma tarefa diária é executada todos os dias à hora escolhida, na hora local do servidor (o `TZ` do contentor), mudanças de hora incluídas (uma hora saltada quando os relógios avançam é executada uma hora mais tarde); quando o Hubarr reinicia, espera pela próxima ocorrência dessa hora, sem recuperar uma execução perdida. Uma tarefa semanal segue as mesmas regras, uma vez por semana no dia escolhido. Todas as tarefas são executadas a intervalos regulares por predefinição, exceto **Metadados das adições recentes ao Plex**, todos os dias à meia-noite, e **Episódios do Plex ainda TBA**, todas as segundas-feiras às 03:00.

| Tarefa                                             | O que faz                                                                                                                                                                                                                                |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Importações do Sonarr bloqueadas por um título TBA | Inicia **Atualizar e analisar** na série de cada transferência que o Sonarr se recusa a importar porque o título do episódio ainda é "TBA" (ver [Sonarr](./sonarr.md#importacoes-bloqueadas-por-um-titulo-tba))                          |
| Importação automática do Radarr e do Sonarr        | Importa as transferências concluídas que o Radarr ou o Sonarr não conseguiram importar, quando a correspondência é certa, nas instâncias assinaladas na tarefa (ver [Importação automática](./importacao-automatica.md))                 |
| Sugestões de limpeza                               | Lista os títulos não vistos há muito tempo, ou vistos por todas as contas escolhidas, na página Limpeza; não elimina nada (ver [Sugestões de limpeza](./limpeza.md))                                                                     |
| Ficheiros órfãos                                   | Lista os ficheiros das pastas raiz do Radarr e do Sonarr que nenhuma aplicação usa, na página Ficheiros órfãos; não elimina nada (ver [Ficheiros órfãos](./ficheiros-orfaos.md))                                                         |
| Metadados das adições recentes ao Plex             | Atualiza os metadados de cada filme e episódio adicionado ao Plex desde a última execução bem-sucedida, para corrigir os elementos adicionados com um título "TBA" ou sem sinopse (ver [Plex](./plex.md#metadados-das-adicoes-recentes)) |
| Episódios do Plex ainda TBA                        | Atualiza os metadados de cada episódio das bibliotecas de séries do Plex cujo título ainda é "TBA" ou "TBD", seja qual for a data de emissão (ver [Plex](./plex.md#episodios-ainda-tba))                                                 |

## Notificações

Envio dos eventos do Hubarr para canais (ntfy, Discord, Pushover, webhook assinado): cada canal com as suas definições, os eventos e a sua prioridade, uma mensagem de teste por canal, o endereço público usado nas ligações e o histórico. Ver [Notificações](./notificacoes.md).

## Transferências bloqueadas

Prazo antes de uma transferência que deixou de progredir ser assinalada em **A tratar** e substituição automática opcional (remover, adicionar à lista de bloqueio e pesquisar novamente). Ver [Transferências bloqueadas](./transferencias-bloqueadas.md).

## Alertas de reprodução

Regras sobre as transmissões em curso (demasiadas transcodificações simultâneas, largura de banda total excedida, ficheiro 4K transcodificado), os seus limites e a última leitura, com **Verificar agora**. Ver [Alertas de reprodução](./alertas-de-reproducao.md).

## Limpeza

Regras das sugestões de limpeza (não visto há N meses, visto por todas as contas escolhidas), etiquetas protegidas, pedidos do Seerr poupados e títulos excluídos, usados pela página Limpeza. Ver [Sugestões de limpeza](./limpeza.md).

## Ficheiros órfãos

Correspondências de caminhos entre os servidores multimédia (Plex, Emby, Jellyfin) e o Radarr/Sonarr, detetadas quando nenhuma está definida, e caminhos ignorados, usados pela página Ficheiros órfãos. Ver [Ficheiros órfãos](./ficheiros-orfaos.md).

## Idiomas automáticos

Transpõe a faixa de áudio e as legendas que um utilizador do Plex escolhe num episódio para os outros episódios da série: alcance, legendas, novos episódios, notificação, utilizadores incluídos e as últimas alterações. Ver [Idiomas automáticos](./idiomas-automaticos.md).

## Monitorização

Intervalo de verificação, prazo antes da notificação **Serviço inacessível** e verificação de atualizações no GitHub, usados pela página [Monitorização](./monitorizacao.md); o seu botão de ajustes leva até aqui. Ver [Definições da monitorização](./monitorizacao.md#definicoes).

## Cópia de segurança

- **Exportar** transfere um ficheiro JSON com as preferências, a disposição, a visibilidade do menu lateral, os URL e nomes de utilizador dos serviços e as instâncias do Radarr/Sonarr. **Nenhuma chave de API nem palavra-passe** é incluída.
- **Importar** volta a ler um ficheiro deste tipo (64 KB no máximo). A importação adiciona ou atualiza, nunca elimina; uma instância ou um serviço existente mantém os seus segredos, a menos que o ficheiro altere o seu esquema, host ou porta: a sua chave de API e palavra-passe são então apagadas, para que um ficheiro adulterado não as possa enviar para outro servidor. Introduza novamente as chaves e as palavras-passe a seguir.

## Registo de atividade

Quem fez o quê no Hubarr, para os administradores. Cada alteração feita através do Hubarr é registada assim que é concluída ou recusada: inícios de sessão (incluindo as tentativas falhadas, com o endereço de e-mail introduzido), términos de sessão, filmes e séries adicionados, editados ou eliminados, ficheiros eliminados, pesquisas manuais, lançamentos obtidos, importações manuais, remoções da fila, ações sobre torrents e transferências Usenet, pedidos, aprovações e recusas do Seerr, ações sobre transferências bloqueadas e alterações às definições, instâncias e contas. As ações automáticas do próprio Hubarr (uma transferência bloqueada substituída automaticamente) aparecem como **Hubarr (automático)**. Qualquer outra alteração aparece como **Outra ação**, com o pedido de onde veio. A consulta de páginas, o teste de uma ligação e a organização da página inicial não são registados.

Cada entrada mostra a data, a conta e o seu papel, a ação, o seu alvo (título do filme ou da série, conta, instância), o serviço e a instância, o resultado (**Bem-sucedida** ou **Falhou**, com o código de erro), o endereço IP e alguns detalhes. Só são mantidos os campos reconhecidamente inofensivos (por exemplo, quais os campos de uma conta que foram alterados, nunca os seus valores): as palavras-passe, as chaves de API e os corpos dos pedidos nunca são registados.

- **Filtros**: conta (ou Hubarr, ou tentativas anónimas), ação, serviço, resultado, período (24 horas, 7 ou 30 dias) e uma pesquisa no alvo, na conta, na instância e no endereço IP. **Transferir (.csv)** exporta as entradas filtradas (até 50 000).
- **Manter durante**: 7, 30, 90 (predefinição), 180 ou 365 dias. As entradas mais antigas são eliminadas todos os dias e de imediato quando a duração é reduzida.

Cada conta vê as suas próprias ações recentes no seu **perfil** (**As minhas ações recentes**).

## Registos

As últimas entradas de registo mantidas pelo Hubarr, para diagnosticar um serviço que não responde: ver [Página Registos](./resolucao-de-problemas.md#logs-page). O endereço antigo `/admin/logs` leva a esta secção.
