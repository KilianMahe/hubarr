# Ligar o Prowlarr

O Hubarr controla o [Prowlarr](https://prowlarr.com) (API v1): indexadores, pesquisa em todos os indexadores, aplicações sincronizadas, definições e sistema. Estes ecrãs destinam-se aos administradores.

## Configurar o serviço

1. No Prowlarr, copie a **chave de API** (_Settings → General → Security_).
2. No Hubarr, abra **Definições → Serviços → Prowlarr**, introduza o **URL** pelo qual o Hubarr o alcança (por exemplo `http://prowlarr:9696`) e a chave de API.
3. **Testar** verifica a ligação; guarde.

::: tip Acesso de rede
O Hubarr chama o Prowlarr a partir do seu próprio contentor: `localhost` é o próprio Hubarr. Use o nome do serviço Docker ou o endereço da máquina anfitriã.
:::

## Indexadores

As páginas do Prowlarr são quatro separadores: **Indexadores**, **Pesquisa**, **Histórico** e **Aplicações**.

A página **Indexadores** tem as contagens por baixo do título (indexadores, ativados, aplicações sincronizadas) e **Pesquisar**, **Testar todos**, **Sincronizar aplicações** e **Adicionar** à direita (num menu **⋯** no telemóvel). Cada problema comunicado pelo Prowlarr é uma faixa colorida com **Ver registos** (administradores) e **Testar**. A tabela de indexadores mostra o nome com a sua privacidade e definição, o protocolo, as capacidades (distintivos **RSS**, **Pesquisa**), a prioridade, as consultas, as obtenções, as falhas (a vermelho acima de zero) e um ponto de estado; os indexadores desativados aparecem esbatidos. Um campo **Filtrar** restringe a lista aos indexadores ativados, desativados, torrent ou usenet. No telemóvel, cada indexador é um cartão com os seus distintivos de protocolo e privacidade (público a verde, semiprivado a laranja, privado a vermelho), o seu estado, os seus contadores, um interruptor e os botões **Editar**, **Testar** e **Eliminar**; **Adicionar** é o botão redondo por cima da dock.

- **Adicionar**: escolha uma definição no catálogo (pesquisa sem distinção de acentos, filtros por protocolo, privacidade, idioma e categoria) e, depois, preencha o nome, o perfil de aplicação, a prioridade, o redirecionamento, as etiquetas (**Nova** cria uma no momento) e os campos próprios do indexador. **Testar** antes de adicionar. No telemóvel, o formulário ocupa o ecrã, com **Testar**, **Cancelar** e **Guardar** fixos em baixo.
- **Linha de um indexador**: o menu **⋯** edita-o, testa-o, ativa-o ou desativa-o, ou elimina-o (um interruptor e botões nos cartões do telemóvel). O nome abre os seus **detalhes**: descrição, capacidades de pesquisa, categorias e histórico recente.
- **Testar todos**: cada indexador ativado é testado; os que falham são identificados com o motivo.
- **Sincronizar aplicações**: envia os indexadores para o Radarr, o Sonarr… e acompanha o comando até à sua conclusão.
- **Seleção**: assinale indexadores para os ativar, desativar, mudar o seu perfil, prioridade ou etiquetas, ou eliminá-los de uma vez.

As palavras-passe e chaves dos indexadores nunca são enviadas ao navegador: um campo secreto mostra `********` e mantém o seu valor a menos que o altere. Se alterar o endereço ou o tipo do indexador, introduza novamente o segredo: o Hubarr não envia o segredo guardado para um novo destino.

## Pesquisa

O separador **Pesquisa** consulta todos os indexadores ativados (ou apenas um) a partir de dois caracteres. Os resultados (título, indexador, tamanho, fontes, idade) ordenam-se por coluna; o título aponta para a página do indexador quando este a fornece. **Obter** envia o lançamento para o cliente de transferências do indexador.

A pesquisa exige acesso de **Escrita** ao Prowlarr: com **Leitura**, o separador e o botão **Pesquisar** ficam ocultos e o endereço da pesquisa reconduz aos indexadores.

## Aplicações

O separador **Aplicações** mostra um mosaico por cada aplicação para a qual o Prowlarr sincroniza os seus indexadores (Radarr, Sonarr…) e, depois, os perfis de sincronização, apenas para leitura (uma tabela num computador, um perfil por linha no telemóvel). Os administradores gerem-nos com **Gerir**, que abre as definições do Prowlarr abaixo.

## Definições e sistema

Estas páginas abrem-se a partir de **Definições → Serviços → Prowlarr**, botão **Definições** (separadores de grupos e, depois, separadores de páginas); um botão **Voltar às definições** permite regressar. As definições contêm:

| Página                     | Conteúdo                                                                    |
| -------------------------- | --------------------------------------------------------------------------- |
| Aplicações                 | Aplicações sincronizadas (nível de sincronização) e perfis de sincronização |
| Clientes de transferências | Clientes que o Prowlarr usa para as suas próprias obtenções                 |
| Notificações               | Notificações (obtenção, estado, atualização)                                |
| Etiquetas                  | Etiquetas e a sua utilização; uma etiqueta em uso não pode ser eliminada    |
| Geral                      | Host, segurança, proxy, registo (a chave de API não é mostrada)             |
| Interface                  | Formatos de data e hora, tema, idioma da interface do Prowlarr              |

O grupo **Sistema** mostra o estado e a saúde, as tarefas agendadas (execução a pedido), as cópias de segurança (criar, eliminar), as atualizações (num contentor, atualize a imagem) e os registos (nível, pesquisa); no telemóvel, as tarefas, as cópias de segurança, as etiquetas e os registos listam um elemento por linha. O separador **Histórico** lista as consultas, o RSS e as obtenções, paginados ou desde uma data (uma linha por evento no telemóvel).

## Resolução de problemas

- **"O Prowlarr não está a responder"**: o URL é inacessível a partir do contentor do Hubarr, ou o Prowlarr está parado. **Tentar novamente** volta a verificar.
- **Adição recusada**: a mensagem do Prowlarr é mostrada tal como está (endereço inválido, credenciais recusadas…).
- **Pesquisa demasiado longa**: o Prowlarr consulta cada indexador em direto; ao fim de 90 segundos, o Hubarr desiste e indica-o.
