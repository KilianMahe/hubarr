# Primeiro arranque

No primeiro arranque, o Hubarr abre o seu assistente de configuração: enquanto a conta de administrador não existir, todas as páginas levam de volta a ele. O assistente tem cinco passos, indicados no topo do ecrã.

## 1. Boas-vindas

O ecrã de boas-vindas apresenta o que o Hubarr abrange: bibliotecas (Radarr, Sonarr, Lidarr, Chaptarr), descoberta e pedidos (TMDB, Seerr), transferências (clientes torrent e Usenet, Gluetun), indexadores e legendas (Prowlarr, Bazarr), atividade (Plex, Emby, Jellyfin, Tautulli, Tracearr) e monitorização (disponibilidade dos serviços, TrueNAS, notificações, resumo semanal).

O assistente abre no idioma do seu navegador quando o Hubarr o suporta, e em inglês caso contrário. Escolha o idioma da interface no canto superior direito, com cada idioma listado pelo seu próprio nome: passa a ser o idioma predefinido da instância. Enquanto nenhum idioma tiver sido escolhido, cada navegador usa o seu.

## 2. Conta de administrador

Introduza um endereço de e-mail, um nome de apresentação opcional e uma palavra-passe com pelo menos 8 caracteres, escrita duas vezes. A conta é criada e a sessão é iniciada de imediato.

A partir daí, os dois primeiros passos ficam fechados de vez: os seguintes são páginas de administrador comuns.

## 3. Serviços

Ligue os serviços que utiliza: é a lista de serviços das [definições](./definicoes.md), com o endereço e a chave de cada serviço, um teste de ligação antes de guardar, e várias instâncias para o Radarr, o Sonarr e o Lidarr. O passo é opcional: **Saltar este passo** avança enquanto nada estiver ligado, **Continuar** assim que houver um serviço ligado.

## 4. Preferências

Escolha a página aberta à chegada, o fuso horário (o do servidor, por predefinição) e os formatos de data e hora; uma pré-visualização mostra o resultado. Nada é guardado se não alterar nada. O tema continua a ser uma escolha de cada navegador (botão no canto superior direito), e o resto da apresentação (menu, dock, frequências de atualização, disposição do início) define-se em **Definições → Apresentação**.

## 5. Concluído

Um resumo lista os serviços ligados (com o número de instâncias quando há várias) e, em seguida, **Ir para o início** ou **Abrir as definições** (utilizadores, notificações, cópia de segurança…).

Os passos **Serviços**, **Preferências** e **Concluído** continuam acessíveis aos administradores em `/setup/services`, `/setup/preferences` e `/setup/fin`.

## Menu lateral

Num computador, o menu lateral está sempre visível; não há barra superior, cada página tem o seu próprio título. De cima para baixo:

- o logótipo e a versão, depois a lupa da **pesquisa global** (`Ctrl+K`) e o sino das notificações, lado a lado;
- **Início**, **Descobrir**, **Calendário**, **Resumo semanal** e **Pedidos**;
- **Biblioteca** (**Bibliotecas** quando contém várias entradas): **Filmes** e **Séries**, uma linha por instância Radarr ou Sonarr, cada uma com o seu quadrado de cor (uma ligação direta quando há uma única instância), **Música**, **Livros** e **Manutenção** (administradores);
- **Fluxo**: **Transferências** (a página que reúne todos os clientes), **Indexadores** (Prowlarr), **Legendas** (Bazarr) e **Atividade** (Tautulli, Tracearr, Plex, Emby, Jellyfin);
- **Infraestrutura**: **TrueNAS** e **Serviços** (administradores: quantos serviços respondem, uma ligação para a **Monitorização**);
- em baixo, a sua conta (avatar, nome e função), depois o botão **Definições** (administradores) e o botão claro/escuro.

A entrada da página atual fica destacada. Os contadores ficam numa pequena pastilha à direita da respetiva entrada: pedidos pendentes, transferências ativas e a velocidade de transferência em direto (**↓ 22 MB/s**), transmissões em reprodução (com um ponto verde), o número de filmes ou séries de cada instância, e quantos serviços respondem. Um serviço ou instância inacessível, ou uma contagem de **Serviços** com um incidente, fica a vermelho. Um serviço desativado, ou desmarcado em **No menu** em **Definições → Apresentação**, não aparece.

Cada conta pode também organizar o seu próprio menu em **No menu** (**Perfil → Preferências de apresentação**, num computador): reordenar as secções **Biblioteca**, **Fluxo** e **Infraestrutura**, e as entradas dentro de cada secção (uma entrada fica na sua secção), arrastando uma linha pela pega ou com os botões Mover para cima/Mover para baixo; ocultar uma entrada ou uma secção inteira com o botão do olho. **Início** fica sempre no topo. **Menu predefinido** repõe a ordem predefinida com tudo visível. A escolha acompanha a sua conta em todos os dispositivos e não altera nada para as outras contas. Só se aplica às entradas que a sua conta vê: uma entrada oculta em **Definições → Apresentação** ou que a sua conta não pode ler nunca volta a aparecer, e um serviço ativado mais tarde aparece no seu lugar predefinido.

Um clique na sua conta abre o respetivo menu: **O meu perfil**, **Sobre** (a [página Sobre](#pagina-sobre), com um ponto quando há uma nova versão), **Recolher a barra lateral** e **Terminar sessão**.

O menu pode ser recolhido numa coluna estreita de ícones, a partir do menu da conta ou com a tecla `[`: o nome de cada entrada aparece ao passar o rato, os contadores e incidentes tornam-se um ponto no ícone, e **Filmes**, **Séries** ou **Atividade** abrem as suas instâncias num pequeno menu. Cada navegador memoriza a escolha. Numa janela com menos de 1280 px de largura, o menu recolhe-se sozinho; `[` abre-o durante a sessão sem alterar a escolha guardada.

As janelas com separadores (a ficha de um torrent, a ficha de um indexador) mantêm o mesmo tamanho de um separador para o outro: só o conteúdo se desloca. Atrás de qualquer janela, a página fica escurecida e ligeiramente desfocada (sem desfocagem quando o sistema pede para reduzir a transparência).

## Início

**Início** reúne cinco páginas: **Painel**, **Descobrir**, **Explorador**, **Lista para ver** e **Calendário**. Num computador, o menu lateral leva ao painel, a Descobrir e ao calendário, e Descobrir, Explorador e Lista para ver estão ligados por separadores; no telemóvel, o painel e o calendário estão na dock, e Descobrir está na página **Mais**. Cada página mantém o seu endereço (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). Descobrir, Explorador e Lista para ver aparecem quando o TMDB está configurado, o calendário quando o Radarr ou o Sonarr está; Descobrir (com Explorador e Lista para ver) e o calendário podem ser ocultados em **Definições → Apresentação**. A página inicial escolhida nas definições (`/`, também aberta pelo logótipo) não muda.

## No telemóvel

A interface adapta-se aos ecrãs estreitos:

- **Dock**, uma barra flutuante na parte inferior de todos os ecrãs: até quatro entradas fixadas, depois **Mais**. Por predefinição **Início**, **Filmes** e **Séries** (a última instância que abriu), **Calendário**; cada conta escolhe as suas em **Na dock** (**Perfil → Preferências de apresentação**, também em **Definições → Apresentação** para os administradores): qualquer entrada do menu, pela ordem que escolher (arraste uma linha pela pega, ou use os botões Mover para cima/Mover para baixo). A escolha acompanha a sua conta em todos os dispositivos. A página atual aparece como uma pastilha colorida com o seu nome, as outras como ícones. Uma entrada fixada cujo serviço não está configurado, ou que está oculta do menu, fica fora da dock mas continua fixada, marcada como **Indisponível**, até a remover. A dock afasta-se durante uma seleção múltipla e na página de um filme ou de uma série, que tem a sua própria barra de ações.
- Página **Mais**: notificações e pesquisa global ao lado do título, um cartão com a sua conta (perfil, **Definições** para os administradores, terminar sessão), depois cartões com contadores: **Bibliotecas** (Filmes, Séries, Música, Livros, uma linha por instância, e Manutenção para os administradores), **Fluxo** (Transferências, Indexadores, Legendas, Atividade), **Infraestrutura** (TrueNAS, Serviços para os administradores) e **Explorar** (Descobrir, Pedidos, Resumo semanal). Os administradores veem quantos serviços não estão ativados, com **Gerir** a levar a **Definições → Serviços**. Em baixo, **Aplicação** (Sobre, claro/escuro) e a versão. Uma página aberta a partir daí tem um botão de retrocesso ao lado do título.
- **Título da página e separadores**: não há barra superior; cada página mostra o seu título, e um serviço com várias páginas (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) mostra-as como separadores por baixo do título, com deslocamento lateral. A ação principal (adicionar um filme, uma série, um indexador, um NZB) é um botão flutuante redondo acima da dock.
- **Definições**: na página **Definições**, os separadores contêm os seus grupos e a secção apresentada é indicada por baixo do título. Nas páginas de definições de um serviço, os separadores contêm os grupos (perfis, integrações, geral, sistema…): um toque num grupo lista as suas páginas.
- **Separador Servidor** (Radarr, Sonarr): versão do serviço, contadores da biblioteca, outras páginas da instância e comandos. A configuração do serviço abre a partir de **Definições → Serviços**.
- **Pesquisa**: numa biblioteca, o respetivo campo de pesquisa fica por baixo do título; a pesquisa global está no painel (lupa) e na página **Mais**.
- **Toque prolongado** num filme, numa série ou num torrent: fica selecionado; uma barra no topo mostra quantos elementos estão selecionados, «selecionar tudo» e uma forma de sair da seleção, enquanto as ações ficam em baixo. Um toque curto adiciona ou remove então um elemento.
- **Puxe para baixo** no topo de uma biblioteca ou de uma lista de transferências para a atualizar.
- **Página de um filme ou de uma série**: as pesquisas e a atualização ficam na página, por baixo do botão de monitorização; o botão flutuante edita o filme e, numa série, o botão do relâmpago reúne a mudança de nome, os ficheiros e a edição.
- As mensagens de confirmação aparecem no topo do ecrã.

## Página Sobre

A página **Sobre** (`/a-propos`), aberta a todas as contas a partir de **Sobre** no menu da conta, na parte inferior do menu lateral (**Sobre** na página **Mais** no telemóvel), reúne a versão, a ligação **Ajuda** (esta documentação, no idioma da interface), o **Código-fonte**, a **Licença** (AGPL-3.0-or-later), os avisos e créditos (o Hubarr inspira-se no Prismarr) e as principais bibliotecas de código aberto em que o Hubarr se baseia. O ecrã de início de sessão mantém a sua própria ligação **Código-fonte**.

### Aviso de nova versão

Os administradores veem também um cartão **Atualizações** na página Sobre. Quando é publicada uma nova versão do Hubarr, aparece um ponto na sua conta, na parte inferior do menu lateral, e em **Sobre** no respetivo menu (na entrada **Sobre** da página **Mais** no telemóvel), e o cartão mostra a nova versão, a sua data de publicação, as suas notas de versão e uma ligação para a versão no GitHub; a [notificação](./notificacoes.md) **Nova versão do Hubarr** é enviada uma vez por versão. Caso contrário, o cartão indica se o Hubarr está atualizado ou porque não é verificado.

O Hubarr lê a versão mais recente do seu repositório público no GitHub juntamente com as [atualizações dos serviços](./monitorizacao.md#versoes-e-atualizacoes), a cada 6 horas, e apenas quando **Procurar atualizações no GitHub** está assinalado (**Definições → Automatização → Monitorização**): desmarcado, o Hubarr nunca contacta o GitHub. As pré-versões nunca são propostas, e uma versão de desenvolvimento ou uma imagem construída localmente nunca é verificada. A atualização fica nas suas mãos: obtenha a nova imagem (ver [Instalação](./instalacao.md)).

## Iniciar sessão

O ecrã de início de sessão, tal como o assistente de configuração, é um cartão centrado sobre o gradiente índigo da saudação do início, com o botão claro/escuro no canto superior direito e a licença e a ligação **Código-fonte** por baixo. Pede o endereço de e-mail e a palavra-passe. Após **5 falhas em 15 minutos**, o início de sessão fica bloqueado para essa conta e esse endereço IP até ao fim do intervalo. Após 10 tentativas na mesma conta a partir de qualquer endereço, cada nova tentativa aguarda um tempo que duplica (até 1 minuto), exceto a partir dos endereços a partir dos quais a conta iniciou sessão nos últimos 30 dias (ver [Resolução de problemas](./resolucao-de-problemas.md)).

«Memorizar-me» mantém a sessão aberta durante 7 dias após a sua última visita, mesmo depois de fechar o navegador.

## Palavra-passe esquecida

Não há reposição por e-mail. A partir da máquina que aloja o Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

O comando pede a nova palavra-passe duas vezes, sem a mostrar, e depois fecha todas as sessões da conta.
