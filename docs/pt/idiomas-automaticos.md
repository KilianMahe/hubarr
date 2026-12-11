# Idiomas automáticos (Plex)

O Plex memoriza a faixa de áudio e as legendas que cada utilizador escolhe, mas episódio a episódio: mudar uma série para inglês com legendas em português num episódio deixa os seguintes nas faixas predefinidas. Com os **idiomas automáticos**, o Hubarr aplica a mesma escolha aos outros episódios da série, apenas para esse utilizador. A ideia vem do [Plex-Auto-Languages](https://github.com/JourneyDocker/Plex-Auto-Languages) (MIT); o Hubarr tem a sua própria implementação.

As definições estão em **Definições → Automatização → Idiomas automáticos** (`/admin/settings/automation/plex-languages`, administradores). A funcionalidade precisa do serviço [Plex](./plex.md) e está **desativada por predefinição**.

## Como funciona

- **Reprodução**: quando alguém reproduz um episódio, o Hubarr lê as faixas escolhidas nele com o token Plex dessa pessoa e define as faixas correspondentes nos outros episódios da série. As mudanças de faixa durante a reprodução também são detetadas. Uma escolha já aplicada não volta a ser aplicada.
- **Novos episódios** (opcional, ativado por predefinição): quando o Plex adiciona um episódio, cada utilizador recebe as faixas do último episódio da série que viu, se o novo episódio estiver dentro do âmbito indicado abaixo. Os utilizadores que não viram a série não são afetados.
- **Utilizadores**: o proprietário do servidor e todos os utilizadores com quem o servidor Plex é partilhado, cada um com o seu próprio token (lido no plex.tv, nunca enviado ao navegador). As escolhas de cada utilizador só alteram as suas próprias faixas.

O Hubarr escuta os eventos do Plex através de uma ligação WebSocket. Quando a ligação não está disponível, verifica as reproduções em curso a cada 30 segundos; os novos episódios são então configurados na reprodução seguinte. O estado é apresentado sob o título da secção: **À escuta do Plex**, **Ligação ao Plex indisponível** ou **Parado**.

## Correspondência das faixas

Para cada episódio, o Hubarr escolhe a faixa mais próxima da escolhida:

- **Áudio**: o mesmo idioma; uma faixa de audiodescrição ou de comentários apenas se foi isso o escolhido; depois, o mesmo codec, a mesma configuração de canais e o mesmo título pontuam mais. Quando todas as candidatas têm o mesmo título, uma faixa estéreo escolhida prefere uma faixa surround.
- **Legendas**: o mesmo idioma, legendas forçadas se foram escolhidas legendas forçadas, SDH (para surdos) se foram escolhidas SDH; depois, o mesmo título e o mesmo codec. Com as legendas desativadas, só são mantidas as legendas forçadas no idioma do áudio; caso contrário, as legendas são desativadas.

Um episódio sem faixa correspondente mantém as suas próprias faixas.

## Definições

| Definição                     | Significado                                                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Episódios atualizados         | **Episódios seguintes da série** (predefinição), **Temporada inteira** ou **Série inteira**                            |
| Seguir também as legendas     | Desativado: apenas a faixa de áudio é transferida                                                                      |
| Configurar os novos episódios | Aplica as faixas do último episódio visto aos episódios recém-adicionados                                              |
| Notificar cada alteração      | Envia uma [notificação](./notificacoes.md) **Ação automática** por cada série atualizada (desativado por predefinição) |
| Utilizadores                  | Um interruptor por utilizador Plex: desativado, as suas faixas nunca são alteradas                                     |

Uma conta Hubarr ligada ao Plex (consulte [Contas Plex](./utilizadores.md#contas-plex)) também pode desativar a funcionalidade para si própria em **Perfil → Idiomas automáticos**; o interruptor aparece então desativado na lista de utilizadores.

**Últimas alterações** lista as 20 últimas alterações: série, utilizador, faixas escolhidas, episódio de referência, origem (reprodução ou novo episódio) e número de episódios alterados.
