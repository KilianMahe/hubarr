# Utilizadores e acessos

O Hubarr pode ser partilhado: o administrador cria as contas e decide, serviço a serviço, o que cada pessoa pode fazer. As contas são geridas em **Definições → Utilizadores** (`/admin/settings/users`).

## Funções

| Função            | O que pode fazer                                                                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrador** | Tudo, em todos os serviços, além das definições do Hubarr (serviços, instâncias, utilizadores, apresentação, cópia de segurança, registos)                  |
| **Utilizador**    | Apenas os serviços que o administrador lhe abre, só de leitura ou de leitura e escrita. O painel, o calendário, a pesquisa e Descobrir mostram apenas esses |

O assistente de configuração cria o primeiro administrador. O Hubarr mantém sempre pelo menos um: um administrador não pode eliminar a sua própria conta nem retirar a sua própria função de administrador.

## Criar uma conta

1. Abra **Definições → Utilizadores** e selecione **Adicionar um utilizador**.
2. Introduza o endereço de email, um nome a mostrar opcional e uma **Palavra-passe temporária** (pelo menos 8 caracteres).
3. Escolha a função. Para um **Utilizador**, defina o acesso a cada serviço: **Nenhum**, **Leitura** ou **Escrita**, além de **Pedido** para o Seerr e **Pessoal** para o Plex, o Emby, o Jellyfin, o BookOrbit e o Audiobookshelf. Os botões **Todos:** aplicam Nenhum, Leitura ou Escrita a todas as linhas.
4. Selecione **Criar conta** e entregue à pessoa o email e a palavra-passe temporária. Esta pode alterar a palavra-passe no seu perfil.

## Contas Plex

Quando o [Plex](./plex.md) está configurado, **Definições → Utilizadores** mostra um cartão **Plex** por baixo da lista de contas.

### Importar do Plex

**Importar do Plex** lista o proprietário do servidor e os utilizadores com quem o servidor Plex é partilhado (lidos em plex.tv com o token do serviço Plex). Assinale os utilizadores a importar (**Selecionar tudo** assinala todas as linhas) e escolha depois a função e o acesso das contas que serão criadas.

| Linha               | O que a importação faz                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Novo**            | Cria uma conta com o endereço de email, o nome e o avatar do Plex, a função e o acesso escolhidos, e **sem palavra-passe local** |
| **Conta existente** | Uma conta Hubarr tem o mesmo endereço de email: é associada à conta Plex; a sua função, acesso e palavra-passe não mudam         |
| **Já importado**    | Atualiza o nome a mostrar e o avatar; o acesso não muda                                                                          |

- Um utilizador gerido do Plex Home não tem endereço de email: a sua conta recebe `plex-<id>@plex.invalid`, que pode alterar mais tarde.
- O avatar do Plex nunca substitui um avatar escolhido no perfil.
- Uma conta importada mostra **Plex · nome de utilizador** na lista e **Só início de sessão Plex** enquanto não tiver palavra-passe local. Para permitir também o início de sessão com palavra-passe, defina uma **Palavra-passe local** com **Editar**.
- Uma conta associada ao Plex não pode alterar a palavra-passe no seu perfil: é um administrador que a define com **Editar**.

### Iniciar sessão com Plex

Ative **Iniciar sessão com o Plex** para acrescentar um botão **Iniciar sessão com Plex** ao ecrã de início de sessão. Este abre uma janela do Plex onde a pessoa autoriza o Hubarr; o Hubarr abre então a sua sessão. Só as contas **importadas** podem iniciar sessão desta forma, e apenas enquanto a sua conta Plex **ainda tiver acesso ao servidor Plex**: uma partilha removida fecha esta porta de entrada. **Memorizar-me** aplica-se como com uma palavra-passe.

O Hubarr não guarda o token Plex da pessoa que inicia sessão: lê apenas a sua conta Plex e os servidores a que tem acesso e depois esquece-o. Se o navegador bloquear a janela do Plex, uma ligação por baixo do botão abre-a.

## Contas Emby e Jellyfin

Quando o [Emby](./emby.md) ou o [Jellyfin](./jellyfin.md) está configurado, **Definições → Utilizadores** mostra um cartão **Emby** (ou **Jellyfin**), que funciona como o do Plex.

### Importar do Emby ou do Jellyfin

**Importar do Emby** (**Importar do Jellyfin**) lista os utilizadores **ativos** do servidor, lidos com a chave de API do serviço; um utilizador desativado não é listado e um administrador do servidor é marcado como **Administrador do servidor**. Assinale os utilizadores a importar e escolha depois a função e o acesso das contas que serão criadas.

| Linha            | O que a importação faz                                                                                                                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Novo**         | Cria uma conta com o nome do utilizador do servidor, a função e o acesso escolhidos, **sem palavra-passe local** e com o endereço `emby-<id>@emby.invalid` (`jellyfin-<id>@jellyfin.invalid`), que pode alterar mais tarde |
| **Já importado** | O utilizador já está associado a uma conta (importado, ou escolhido como o seu [utilizador Emby ou Jellyfin](#utilizadores-emby-e-jellyfin)): atualiza o nome a mostrar; o acesso não muda                                 |

A associação é a mesma que a do **Utilizador Emby** (**Utilizador Jellyfin**) da conta: uma conta importada fica também associada para o progresso de visualização, e uma conta que associou manualmente pode iniciar sessão com o servidor. Um utilizador do servidor só pode estar associado a **uma** conta Hubarr.

Na lista, uma conta associada mostra uma etiqueta **Emby** (**Jellyfin**) e **Só início de sessão Emby** enquanto não tiver palavra-passe local.

### Iniciar sessão com Emby ou Jellyfin

Ative **Iniciar sessão com o Emby** (**Iniciar sessão com o Jellyfin**) para acrescentar o botão ao ecrã de início de sessão. Este mostra um formulário para o **nome de utilizador e a palavra-passe do servidor multimédia**; o Hubarr envia-os apenas ao servidor, nunca os regista e termina de imediato a sessão que o servidor abre: não guarda nenhum token. Com o Jellyfin, **Usar o Quick Connect** mostra um código de seis algarismos a introduzir numa aplicação Jellyfin com sessão já iniciada (menu **Quick Connect**); o Hubarr abre a sessão assim que o código é aprovado, desde que o Quick Connect esteja ativado no servidor. O código expira ao fim de 10 minutos.

- Só as contas **associadas** podem iniciar sessão desta forma, e apenas enquanto o seu utilizador estiver **ativo** no servidor: um utilizador desativado ou eliminado deixa de poder iniciar sessão.
- Uma associação só abre uma conta que não esteja mais bem protegida do que a conta do servidor multimédia: uma conta com **palavra-passe Hubarr**, e um administrador que também inicia sessão com o Plex ou por início de sessão único, recebem **Esta conta Hubarr está protegida** e iniciam sessão da forma habitual. Um administrador importado do Emby ou do Jellyfin, sem outra forma de entrar, continua a iniciar sessão assim. Associar a sua própria conta a um utilizador Emby ou Jellyfin para o progresso de visualização nunca permite, portanto, que esse utilizador entre nela.
- Uma palavra-passe errada, um utilizador sem conta Hubarr e um utilizador desativado recebem todos a mesma resposta, **Início de sessão recusado**: o Hubarr não revela se um nome de utilizador e uma palavra-passe são válidos no servidor multimédia.
- As tentativas são limitadas como no início de sessão com palavra-passe (5 tentativas por nome de utilizador a cada 15 minutos a partir de um mesmo endereço).
- **Memorizar-me** aplica-se como com uma palavra-passe; **Outros métodos de início de sessão** volta ao formulário de email.

## Início de sessão único (OpenID Connect)

O Hubarr pode iniciar a sessão das pessoas através de um fornecedor OpenID Connect: [Authentik](https://goauthentik.io/), [Authelia](https://www.authelia.com/), [Keycloak](https://www.keycloak.org/), [Pocket ID](https://pocket-id.org/) ou qualquer outro. O cartão **Início de sessão único (OpenID Connect)** de **Definições → Utilizadores** permite configurá-lo.

### Configurar o fornecedor

1. No fornecedor, crie uma aplicação (cliente) OpenID Connect para o Hubarr:
   - **Redirect URI**: o **URI de redirecionamento** mostrado no cartão do Hubarr (botão de cópia), por exemplo `https://hubarr.example.com/api/auth/oidc/callback`;
   - tipo de concessão **authorization code**, âmbitos `openid profile email`;
   - um cliente **confidencial** com segredo (enviado com `client_secret_basic`, ou `client_secret_post` se o fornecedor só aceitar esse), ou um cliente **público** sem segredo: o Hubarr usa sempre PKCE (S256);
   - tokens de ID assinados com uma chave assimétrica (RS256, PS256, ES256, EdDSA…): HS256 não é aceite.
2. No Hubarr, introduza o **URL do emissor** (o Hubarr lê `/.well-known/openid-configuration` a partir dele), o **ID de cliente** e, para um cliente confidencial, o **Segredo de cliente**; opcionalmente, um **Nome do fornecedor**, mostrado no botão (**SSO** se estiver vazio).
3. Ative **Iniciar sessão com o fornecedor** e selecione **Guardar**. O Hubarr verifica que o fornecedor responde antes de guardar.

| Fornecedor | URL do emissor                                               |
| ---------- | ------------------------------------------------------------ |
| Authentik  | `https://authentik.example.com/application/o/<application>/` |
| Authelia   | `https://auth.example.com`                                   |
| Keycloak   | `https://keycloak.example.com/realms/<realm>`                |
| Pocket ID  | `https://id.example.com`                                     |

O segredo nunca volta a ser mostrado: deixe o campo vazio para o manter ou assinale **Apagar o segredo guardado**. O URI de redirecionamento segue o endereço usado pelo navegador, incluindo o [prefixo de caminho](./reverse-proxy.md#sob-um-caminho-hubarr); se o Hubarr for acedido por outro endereço, defina o **URL público** em [Definições → Notificações](./notificacoes.md), que passa então a ter prioridade.

### Iniciar sessão com o fornecedor

O ecrã de início de sessão mostra **Iniciar sessão com** seguido do nome do fornecedor (por exemplo **Iniciar sessão com Authentik**). Este abre a página do fornecedor no mesmo separador; depois de iniciar sessão no fornecedor, a pessoa regressa ao Hubarr e a sua sessão é aberta. **Memorizar-me** aplica-se como com uma palavra-passe. O Hubarr encontra a conta:

1. pelo identificador da pessoa no fornecedor, depois de a conta estar associada;
2. caso contrário, por um endereço de email **verificado** (o `email_verified` do fornecedor): a conta Hubarr com esse endereço é associada ao fornecedor, com a função e o acesso inalterados, **apenas se não for um administrador e não tiver palavra-passe local** (uma conta importada de um servidor multimédia, por exemplo). Um endereço que o fornecedor não marca como verificado nunca associa uma conta;
3. uma conta de administrador, ou uma conta com palavra-passe, nunca é associada pelo endereço: o ecrã de início de sessão pede à pessoa que inicie primeiro sessão com a palavra-passe e que depois associe a conta a partir do perfil (ver abaixo);
4. caso contrário, a pessoa é informada de que o seu pedido foi enviado, e a conta **aguarda aprovação**.

### Associar a sua conta a partir do perfil

Quando o início de sessão único está ativado, o cartão **Início de sessão único** do perfil mostra **Associar a minha conta Authentik** (com o nome do fornecedor). O botão abre a página do fornecedor; depois de iniciar sessão no fornecedor, a pessoa regressa ao seu perfil, que mostra **Conta associada a Authentik**. A partir daí, **Iniciar sessão com Authentik** abre a sua sessão. Uma conta do fornecedor só pode estar associada a uma conta Hubarr; **Associar outra conta Authentik** substitui a associação.

### Aprovar contas

Uma pessoa desconhecida que inicia sessão cria um pedido em **Aprovação pendente**, no topo do cartão, e os administradores recebem uma única vez a [notificação](./notificacoes.md#eventos) **Conta a aguardar aprovação**. A linha mostra o nome e o endereço de email enviados pelo fornecedor (**endereço não verificado** quando não está verificado) e a última tentativa.

- **Aprovar** abre a função e o acesso da conta a criar, como numa importação. A conta fica **sem palavra-passe local**, com o endereço de email do fornecedor se nenhuma conta o usar ainda (caso contrário `oidc-<id>@oidc.invalid`, que pode alterar) e com o nome do fornecedor.
- **Recusar** remove o pedido; uma nova tentativa de início de sessão cria um novo.

Uma conta associada mostra o nome do fornecedor na lista e **Só início de sessão Authentik** (com o nome do fornecedor) enquanto não tiver palavra-passe local. Desativar o início de sessão oculta o botão e recusa qualquer início de sessão através do fornecedor; as contas associadas continuam associadas.

## Níveis de acesso

| Nível       | Significado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Nenhum**  | O serviço não aparece: nenhuma entrada de menu, nenhum cartão no painel, nenhuma entrada no calendário, nenhum resultado de pesquisa. As suas páginas reconduzem à página inicial                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Pessoal** | Plex, Emby e Jellyfin: o progresso de visualização da própria conta, no separador **O meu Plex** (**O meu Emby**, **O meu Jellyfin**) da página do serviço e no widget **Continuar a ver**; nada das outras páginas do servidor (transmissões, adicionados recentemente, bibliotecas, estatísticas, histórico, utilizadores). BookOrbit: as estatísticas de leitura da própria conta (separador **O meu BookOrbit** da página Atividade), com a chave pessoal do BookOrbit que guarda no seu perfil; nenhuma das páginas do BookOrbit. Audiobookshelf: as estatísticas de audição da própria conta (separador **O meu Audiobookshelf** da página Atividade), com a chave pessoal do Audiobookshelf que guarda no seu perfil; nenhuma das páginas do Audiobookshelf |
| **Leitura** | Consultar as páginas do serviço (biblioteca, fila, histórico, indexadores, pedidos…). As páginas ocultam os botões de ação                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Pedido**  | Apenas Seerr: **Leitura**, além de pedir filmes e séries em [Descobrir](./descobrir.md#pedir-com-o-seerr). A página do Seerr fica só de leitura e lista apenas os pedidos da própria pessoa                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Escrita** | Também agir: adicionar, editar, eliminar, lançar uma pesquisa, aprovar um pedido, pausar uma transferência…                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

- O acesso ao Radarr e ao Sonarr é definido **por instância**: um utilizador pode, por exemplo, escrever em "Filmes" e apenas ler "Filmes 4K".
- A lista para ver pertence a Descobrir: alterá-la exige **Escrita** no TMDB.
- Parar uma transmissão do Tracearr exige **Escrita** no Tracearr, tal como os perfis de utilizador do Tracearr na página [Atividade](./atividade.md#acesso); o progresso de visualização dos utilizadores de um servidor multimédia exige **Escrita** nesse servidor.
- **Pessoal** no Plex, no Emby ou no Jellyfin prevalece: a conta não tem então acesso ao Tracearr nem ao Tautulli, seja qual for a respetiva linha, já que estes mostram as transmissões de todos os utilizadores desses servidores.
- **Escrita** no Prowlarr permite gerir os indexadores (adicionar, editar, testar, ativar, eliminar), pesquisar nos indexadores e enviar um lançamento para um cliente de transferências, e lançar a sincronização das aplicações; com **Leitura**, o separador **Pesquisar** fica oculto; os outros comandos do Prowlarr (cópia de segurança, verificação de atualizações…) ficam reservados aos administradores.
- Com **Leitura** num cliente de transferências, os detalhes dos seus torrents e transferências Usenet não têm ações e os detalhes de um torrent ocultam os separadores **Trackers** e **Peers** (os endereços dos trackers contêm a passkey), na sua página e na página **Transferências**.
- Com **Leitura** numa instância Radarr, a página **Filmes** oculta os avisos do Radarr (estado, indexadores, importações bloqueadas), e uma coleção lista os seus filmes sem o perfil de qualidade e a pasta raiz usados para adicionar os que faltam.
- Com **Leitura** numa instância Sonarr, a página **Séries** oculta os avisos do Sonarr (estado, importações bloqueadas), e o separador **Ficheiros** de uma série lista os ficheiros sem as ações. Com **Leitura** no Radarr ou no Sonarr, o separador **Definições** de um filme ou de uma série fica oculto.
- Com **Leitura**, o estado de monitorização de um filme, série, temporada ou episódio continua visível mas não pode ser alterado.
- Algumas páginas ficam **reservadas aos administradores** seja qual for o acesso: as páginas de definições e de sistema de cada serviço (administração Radarr/Sonarr, definições e sistema do Prowlarr, utilizadores, definições e tarefas do Seerr) e todas as definições do Hubarr. Num separador **Servidor** do Radarr ou do Sonarr, a versão do serviço só é mostrada aos administradores.

O Hubarr verifica cada pedido no servidor: ocultar um botão é apenas uma comodidade, e um utilizador sem o direito recebe uma mensagem "Não permitido".

## Utilizador Seerr para pedidos

Um pedido feito a partir de Descobrir é enviado ao Seerr **como o utilizador Seerr associado à conta Hubarr**: aplicam-se as permissões Seerr, a aprovação automática e a quota desse utilizador. Quando o Seerr está configurado, **Editar** mostra **Utilizador Seerr para pedidos**:

- **Automático** (predefinição): o utilizador Seerr com a mesma conta Plex (contas importadas) ou, caso contrário, com o mesmo endereço de email. O campo mostra quem foi encontrado.
- Um utilizador Seerr escolhido: sempre esse.

Sem associação, o pedido é enviado apenas com a chave de API do Seerr, como administrador do Seerr: o Seerr aprova-o então como um pedido seu.

## Conta Tracearr

Quando o Tracearr está configurado, **Editar** mostra **Conta Tracearr**: a conta Tracearr cujas reproduções marcam os filmes e episódios como **Visto** para esta conta Hubarr (ver [Tracearr](./tracearr.md#visto)). Só um administrador a escolhe, e uma conta Tracearr só pode estar associada a uma conta Hubarr, para que ninguém possa ver o que outra pessoa vê. **Nenhuma** desfaz a associação e esquece as reproduções importadas.

## Utilizadores Emby e Jellyfin

Quando o Emby está configurado, **Editar** mostra **Utilizador Emby**: o utilizador Emby cujo progresso de visualização aparece no separador **O meu Emby** da [página Emby](./emby.md#na-pagina-atividade) para esta conta (**Nenhum** por predefinição). Quando o Jellyfin está configurado, **Utilizador Jellyfin** faz o mesmo para a [página Jellyfin](./jellyfin.md#na-pagina-atividade); cada servidor tem a sua própria associação. Só um administrador o escolhe, para que ninguém possa ver o que outra pessoa está a ver. O mesmo utilizador também [inicia sessão com o Emby ou o Jellyfin](#iniciar-sessao-com-emby-ou-jellyfin) quando esta opção está ativada, pelo que um utilizador do servidor só pode estar associado a uma conta. O Plex não precisa desta escolha: uma conta importada do Plex ou que iniciou sessão com o Plex já está associada à sua conta Plex.

## Alterar ou remover uma conta

- **Editar** altera o email, o nome, a função, o acesso, o utilizador Seerr, o utilizador Emby e o utilizador Jellyfin. O novo acesso aplica-se de imediato, sem ser preciso iniciar sessão de novo.
- Uma **Nova palavra-passe temporária** termina as sessões abertas da conta.
- **Eliminar** remove a conta e termina as suas sessões. Remover uma instância Radarr ou Sonarr remove também o acesso concedido a ela.
