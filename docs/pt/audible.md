# Acompanhar os lançamentos da Audible

A página **Audible** acompanha séries e audiolivros no catálogo público da Audible: o Hubarr avisa quando é anunciado um novo volume de uma série, quando um livro sai e quando a sua data de lançamento muda. O Hubarr lê o catálogo público, por isso não é preciso conta Audible nem chave.

Cada conta tem os seus próprios acompanhamentos. A página está no menu lateral, na secção **Bibliotecas** (em **Mais** no telemóvel), assim que a Audible estiver ativada.

## Configuração

Em **Definições → Serviços externos → Audible**:

| Definição                       | Valor                                                                                                                                                                                                                                         |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interruptor                     | Ativa o serviço. A Audible fica desativada até um administrador a ativar.                                                                                                                                                                     |
| Mercado predefinido             | O mercado da Audible proposto na pesquisa: `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` ou `audible.co.jp`. Cada acompanhamento mantém o seu mercado. |
| Verificação dos acompanhamentos | Com que frequência o Hubarr verifica os acompanhamentos: a cada 1, 3, 6 (predefinição), 12 ou 24 horas.                                                                                                                                       |

**Testar** pede um produto ao catálogo de `audible.com`. O Hubarr tem de alcançar `api.audible.<mercado>` e as capas em `m.media-amazon.com`; as capas passam sempre pelo Hubarr, o navegador nunca contacta a Amazon.

Para abrir a página a uma conta que não é administradora, marque **Audible** nos seus acessos (**Definições → Utilizadores**; **Leitura** basta para acompanhar e deixar de acompanhar).

## Acompanhar uma série ou um livro

**Acompanhar** abre uma pesquisa no mercado predefinido (alterável na janela). Escreva um título, um autor, uma série, um ASIN ou cole a ligação de uma página da Audible (`https://www.audible.com/pd/…`): o ASIN da ligação é usado diretamente.

Cada resultado acompanha-se tal como está: uma **série** ou um **livro** isolado. Um livro que faz parte de uma série propõe também **Acompanhar a série**. Os resultados já acompanhados indicam-no. Uma conta pode acompanhar até 200 elementos.

Ao adicionar um acompanhamento, o Hubarr regista os volumes já conhecidos **sem notificar nada**: só as alterações seguintes são enviadas.

## A página

A página tem três separadores, mantidos no endereço: **Acompanhamentos**, **Brevemente** e **Lançamentos**.

Os acompanhamentos aparecem numa grelha de capas, como a biblioteca de Séries. Em cada capa, o distintivo indica os volumes disponíveis dos volumes conhecidos de uma série (com uma barra de progresso), ou o estado de um livro acompanhado sozinho; sob a capa, o título e o próximo volume anunciado com a sua data (senão o autor). Se a última verificação falhou, o distintivo indica **Erro** (o motivo está no detalhe); o acompanhamento é verificado de novo na passagem seguinte.

Um clique numa capa abre o detalhe: autor, mercado, próximo volume anunciado, hora da última verificação e os volumes, ordenados por número, cada um com o seu estado: **Disponível**, **Anunciado** (data futura) ou **Data desconhecida**. **Abrir na Audible** abre a página do livro. **Verificar** verifica este acompanhamento de imediato; **Deixar de acompanhar** remove-o. **Verificar tudo**, no cabeçalho, verifica todos os seus acompanhamentos.

O separador **Brevemente** lista os 15 próximos volumes anunciados dos seus acompanhamentos, do mais próximo para o mais distante; os que a Audible ainda não data ficam no fim, com **Data desconhecida**. O separador **Lançamentos** lista os 15 últimos volumes lançados dos seus acompanhamentos, do mais recente para o mais antigo. Ambos mostram a série, o autor e a data de lançamento; um clique abre o acompanhamento, a seta abre o livro na Audible.

### Chaptarr

Quando o [Chaptarr](./chaptarr.md) está configurado e a sua conta o pode ler, cada volume mostra **No Chaptarr** (mesmo ASIN, senão mesmo título e autor) com uma ligação para a sua ficha, ou então **Adicionar ao Chaptarr**, que abre a janela de adição habitual do Chaptarr, já preenchida com o título e o autor, como audiolivro. Nada é adicionado ao Chaptarr automaticamente.

### Acompanhar a partir do Chaptarr

Na página de um livro do [Chaptarr](./chaptarr.md), **Seguir no Audible** (em **Mais** no telemóvel) procura o livro no mercado predefinido (pode alterá-lo na janela): pelo ASIN que o Chaptarr conhece, senão por título e autor. Se várias edições corresponderem, escolha a certa. Acompanhe o próprio livro ou a sua série. Depois de o livro ser acompanhado, sozinho ou pela sua série, o botão passa a **Deixar de seguir no Audible**, com confirmação.

Na página de um autor, **Seguir no Audible** lista as séries do autor encontradas no mercado, com o número de volumes encontrados: marque as que quer acompanhar e depois **Seguir**. As séries já acompanhadas aparecem marcadas e a cinzento.

O botão só aparece quando o Audible está ativado e a sua conta pode ler o Audible e o Chaptarr. Novas rotas: `GET /api/audible/chaptarr/livres/:id` e `GET /api/audible/chaptarr/auteurs/:id` (`market` opcional).

### Calendário

Os volumes com data de lançamento conhecida aparecem também no [Calendário](./calendario.md) e no seu feed iCal, apenas para os seus próprios acompanhamentos: **Anunciado** antes da data, **Disponível** depois. Um clique no calendário abre aqui o acompanhamento.

## Verificações e notificações

Em cada passagem, o Hubarr lê uma só vez cada elemento acompanhado, mesmo que várias contas o acompanhem, com uma pausa de um segundo entre dois elementos. É notificado:

- **Anunciado**: surge um novo volume numa série ou é anunciado um livro acompanhado (com a data prevista ou «data desconhecida»);
- **Disponível**: a data de lançamento de um volume é atingida (uma só vez);
- **Data de lançamento alterada**: a data conhecida de um volume futuro muda (data antiga → nova).

As datas posteriores a 2100, usadas pela Audible para livros sem data, contam como desconhecidas. Um duplicado sem data de um volume que já tem uma ficha datada é ignorado.

O evento chama-se **Lançamento Audible**:

- vai para as **notificações do navegador** da conta que acompanha o elemento, em cada dispositivo onde **Lançamento Audible** está marcado (**Perfil → Notificações**). Os dispositivos novos têm-no marcado; um dispositivo subscrito antes tem de o marcar;
- os acompanhamentos dos **administradores** vão também para os [canais](./notificacoes.md) (ntfy, Discord, Pushover, webhook) que marcaram **Lançamento Audible** em **Definições → Notificações**.

Cada notificação leva a capa, abre a página Audible do Hubarr e acrescenta um botão **Abrir na Audible** (ação ntfy, ligação no Discord, URL do Pushover, campo `link` do webhook). Os acessos são verificados de novo em cada envio.
