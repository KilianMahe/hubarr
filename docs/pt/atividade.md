# Atividade

A página **Atividade** (`/activite`) reúne tudo o que os seus servidores multimédia comunicam: [Tracearr](./tracearr.md), [Tautulli](./tautulli.md), [Plex](./plex.md), [Emby](./emby.md) e [Jellyfin](./jellyfin.md). Tem uma única entrada no menu, na dock e na página **Mais**, mostrada assim que um destes serviços está configurado e visível no menu. O seu distintivo conta as transmissões em curso. Mostra também as suas estatísticas de leitura no [BookOrbit](./bookorbit.md#estatisticas-de-leitura) e as suas estatísticas de audição no [Audiobookshelf](./audiobookshelf.md#estatisticas-de-audicao), nos separadores **O meu BookOrbit** e **O meu Audiobookshelf**.

## Uma página, dados combinados

A página tem separadores, no topo num computador e numa fila por baixo do título num telemóvel. Os quatro primeiros separadores combinam todas as fontes que a sua conta pode ler:

- **Resumo** (`/activite`): seis mosaicos (reproduções, tempo de visualização e espetadores de hoje, reproduções e espetadores dos últimos 30 dias e, depois, os alertas do Tracearr em 7 dias, ou as transmissões em curso sem o Tracearr), as transmissões em curso com **Ver tudo**, o resumo de visualização numa **semana**, num **mês** ou num **ano** (tempo de visualização, reproduções, espetadores, percentagem transcodificada, principais espetadores, filmes, séries e clientes) e as últimas reproduções com **Ver tudo**.
- **Em reprodução** (`/activite/en-cours`): um cartão por transmissão, atualizado a cada 10 segundos e, depois, as últimas adições de cada servidor multimédia (e as bibliotecas do Plex).
- **Estatísticas** (`/activite/statistiques`): numa semana, num mês ou num ano, para todos os espetadores ou para um deles. Seis mosaicos (reproduções, tempo de visualização, espetadores, percentagem transcodificada, pico de transmissões simultâneas, dia mais movimentado) e, depois, reproduções por dia (por semana num ano), por hora, por dia da semana, por plataforma, o pico diário de transmissões simultâneas, reproduções por espetador, a repartição entre Direct Play, Direct Stream e transcodificação, e os principais espetadores, filmes, séries e clientes.
- **Histórico** (`/activite/historique`): todas as reproduções, da mais recente para a mais antiga, 25 de cada vez com **Carregar mais**. Uma reprodução abre os seus detalhes: espetador (uma ligação para o seu perfil no Tracearr quando o Tracearr o conhece), fontes, servidor, leitor e dispositivo, início e fim, tempo visto face à duração, progresso, **Visto**, qualidade, modo de reprodução e débito quando uma fonte os fornece; **Abrir o título** abre a sua vista rápida.

Os outros separadores pertencem a uma aplicação e só aparecem quando esta existe:

- **O meu Plex**, **O meu Emby**, **O meu Jellyfin**: o seu próprio progresso de visualização em cada servidor (ver [Plex](./plex.md#o-meu-plex)).
- **O meu BookOrbit** (`/activite/mon-bookorbit`): as suas estatísticas de leitura no BookOrbit, atuais e dos últimos 12 meses ou do ano que escolher, os seus livros em curso, a continuação das suas séries e o seu histórico de leitura, lidas com a chave de API pessoal do seu perfil (ver [BookOrbit](./bookorbit.md#estatisticas-de-leitura)). Quando é o único separador, a página mostra-o sozinho.
- **O meu Audiobookshelf** (`/activite/mon-audiobookshelf`): as suas estatísticas de audição no Audiobookshelf, atuais e dos últimos 12 meses ou do ano que escolher, os seus livros em curso e os livros que terminou, lidas com a chave de API pessoal do seu perfil (ver [Audiobookshelf](./audiobookshelf.md#estatisticas-de-audicao)). Quando é o único separador, a página mostra-o sozinho.
- **Utilizadores**: os utilizadores do Tracearr, com o seu perfil e, depois, o progresso de visualização de todos os utilizadores do Plex, Emby e Jellyfin, para as contas com acesso de **Escrita** a essa fonte.
- **Comparação**: a comparação de utilizadores do Tracearr (ver [Tracearr](./tracearr.md#comparacao)).
- **Tautulli**: as estatísticas detalhadas, gráficos, histórico, bibliotecas e utilizadores do Tautulli (ver [Tautulli](./tautulli.md#o-separador-tautulli)).

## Filtrar por servidor

Quando as fontes conhecem mais do que um servidor, um seletor **Todos · Plex · Emby…** no canto superior direito (por baixo do título num telemóvel) restringe os quatro separadores combinados a um servidor; a escolha acompanha-o de um separador para o outro. Os servidores são reconhecidos pelo nome: o servidor a que o Tracearr chama "Sala" e o servidor Plex cujo nome é "Sala" são o mesmo.

## Como as reproduções são combinadas

A mesma reprodução é muitas vezes comunicada várias vezes: o Tracearr, o Tautulli e o Plex veem todos um filme visto no Plex. O Hubarr mostra-a uma só vez, com cada fonte que a viu como um ponto (e **3 fontes** na linha). Duas reproduções são a mesma quando:

- dizem respeito ao mesmo título (filme, ou série e episódio);
- vêm do mesmo servidor, quando as duas fontes o indicam;
- os seus horários se sobrepõem, com uma margem de 10 minutos (o Plex só data o fim de uma reprodução: o seu início é estimado a partir da duração do título);
- o espetador tem o mesmo nome (sem distinguir maiúsculas); quando os nomes diferem, as reproduções só são combinadas se não houver outro candidato.

Duas reproduções da mesma fonte nunca são combinadas. A reprodução combinada obtém cada campo da fonte mais rica: Tracearr, depois Tautulli, depois Plex e, por fim, Emby e Jellyfin.

As transmissões em curso são combinadas da mesma forma. Só o Tracearr pode **parar uma transmissão**: o botão aparece, para as contas autorizadas a escrever no Tracearr, numa transmissão que o Tracearr vê.

## Profundidade e atualidade

As estatísticas, o resumo e o histórico são calculados pelo Hubarr a partir do histórico de cada fonte nos últimos **365 dias**, até às últimas **5000 reproduções por fonte** (a página indica-o quando uma fonte tem mais). O histórico de cada fonte é copiado para a base de dados do Hubarr: a primeira visita lê o período inteiro e, depois, só são pedidas as reproduções posteriores à mais recente (no máximo uma vez por minuto), e cada fonte é lida por inteiro uma vez por dia em segundo plano para descartar as reproduções nela eliminadas. O histórico combinado é mantido durante um minuto. Uma fonte que não responde mantém a sua última cópia; uma que nunca respondeu fica de fora até à próxima leitura, a página identifica-a e as suas reproduções faltam entretanto. Os dias e as horas seguem o fuso horário do servidor do Hubarr (`TZ`).

O Emby e o Jellyfin não guardam histórico de reprodução sem um plugin: alimentam as transmissões em curso, não as estatísticas.

## Acesso

Cada separador usa apenas as fontes que a conta pode ler. Uma conta com o nível de acesso [**Pessoal**](./utilizadores.md#niveis-de-acesso) no Plex, Emby ou Jellyfin só tem o seu separador **O meu Plex**, **O meu Emby** ou **O meu Jellyfin**, seja qual for o seu acesso ao Tracearr e ao Tautulli, que vigiam esses servidores; os outros separadores reconduzem-na ao primeiro que pode abrir. **Utilizadores** e os perfis de utilizador exigem acesso de **Escrita**: ao Tracearr para os perfis do Tracearr, ao Plex, Emby ou Jellyfin para o progresso dos utilizadores desse servidor; as ligações para um perfil (estatísticas, resumo, comparação, detalhes de uma reprodução) só aparecem com esse acesso. **Comparação** só exige leitura do Tracearr. **O meu BookOrbit** requer pelo menos o nível de acesso **Pessoal** no BookOrbit e uma chave pessoal do BookOrbit guardada no perfil. Do mesmo modo, **O meu Audiobookshelf** requer pelo menos o nível de acesso **Pessoal** no Audiobookshelf e uma chave pessoal do Audiobookshelf.

## Endereços antigos

As antigas páginas de cada serviço levam ao separador correspondente: `/tracearr…`, `/tautulli…`, `/plex…`, `/emby…`, `/jellyfin…` (incluindo `…/moi` e `…/suivi`), por isso os marcadores continuam a funcionar.
