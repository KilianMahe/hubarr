# Importação automática

O Radarr, o Sonarr, o Lidarr e o Chaptarr por vezes terminam uma transferência sem a importar: «Unknown Movie», «Unknown Series», «Unable to parse», «Found matching movie via grab history, but release was matched by ID»… A transferência fica então à espera na fila até alguém abrir a importação manual. O Hubarr consegue encontrar estas transferências e importá-las sozinho, quando a correspondência é certa.

## Configurar

Tudo se define em **Definições › Automatização › Tarefas**, na tarefa **Importação automática do Radarr, Sonarr, Lidarr e Chaptarr** (administradores):

- **Ativada** liga a importação automática no seu todo, e **Frequência** define com que regularidade é executada (a cada hora, por predefinição);
- **Instâncias tratadas** lista todas as instâncias Radarr, Sonarr e Lidarr ativadas, e o Chaptarr quando está configurado: assinale as que devem ser tratadas. Nenhuma está assinalada por predefinição.

Quando a tarefa está ativada, o Hubarr é executado nas instâncias assinaladas com a frequência escolhida, e também pouco depois de uma transferência ficar bloqueada na importação numa das suas filas (detetada pela verificação das [transferências bloqueadas](./transferencias-bloqueadas.md), a cada 2 minutos; uma vez por transferência, as tentativas seguintes acompanham a tarefa).

## Como um ficheiro é associado

Para cada ficheiro de uma transferência, o Hubarr consulta várias fontes e fica com a primeira resposta:

1. a correspondência do próprio Radarr ou Sonarr (pré-visualização da importação manual);
2. aquilo para que o lançamento foi obtido (histórico de obtenções);
3. o analisador de nomes de lançamento do Radarr ou do Sonarr, sobre o nome do ficheiro e depois sobre o nome do lançamento;
4. o título exato de um filme ou de uma série da biblioteca, incluindo títulos alternativos (ignorando acentos, maiúsculas e pontuação); um filme tem também de corresponder no **ano**.

No Sonarr, os episódios vêm da pré-visualização ou, na sua falta, do analisador (temporada e episódio, numeração absoluta ou data de emissão), comparados com os episódios da série; uma transferência de ficheiro único pode recorrer aos episódios da obtenção.

Um ficheiro é **deixado de lado** quando:

- duas fontes apontam para filmes, séries ou episódios diferentes;
- o ano do lançamento difere do ano do filme;
- é uma amostra (sample);
- uma transferência de filme contém vários ficheiros de vídeo;
- o Radarr ou o Sonarr continuariam a recusá-lo depois de associado («Not an upgrade for existing movie file(s)»…): o Hubarr verifica cada ficheiro junto da aplicação antes de o importar.

## Música (Lidarr)

No caso do [Lidarr](./lidarr.md), a regra é mais estrita, sem analisador nem correspondência por título: um ficheiro só é importado quando

- o próprio Lidarr o identifica na sua pré-visualização da importação manual: artista, álbum, edição do álbum e faixas, **sem qualquer recusa** (o Hubarr nunca se sobrepõe a uma recusa do Lidarr como «Album match is not close enough»);
- e esse álbum é aquele para o qual o lançamento foi **obtido** (histórico de obtenções).

Caso contrário, o ficheiro é deixado de lado: **Nenhuma correspondência certa** (não identificado), **Álbum encontrado, faixas não identificadas**, **Recusado pela aplicação**, **Os indícios não coincidem** (um álbum diferente do obtido) ou **Nenhuma obtenção com que comparar o álbum ou livro**. Imediatamente antes de importar, o Hubarr volta a ler a pré-visualização do Lidarr: um ficheiro cuja identificação mudou entretanto, ou que o Lidarr agora recusa, não é importado. A importação usa a identificação do Lidarr tal como está (comando `ManualImport`).

## Livros (Chaptarr)

No caso do [Chaptarr](./chaptarr.md), a regra é a mesma que no Lidarr: um ficheiro só é importado quando

- o próprio Chaptarr o identifica na sua pré-visualização da importação manual: autor, livro e edição, **sem qualquer recusa** (o Hubarr nunca se sobrepõe a uma recusa do Chaptarr);
- e esse livro é aquele para o qual o lançamento foi **obtido** (histórico de obtenções).

Caso contrário, o ficheiro é deixado de lado: **Nenhuma correspondência certa** (não identificado), **Livro encontrado, edição não identificada**, **Recusado pela aplicação**, **Os indícios não coincidem** (um livro diferente do obtido) ou **Nenhuma obtenção com que comparar o álbum ou livro**. Imediatamente antes de importar, o Hubarr volta a ler a pré-visualização do Chaptarr: um ficheiro cujo livro mudou entretanto, ou que o Chaptarr agora recusa, não é importado. A importação usa a identificação do Chaptarr tal como está (comando `ManualImport`).

## Comando de importação

A importação propriamente dita decorre da mesma forma que a importação manual da fila (comando `ManualImport`; o Radarr ou o Sonarr escolhe entre copiar, criar uma ligação física (hardlink) ou mover).

## Pré-visualizar e executar agora

Cada linha de **Instâncias tratadas** mostra o serviço da instância e a sua última execução (transferências importadas), e um botão **Pré-visualizar**. A pré-visualização abre numa janela, sem sair das definições: cada transferência bloqueada na importação, com, para cada ficheiro, o filme ou a série e os episódios selecionados e a origem da correspondência, ou o motivo pelo qual o ficheiro é ignorado. Nada muda até clicar em **Executar agora**, que é executado nessa instância (mesmo que não esteja assinalada) e mostra depois o que foi importado; **Atualizar** volta a ler a fila.

## Registo de atividade e notificações

Cada importação é registada no [registo de atividade](./definicoes.md#registo-de-atividade) como uma ação do **Hubarr (automático)**, com a instância, o lançamento e as fontes utilizadas; **Executar agora** é registado com o nome do administrador. Com as [notificações](./notificacoes.md) configuradas, cada importação envia uma notificação **Ação automática** que abre **Definições › Automatização › Tarefas**.
