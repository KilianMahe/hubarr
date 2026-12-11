# Sugestões de limpeza

Os filmes e as séries que ocupam espaço sem serem vistos, ou que toda a gente já viu, são fáceis de esquecer. A página **Limpeza** (`/nettoyage`, administradores) lista-os, ordenados pelo espaço que libertariam, e permite eliminá-los, deixar de os monitorizar ou excluí-los. **Nada é alguma vez eliminado automaticamente**: cada ação é confirmada.

A página é o separador **Limpeza** da página **Manutenção**, no fim da secção **Biblioteca** do menu lateral (em telemóvel: **Mais › Biblioteca › Manutenção**), para os administradores com Radarr ou Sonarr. O outro separador é [Ficheiros órfãos](./ficheiros-orfaos.md).

## De onde vêm as reproduções

- **Tracearr**: as reproduções que o Hubarr copia do Tracearr para as contas associadas a um utilizador Tracearr (ver [Tracearr](./tracearr.md)).
- **Plex**: o estado "visto" e a última reprodução de cada utilizador do servidor Plex (proprietário e utilizadores partilhados), lidos com o token próprio de cada utilizador.

Pelo menos uma delas tem de estar configurada: sem reproduções, todos os títulos pareceriam não vistos, por isso a página não mostra nada. O Emby e o Tautulli não são utilizados.

## Regras

Definidas em **Definições › Automatização › Limpeza**:

- **Sugerir o que não é visto há muito tempo** (ativado por predefinição, 12 meses): nenhuma reprodução por ninguém durante N meses. Um título adicionado durante esse período não é sugerido, nem uma série com um episódio emitido durante esse período (uma nova temporada ainda não teve tempo de ser vista).
- **Sugerir o que todas as contas escolhidas viram por completo** (desativado por predefinição): escolha contas Hubarr associadas ao Plex ou ao Tracearr. Um filme tem de ser visto por cada uma delas; uma série é sugerida na íntegra quando viram todas as temporadas em disco (exceto os especiais), caso contrário temporada a temporada. Considera-se que uma conta viu um título quando qualquer uma das suas fontes o indica. Se uma conta escolhida já não tiver nenhuma fonte, a regra não sugere nada e a página indica-o.

Proteções, que mantêm um título fora da lista:

- **Etiquetas protegidas**: etiquetas do Radarr e do Sonarr, por nome (maiúsculas e minúsculas ignoradas);
- **Pedidos Seerr poupados**: um título pedido no Seerr há menos de N dias (30 por predefinição, 0 para desativar). Se o Seerr não responder, o cálculo falha em vez de sugerir um título que acabou de ser pedido;
- **Títulos excluídos**: títulos que excluiu da página; retire um da lista para o voltar a ver. Excluir uma série abrange também as suas temporadas.

## Cálculo

O cálculo é executado em segundo plano como a tarefa agendada **Sugestões de limpeza** (**Definições › Automatização › Tarefas**, desativada por predefinição, de hora a hora até a cada 24 horas), ou a partir de **Recalcular** na página. O resultado é guardado até ao cálculo seguinte. Se uma fonte configurada (Plex, Seerr) não responder, o cálculo falha e o resultado anterior mantém-se, com um banner: uma vista parcial poderia fazer títulos vistos parecerem não vistos. Uma instância Radarr ou Sonarr inacessível é ignorada e indicada num banner.

## A página

- Cabeçalho: quando o resultado foi calculado, **Recalcular** e um botão para as regras.
- Indicadores: espaço recuperável, número de sugestões, nunca vistos, vistos por todos (os dois últimos filtram a lista). Dois filtros: **Todos / Filmes / Séries** (as temporadas contam como séries; os indicadores acompanham-no) e **Todos / Nunca vistos / Vistos por todos**. A lista mostra 50 títulos por página.
- Uma linha por título (ou temporada): cartaz, instância, ano, última reprodução e quem o viu, o motivo, **Não monitorizado** quando o título já não é monitorizado, e o seu tamanho. Toque numa linha para a selecionar; o menu de uma linha abre a página do título ou inicia uma ação.
- Com uma seleção, a barra de seleção flutuante mostra o tamanho selecionado e aplica **Eliminar**, **Deixar de monitorizar** ou **Excluir** a todos os títulos selecionados, um após o outro.

## Ações

Cada ação abre uma confirmação que lista os títulos em causa:

- **Eliminar**: remove o filme ou a série do Radarr ou do Sonarr, com os seus ficheiros (**Eliminar também os ficheiros**, marcado por predefinição) e, se o marcar, os respetivos pedidos Seerr. Uma **temporada** perde sempre os seus ficheiros, e deixa primeiro de ser monitorizada para que não voltem; a série mantém-se.
- **Deixar de monitorizar**: o Radarr ou o Sonarr deixam de procurar um novo lançamento (para uma temporada: apenas essa temporada). Os ficheiros ficam.
- **Excluir**: o título deixa de ser sugerido (ver **Títulos excluídos** acima).

Cada ação é registada no [registo de atividade](./definicoes.md#registo-de-atividade) (**Título eliminado (limpeza)**, **Título não monitorizado (limpeza)**, **Título excluído da limpeza**), com o título, a instância e, no caso de uma eliminação, as opções e o tamanho.
