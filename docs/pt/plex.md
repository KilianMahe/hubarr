# Ligar o Plex

O Hubarr comunica diretamente com o seu [Plex Media Server](https://www.plex.tv): as transmissões em curso e o histórico de reprodução alimentam a página [Atividade](./atividade.md), juntamente com as outras fontes, e as páginas de filmes e séries ganham uma ligação **Abrir no Plex**. O Plex basta por si só para o que está a ser reproduzido e para as estatísticas tiradas do seu histórico; o Tautulli ou o Tracearr acrescentam o que falta ao histórico (plataformas, modo de reprodução, transmissões simultâneas).

## Na página Atividade

O Plex alimenta os separadores combinados da página [Atividade](./atividade.md) (resumo, em reprodução, estatísticas, histórico), para todas as contas que podem ler o Plex. O nome do seu servidor é o usado pelo filtro de servidor.

- **Em reprodução**: as transmissões do Plex, juntadas com as mesmas transmissões vistas pelo Tracearr ou pelo Tautulli, depois a sua linha **Adicionados recentemente** (os últimos 16 filmes, episódios e temporadas, ficando de fora a música e as fotos; clique num deles para abrir a sua vista rápida quando o Plex conhece a sua entrada TMDB; lida no máximo uma vez por minuto) e as suas **Bibliotecas** (número de elementos e, para as bibliotecas de séries, de episódios; atualizadas a cada 5 minutos).

### O meu Plex

**O meu Plex** (`/activite/mon-plex`) mostra o seu progresso de visualização, quando a sua conta Hubarr está [associada a uma conta Plex](./utilizadores.md#contas-plex) com acesso ao servidor: **Continuar a ver** (filmes e episódios que começou, com uma barra de progresso) e **A seguir** (os próximos episódios das séries que está a ver) em linhas, e depois **Séries em pausa** numa grelha (uma linha deslizante num telemóvel): séries que começou e não terminou e que não estão em nenhuma das linhas (o Plex mantém uma série em **A seguir** enquanto a está a ver, 16 semanas por predefinição). Clique numa delas para abrir a sua vista rápida. Sem conta associada, uma mensagem indica-o. Uma conta com o nível de acesso [**Pessoal**](./utilizadores.md#niveis-de-acesso) só tem este separador.

### Utilizadores

No separador **Utilizadores** (contas com acesso de **Escrita** ao Plex), uma secção **Plex** mostra as reproduções, o tempo de visualização e os espectadores dos últimos 30 dias, e depois um cartão por utilizador Plex (o proprietário e os utilizadores com quem o servidor é partilhado) com as suas reproduções e o seu tempo de visualização em 30 dias, a sua última atividade (a sua reprodução mais recente no histórico) e a conta associada no Hubarr. A lista mantém-se leve: o progresso de um utilizador só é lido quando a sua página é aberta. Um cartão abre a página do utilizador (`/activite/utilisateurs/plex/…`), organizada como a sua: os mesmos números com os seus títulos em curso e séries em pausa, e depois o seu **Continuar a ver**, **A seguir** e **Séries em pausa**. A lista é atualizada no máximo a cada 5 minutos, a página de um utilizador a cada minuto.

### O que o histórico fornece

O histórico de reprodução do Plex (filmes e episódios; a música fica de fora) é lido para os últimos 365 dias, até às últimas 5000 reproduções, e copiado para a base de dados do Hubarr: a partir daí, só as novas reproduções são lidas, e o histórico é lido na íntegra uma vez por dia (consulte [Atividade](./atividade.md)). A duração de cada título é lida uma única vez, quando a sua reprodução é copiada, pelo que continua conhecida depois de o título sair do Plex. O Plex não regista quanto tempo durou uma reprodução, nem a plataforma, nem o modo de reprodução: o tempo de visualização é estimado a partir da duração de cada título visto, e o início de uma reprodução a partir do seu fim e dessa duração. Quando o Tracearr ou o Tautulli também viram a reprodução, os números deles prevalecem. Os dias e as horas seguem o fuso horário do servidor Hubarr (`TZ`).

### Como o Hubarr lê o progresso de cada utilizador

O Plex só fornece o progresso da conta cujo token é usado. O Hubarr usa o token do serviço para o proprietário e, para os utilizadores com quem o servidor é partilhado, o token que o plex.tv dá ao proprietário do servidor para cada um deles (da mesma forma que o Tautulli). Estes tokens ficam na memória do Hubarr, são lidos de novo a cada 15 minutos e nunca chegam ao navegador. Por isso, o serviço tem de ser configurado com o token do **proprietário**. Os utilizadores geridos do Plex Home sem conta plex.tv não são listados.

## Abrir no Plex

Na página de um filme ou de uma série (Radarr, Sonarr), uma ligação **Plex** junto ao IMDb e ao TMDB abre o título na aplicação web do Plex (`app.plex.tv`), quando está numa das suas bibliotecas Plex. O Hubarr faz corresponder os títulos pelo seu identificador TMDB, TVDB ou IMDb, a partir de um índice das suas bibliotecas de filmes e séries lido no máximo a cada 15 minutos: um título acabado de adicionar ao Plex pode demorar alguns minutos a ter a sua ligação. A ligação só aparece às contas autorizadas a ler o Plex.

## Visto

Os filmes e episódios que viu no Plex são assinalados em todo o Hubarr, como com o [Tracearr](./tracearr.md#visto), quando a sua conta Hubarr está [associada a uma conta Plex](./utilizadores.md#contas-plex) com acesso ao servidor e a sua conta pode abrir **O meu Plex** (acesso de **Leitura** ou **Pessoal**):

- um indicador **Visto** nos filmes, na sua página e na biblioteca Radarr (cartões e lista);
- o número de episódios vistos nas séries (por exemplo **7/10 vistos**), na sua página e na biblioteca Sonarr, por temporada, e uma marca **Visto** em cada episódio;
- no [calendário](./calendario.md#mes-e-lista-do-dia), os lançamentos que já viu aparecem esbatidos, com uma marca de verificação;
- os mesmos indicadores nas linhas **Tendências desta semana** e **Adicionados recentemente à sua biblioteca** do painel.

O Plex é lido com o seu próprio token para o servidor (o do proprietário ou o que o plex.tv fornece para uma partilha), pelo que se trata apenas das suas reproduções. O [Emby](./emby.md) e o [Jellyfin](./jellyfin.md) funcionam da mesma forma com o utilizador que um administrador associou à sua conta. Com várias fontes (Tracearr, Plex, Emby, Jellyfin), um título visto em qualquer uma delas conta como visto. Os filmes são associados pelo identificador TMDB, as séries pelo identificador TVDB ou TMDB: um título que o servidor multimédia só conhece por outro identificador não é assinalado. A lista de cada servidor é guardada durante 5 minutos por conta; um servidor que não responda fica de fora até à leitura seguinte, sem ocultar as outras fontes. O Hubarr apenas lê este estado: nunca marca um título como visto ou não visto no servidor.

## Idiomas automáticos

A faixa de áudio e as legendas que um utilizador escolhe num episódio podem ser transpostas para os outros episódios da série, para cada utilizador Plex. Consulte [Idiomas automáticos](./idiomas-automaticos.md).

## Metadados das adições recentes

Um elemento adicionado cedo ao Plex, antes de os seus metadados serem publicados, mantém um título "TBA", um resumo vazio ou nenhuma miniatura até alguém o atualizar à mão. A tarefa agendada **Metadados das adições recentes ao Plex** (**Definições → Automatização → Tarefas**, desativada por predefinição, todos os dias à meia-noite depois de ativada) atualiza os metadados de todos os filmes e episódios adicionados ao Plex desde a sua última execução bem-sucedida: o episódio isolado, não a sua temporada nem a sua série, um elemento após o outro para não sobrecarregar o Plex. A primeira execução abrange as últimas 24 horas, e uma execução nunca recua mais de 7 dias. Quando o Plex não responde, a execução aparece como falhada e a seguinte recomeça a partir do mesmo ponto. A tarefa trabalha discretamente: escreve no registo do servidor e não envia notificações; **Executar agora** mostra o número de elementos atualizados.

## Episódios ainda TBA

Um episódio que continua "TBA" depois de passados os 7 dias abrangidos pela tarefa anterior nunca volta a ser tratado. A tarefa agendada **Episódios do Plex ainda TBA** (**Definições → Automatização → Tarefas**, desativada por predefinição, todas as segundas-feiras às 03:00 depois de ativada) percorre todos os episódios das bibliotecas de séries do Plex, seja qual for a sua data de emissão, e atualiza os metadados de cada um cujo título ainda seja "TBA" ou "TBD" (ignorando maiúsculas e espaços): o episódio isolado, um após o outro para não sobrecarregar o Plex. Os títulos predefinidos do Plex ("Episode 5") não contam. A tarefa trabalha discretamente: escreve no registo do servidor e não envia notificações; **Executar agora** mostra o número de episódios atualizados.

## Configurar o serviço

### Com a sua conta Plex

1. No Hubarr, abra **Definições → Serviços → Plex** e clique em **Iniciar sessão com o Plex**. Abre-se uma janela do Plex: inicie sessão com a conta **proprietária** do servidor e autorize o Hubarr.
2. O Hubarr lista os servidores de que esta conta é proprietária (os servidores apenas partilhados com ela ficam de fora: o seu token não dá acesso ao histórico, às transmissões nem aos utilizadores). Escolha o servidor e depois um dos seus endereços: primeiro os locais, depois os remotos; o relay do Plex é assinalado, porque limita a largura de banda.
3. **Usar este servidor** preenche o URL e o token e executa o teste; guarde.

O Hubarr guarda apenas o token do servidor, nunca o da sua conta Plex. Este aparece no Plex em **Authorized Devices**: se remover o Hubarr aí, ou se o Plex recusar o token, a página **Atividade** pede-lhe que volte a iniciar sessão com o Plex a partir das definições. Iniciar sessão no Hubarr com o Plex nunca substitui o token do serviço.

### Manualmente

1. Encontre o seu **token Plex** (`X-Plex-Token`): no Plex Web, abra o menu de um elemento qualquer, **Get Info → View XML**; o endereço da página que se abre termina em `X-Plex-Token=…`. Use o token do proprietário do servidor: as atualizações de versão só são comunicadas ao proprietário.
2. No Hubarr, abra **Definições → Serviços → Plex**, introduza o **URL** do servidor (por exemplo `http://plex:32400`) e o token.
3. **Testar** verifica a ligação; guarde.

Depois de configurar o Plex, também pode [importar os seus utilizadores e deixá-los iniciar sessão com o Plex](./utilizadores.md#contas-plex).

O Plex faz parte da [monitorização](./monitorizacao.md): estado, latência, versão e a atualização proposta pelo servidor.

Os cartazes passam pelo Hubarr e o token fica no servidor: o seu navegador nunca contacta diretamente o seu servidor Plex.
