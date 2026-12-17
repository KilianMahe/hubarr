# Ligar o Seerr

O Hubarr administra o [Seerr](https://github.com/Fallenbagel/jellyseerr) (antigo Jellyseerr / Overseerr): pedidos dos utilizadores, contas e permissões, definições, servidores Radarr e Sonarr, tarefas, cache e registos. Estes ecrãs estão reservados aos administradores. Os utilizadores com o nível **Pedido** podem [pedir títulos a partir de Descobrir](./descobrir.md#pedir-com-o-seerr), como o seu próprio utilizador do Seerr; a sua página de pedidos só lista os seus próprios pedidos (os do seu utilizador do Seerr), e o botão **Novo pedido** abre Descobrir.

## Configurar o serviço

1. No Seerr, copie a **chave de API** (_Settings → General → API Key_).
2. No Hubarr, abra **Definições → Serviços → Seerr**, introduza o **URL** (por exemplo `http://seerr:5055`) e a chave.
3. **Testar** verifica a ligação; guarde.

## Pedidos

No menu, **Pedidos** abre os pedidos do Seerr. Com o [BookOrbit](./bookorbit.md#pedidos-de-livros) também mostrado, **Pedidos** é um grupo com uma linha **Seerr** e uma linha **BookOrbit**, e um seletor no lugar de **Seerr**, sob o título da página, muda para os pedidos de livros (no telemóvel, sob o título).

A página abre nos pedidos **Pendentes**, do mais recente para o mais antigo. Separadores de estado com as respetivas contagens (chips no telemóvel), tipo (filmes ou séries) e ordenação (data do pedido ou da modificação), guardados no endereço da página, e ainda um campo que filtra a página por título ou requerente. Cada linha mostra o cartaz, o título, o tipo, o ano (e **pedido em 4K**), o requerente e há quanto tempo. Um pedido pendente tem um único seletor de **Destino**, **● Servidor · Perfil**, que lista os perfis de cada servidor Radarr ou Sonarr configurado no Seerr: vem preenchido com o servidor do pedido ou o predefinido (o servidor 4K para um pedido em 4K); uma escolha diferente é guardada antes de **Aprovar** (a pasta raiz acompanha o servidor). **Recusar** fica ao lado, e **Aprovar todos (N)** aprova todos os pedidos pendentes apresentados, cada um com o seu destino; no telemóvel, fica num banner **N pedidos por analisar** acima da lista. Num computador, os outros pedidos mostram o seu estado como um distintivo colorido (disponível, em curso, parcialmente disponível…); no telemóvel, como um ponto e uma etiqueta. O menu **⋯** **edita** um pedido (perfil de qualidade, pasta raiz, etiquetas do Radarr ou do Sonarr, requerente, temporadas), **volta a tentar** um pedido aprovado e **elimina** qualquer pedido. Num computador, **Utilizadores** abre a lista de contas.

## Utilizadores

Uma linha por utilizador num cartão arredondado, com o número de utilizadores ao lado do título: iniciais, nome, distintivo de função, e-mail, número de pedidos e data de registo (aparece um campo de pesquisa a partir de seis utilizadores); um clique na linha ou no nome abre a página do utilizador, e o caixote do lixo elimina a conta após confirmação. **Criar utilizador** (local), **Importar do Jellyfin** (só são propostas as contas ainda não importadas; ambos ficam no menu **⋮** no telemóvel). A página de um utilizador reúne, em cartões de linhas de definição, as suas definições (perfil, regiões e idiomas, quotas: limite e dias lado a lado), palavra-passe (pelo menos 8 caracteres), **permissões** (as permissões dependentes ficam a cinzento, como no Seerr; as de 4K só aparecem quando existe um servidor 4K), notificações e pedidos (um por linha, com um distintivo de estado); **Utilizadores**, acima dos separadores, leva de volta à lista, e cada formulário tem um botão **Cancelar** que repõe os valores guardados. A conta do proprietário nunca é alterada a partir do Hubarr, e uma conta de administrador não pode ser eliminada.

## Definições

As páginas de definições e de sistema do Seerr abrem a partir de **Definições → Serviços → Seerr**, botão **Definições**; um botão **Voltar às definições** leva de volta, e duas filas de separadores (definições, sistema, e depois as respetivas páginas) permitem alternar entre páginas.

- **Geral** e **Utilizadores predefinidos**: nome e URL da aplicação, regiões e idiomas, filtros, pedidos parciais; modos de início de sessão, quotas e permissões predefinidas.
- **Jellyfin**: definições só de leitura e **análise manual da biblioteca**.
- **Serviços**: servidores Radarr e Sonarr (adicionar, testar, editar, eliminar) e regras de substituição.
- **Tarefas e cache**, **Registos**, **Sobre**, **Atualizações** (notas de versão publicadas no GitHub).

As páginas de definições são cartões de linhas de definição (título à esquerda, campo ou interruptor à direita), com os botões de guardar à direita, por baixo dos cartões; os servidores e as regras são listados um por linha, com os distintivos **Predefinido** e **4K**; as tarefas, a cache e os registos são tabelas num cartão arredondado, um elemento por linha no telemóvel.

As chaves de API (a do Seerr, a do Jellyfin e as dos servidores Radarr/Sonarr) nunca são mostradas: o campo apresenta `********` e, se o deixar inalterado, a chave guardada é mantida.
