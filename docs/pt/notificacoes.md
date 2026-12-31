# Notificações

O Hubarr pode enviar os seus eventos para um ou mais **canais**:

- [ntfy](https://ntfy.sh): a aplicação ntfy (Android, iOS, web, computador) mostra-os no seu telemóvel ou computador, através do serviço público `ntfy.sh` ou do seu próprio servidor;
- **Discord**: uma mensagem num canal do seu servidor, através de um webhook;
- [Pushover](https://pushover.net): a aplicação Pushover (Android, iOS, computador);
- **Webhook**: um pedido JSON assinado enviado para o seu próprio endereço (domótica, scripts…).

A definição é global e reservada aos administradores: **Definições → Notificações**. Cada canal tem os seus próprios eventos e prioridades e é independente dos outros: uma falha do Discord não atrasa nem impede as notificações ntfy. Cada conta pode também receber [notificações no seu navegador](#notificacoes-do-navegador-web-push), a partir do seu perfil.

## Canais

**Adicionar um canal** propõe os quatro tipos. Cada canal tem um **Nome** (mostrado na lista e no histórico) e um interruptor **Ativo**, que interrompe os envios sem perder a configuração. A lista mostra o tipo de cada canal, o número de eventos assinalados e o estado: **Ativo**, **Desativado** ou **Incompleto** quando falta um campo obrigatório.

Tal como nos serviços, os segredos nunca regressam ao navegador: depois de guardado, o campo fica vazio com **Guardado, deixe vazio para o manter**. Não fazem parte da exportação da configuração.

### ntfy

| Campo                    | Utilização                                                                                                                                                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Endereço do servidor** | `https://ntfy.sh` por predefinição, ou o endereço do seu próprio servidor ntfy.                                                                                                                                                               |
| **Tópico**               | O tópico que a sua aplicação ntfy subscreve: letras, algarismos, `-` e `_`, 64 caracteres no máximo. No `ntfy.sh`, qualquer pessoa que conheça o tópico pode lê-lo: escolha um nome difícil de adivinhar ou proteja-o com um token de acesso. |
| **Autenticação**         | **Nenhuma**, **Token de acesso** (um token ntfy, `tk_…`) ou **Nome de utilizador e palavra-passe**. **Apagar a credencial guardada** remove um token ou uma palavra-passe guardados.                                                          |

### Discord

No Discord, abra as definições do canal, depois **Integrações → Webhooks → Novo webhook**, e **Copiar URL do webhook**. Cole-o em **Endereço do webhook**: contém o token do webhook, por isso o Hubarr deixa de o mostrar depois de guardado.

Cada notificação é um embed com o título, a mensagem, uma ligação para a página do Hubarr em causa e uma cor que segue a gravidade do evento (vermelho para um serviço inacessível ou um alerta TrueNAS, laranja para uma transferência bloqueada ou um alerta de reprodução, verde para um serviço de volta ou uma transferência concluída, azul nos restantes casos). O Discord não tem prioridade. As menções como `@everyone` num nome nunca são acionadas.

### Pushover

Crie uma aplicação em [pushover.net](https://pushover.net/apps/build) e preencha o seu **Token da aplicação** (API Token) e a sua **Chave de utilizador ou de grupo** (ambos com 30 letras e algarismos). **Dispositivos** é opcional: nomes de dispositivos separados por vírgulas, ou vazio para todos. As prioridades seguem a escala do ntfy: **Mínima** é silenciosa (Pushover -2), **Baixa** é discreta (-1), **Predefinida** é normal (0), **Alta** e **Urgente** são altas (1). O Hubarr nunca usa a prioridade de emergência do Pushover, que exige uma confirmação.

### Webhook

O Hubarr envia um pedido `POST` com um corpo JSON para o **Endereço de receção** a cada notificação. O Hubarr gera o **Segredo de assinatura** quando o canal é guardado e mostra-o **uma única vez**: copie-o nesse momento e guarde-o junto do recetor. **Regenerar o segredo** gera um novo; o antigo deixa de funcionar de imediato.

```json
{
  "version": 1,
  "id": "9b2f6c1e-5d1a-4c55-a0e4-0c8f3a7d2b61",
  "event": "service_down",
  "severity": "error",
  "priority": 4,
  "title": "Radarr unreachable",
  "message": "Radarr has not answered for 5 minutes.",
  "url": "https://example.com/hubarr/",
  "image": null,
  "timestamp": "2026-12-01T12:00:00.000Z"
}
```

| Campo       | Conteúdo                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`   | Versão do corpo, `1`. Só muda se um campo for removido ou mudar de significado.                                                                                                                                                                                                                                                                                                             |
| `id`        | Identificador único do envio, para ignorar um duplicado.                                                                                                                                                                                                                                                                                                                                    |
| `event`     | `service_down`, `service_up`, `update_available`, `hubarr_update`, `download_stalled`, `auto_action`, `truenas_alert`, `host_alert`, `gpu_alert`, `seerr_request`, `bookorbit_request`, `bookorbit_request_available`, `download_completed`, `media_imported`, `playback_alert`, `storage_full`, `weekly_digest`, `oidc_pending`, `audible_release`, ou `test` (botão **Enviar um teste**). |
| `severity`  | `error`, `warning`, `success` ou `info`.                                                                                                                                                                                                                                                                                                                                                    |
| `priority`  | De `1` (mínima) a `5` (urgente), conforme escolhido para o evento.                                                                                                                                                                                                                                                                                                                          |
| `url`       | A página do Hubarr em causa, ou `null` sem endereço público.                                                                                                                                                                                                                                                                                                                                |
| `image`     | Imagem pública do filme, série, álbum ou livro importado (cartaz do TMDB, capa) para **Multimédia importado**, ou a capa do livro para **Lançamento Audible**, `null` caso contrário.                                                                                                                                                                                                       |
| `timestamp` | Hora do evento (ISO 8601).                                                                                                                                                                                                                                                                                                                                                                  |
| `link`      | Só para **Lançamento Audible**: `{ "label": "Abrir na Audible", "url": "https://www.audible.com/pd/…" }`.                                                                                                                                                                                                                                                                                   |

Cabeçalhos:

- `X-Hubarr-Event`: o evento, como no corpo;
- `X-Hubarr-Timestamp`: hora do envio, em segundos Unix;
- `X-Hubarr-Signature`: `sha256=` seguido do HMAC-SHA256 hexadecimal, com o segredo como chave, de `<timestamp>.<raw body>`.

#### Verificar uma assinatura

O recetor volta a calcular a assinatura sobre o **corpo bruto** (tal como recebido, antes de qualquer análise JSON), compara-a em tempo constante e recusa um timestamp antigo, que um pedido reenviado traria. Em Node.js:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_SECONDS = 5 * 60;

export function verifyHubarr(secret, rawBody, headers) {
  const timestamp = headers['x-hubarr-timestamp'];
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const expected = `sha256=${createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  const received = String(headers['x-hubarr-signature'] ?? '');
  return (
    received.length === expected.length &&
    timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  );
}
```

Em Python:

```python
import hashlib, hmac, time

def verify_hubarr(secret: str, raw_body: bytes, headers) -> bool:
    timestamp = headers.get("X-Hubarr-Timestamp", "")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300:
        return False
    digest = hmac.new(secret.encode(), timestamp.encode() + b"." + raw_body, hashlib.sha256)
    expected = "sha256=" + digest.hexdigest()
    return hmac.compare_digest(expected, headers.get("X-Hubarr-Signature", ""))
```

## Envio e novas tentativas

O Hubarr envia um evento a todos os canais ativos que o assinalaram, em simultâneo. Uma falha temporária (rede, tempo limite, limite de ritmo, erro de servidor `5xx`) é repetida duas vezes, ao fim de 2 segundos e depois de 10 segundos; uma recusa (token errado, webhook eliminado…) não é. **Enviar um teste** nunca é repetido, para que o resultado apareça de imediato.

**Enviar um teste** (na lista ou na janela do canal) envia uma mensagem de teste com as definições guardadas (as alterações em curso são guardadas primeiro), mesmo enquanto o canal ou os seus eventos estão desativados; o resultado aparece de imediato e no histórico.

## Ligação das notificações

**Endereço público do Hubarr** é opcional e comum a todos os canais: o endereço com que abre o Hubarr a partir do exterior, prefixo de caminho incluído (por exemplo `https://example.com/hubarr`). Clicar numa notificação (ou no título de um embed do Discord, ou na ligação de uma mensagem Pushover) abre então a página em causa; um webhook recebe-o em `url`.

A ligação leva ao próprio elemento sempre que o Hubarr sabe qual é:

| Evento                                                             | Página aberta                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Multimédia importado                                               | A página do filme, da série, do álbum ou do livro                                                                                                                                                                                                   |
| Ação automática (importação automática)                            | A página do filme, da série, do álbum ou do livro importado; **Definições → Automatização → Tarefas** quando uma transferência continha vários                                                                                                      |
| Transferência concluída                                            | A página do filme ou da série quando a transferência vem do Radarr ou do Sonarr (categoria do torrent ou do elemento do SABnzbd, encontrado no histórico de grabs da instância); caso contrário, **Transferências**                                 |
| Transferência bloqueada, Ação automática (transferência bloqueada) | A página do filme, da série, do álbum ou do livro seguido pelo elemento da fila; caso contrário, **Transferências**                                                                                                                                 |
| Alerta de reprodução                                               | **Atividade → Em reprodução**                                                                                                                                                                                                                       |
| Novo pedido Seerr                                                  | Os pedidos Seerr (pendentes primeiro, com os botões de aprovação)                                                                                                                                                                                   |
| Novo pedido de livro, Livro pedido disponível (BookOrbit)          | **Pedidos → BookOrbit**                                                                                                                                                                                                                             |
| Serviço inacessível, Serviço de volta, Atualização disponível      | **Monitorização**, que mostra o estado, o histórico e a atualização de cada serviço                                                                                                                                                                 |
| Armazenamento quase cheio                                          | **Monitorização**                                                                                                                                                                                                                                   |
| Outros eventos                                                     | A sua própria página: **TrueNAS**, **Host**, **Audible**, **Resumo semanal**, **Sobre** (nova versão do Hubarr), **Definições → Utilizadores** (conta a aguardar aprovação), **Definições → Automatização → Idiomas automáticos** (ação automática) |

Aberta sem sessão (telemóvel sem sessão iniciada, sessão expirada), a ligação passa pelo ecrã de início de sessão e depois abre a página pedida, seja qual for o método de início de sessão (palavra-passe, Plex, Emby, Jellyfin ou início de sessão único).

## Eventos

No separador **Eventos** de cada canal, cada tipo de evento está assinalado ou não, com a sua prioridade (de **Mínima** a **Urgente**; o Discord não tem nenhuma). O mesmo evento (mesmo serviço, mesma transferência…) não é enviado repetidamente para um canal: só é reenviado depois do seu intervalo de repetição, mesmo que o Hubarr reinicie entretanto. Um canal adicionado mais tarde recebe na mesma os eventos já enviados para outros.

| Evento                              | Predefinição            | Intervalo de repetição    |
| ----------------------------------- | ----------------------- | ------------------------- |
| Serviço inacessível                 | ativado, alta           | 6 horas                   |
| Serviço de volta                    | ativado, predefinida    | 5 minutos                 |
| Atualização disponível              | ativado, baixa          | uma vez por versão        |
| Nova versão do Hubarr               | ativado, predefinida    | uma vez por versão        |
| Transferência bloqueada             | ativado, predefinida    | 12 horas                  |
| Ação automática                     | ativado, predefinida    | 5 minutos                 |
| Alerta TrueNAS                      | ativado, alta           | 6 horas                   |
| Alerta do host                      | ativado, alta           | 6 horas                   |
| Alerta da placa gráfica             | ativado, alta           | 6 horas                   |
| Novo pedido Seerr                   | desativado, predefinida | uma vez por pedido        |
| Novo pedido de livro (BookOrbit)    | desativado, predefinida | uma vez por pedido        |
| Livro pedido disponível (BookOrbit) | desativado, baixa       | uma vez por pedido        |
| Transferência concluída             | desativado, baixa       | uma vez por transferência |
| Multimédia importado                | desativado, baixa       | uma vez por importação    |
| Alerta de reprodução                | ativado, predefinida    | 1 hora                    |
| Armazenamento quase cheio           | ativado, alta           | 1 semana por volume       |
| Resumo semanal                      | desativado, baixa       | uma vez por semana        |
| Conta a aguardar aprovação          | ativado, predefinida    | uma vez por conta         |

Os eventos são produzidos pelas funcionalidades que os vigiam, à medida que ficam disponíveis: a [monitorização dos serviços](./monitorizacao.md) envia **Serviço inacessível** (após o atraso de alerta definido em **Definições → Automatização → Monitorização**, 5 minutos por predefinição), **Serviço de volta** e **Atualização disponível**, e **Nova versão do Hubarr** quando é publicada uma nova versão do Hubarr ([Aviso de nova versão](./primeiro-arranque.md#aviso-de-nova-versao)); as [transferências bloqueadas](./transferencias-bloqueadas.md) enviam **Transferência bloqueada** e, para as substituições automáticas, **Ação automática**; a importação automática das transferências do Radarr e do Sonarr envia **Ação automática**; os clientes de transferências (qBittorrent, Transmission, Deluge, SABnzbd, NZBGet) enviam **Transferência concluída** quando uma transferência chega aos 100 %, verificado a cada 2 minutos; o [Seerr](./seerr.md) envia **Novo pedido Seerr** para cada novo pedido, verificado a cada 2 minutos; o [BookOrbit](./bookorbit.md#pedidos-de-livros) envia **Novo pedido de livro (BookOrbit)** para cada novo pedido pendente e **Livro pedido disponível (BookOrbit)** quando um pedido chega à biblioteca, verificado a cada 2 minutos; o [TrueNAS](./truenas.md) envia **Alerta TrueNAS** (pool com problemas, alerta crítico, CPU ou memória acima do limiar); a página [Host](./host.md) envia **Alerta do host** (CPU, memória ou temperatura acima do limiar, volume quase cheio); a página [Placa gráfica](./gpu-dashboard.md) envia **Alerta da placa gráfica** (temperatura acima do limiar); os [alertas de reprodução](./alertas-de-reproducao.md) enviam **Alerta de reprodução** (demasiadas transcodificações, largura de banda excedida, ficheiro 4K transcodificado); a [previsão de armazenamento](./monitorizacao.md#previsao-de-armazenamento) envia **Armazenamento quase cheio** quando um disco ou pool ficar cheio antes do alerta de armazenamento (30 dias por predefinição); o [resumo semanal](./resumo-semanal.md) envia **Resumo semanal** uma vez por semana, no dia e à hora definidos no cartão **Resumo semanal** de **Definições → Notificações** (segunda-feira, 9:00 por predefinição); o [início de sessão único](./utilizadores.md#aprovar-contas) envia **Conta a aguardar aprovação** quando uma pessoa desconhecida inicia sessão através do fornecedor OpenID Connect. A página [Audible](./audible.md) envia **Lançamento Audible** para as séries e livros que cada conta acompanha (só os acompanhamentos dos administradores chegam aos canais).

Para estes eventos, o Hubarr memoriza o que já viu: a primeira verificação de um cliente, do Seerr ou do BookOrbit apenas regista o ponto da situação, nada do passado é enviado, e após um reinício os pedidos e as transferências concluídos enquanto o Hubarr estava parado são enviados uma vez, sem uma rajada de eventos antigos. Um torrent adicionado sobre dados já presentes (cross-seed, por exemplo) não é uma transferência concluída. Enquanto um cliente, o Seerr ou o BookOrbit estiver inacessível, nada é enviado e nada é esquecido.

## Importações

**Multimédia importado** avisa que o Radarr, Sonarr, Lidarr ou Chaptarr importou um filme, um episódio, um álbum ou um livro, verificado a cada 2 minutos. Define-se em dois níveis, que se somam (uma importação só é enviada uma vez por canal e por dispositivo):

- **Por instância**: depois de assinalado o evento num canal (**Definições → Notificações**, separador **Eventos**) ou num dispositivo (**Perfil → Notificações**), surge por baixo a lista **Instâncias das importações**: cada importação das instâncias assinaladas é enviada. Um novo canal ou dispositivo começa com todas as instâncias assinaladas.
- **Por item**: o botão de sino **Notificar-me dos lançamentos** na página de um filme, série, artista, álbum ou livro segue apenas esse item, para a sua conta: o filme assim que estiver disponível, cada novo episódio da série, cada novo álbum do artista, o álbum ou o livro assim que for importado. No telemóvel, o botão está no menu **Mais** da barra de ações. O envio é feito para todos os seus dispositivos subscritos, mesmo que o evento ou a instância não estejam aí assinalados: ative primeiro as notificações de um dispositivo (**Perfil → Notificações**). **Deixar de notificar**, no mesmo botão ou no cartão **Itens seguidos** do perfil, termina-o. Os itens seguidos por um administrador são também enviados para os canais que assinalaram **Multimédia importado**.

Os episódios de uma mesma transferência (uma temporada completa) dão uma única notificação («Novos episódios: Severance», «3 episódios, temporada 2»), e as faixas de um álbum também: uma notificação por álbum. As melhorias de qualidade também são notificadas, indicadas como tal. A mensagem indica a qualidade e a instância, e um clique abre a página do item. O ntfy, o Discord e os webhooks mostram ainda o cartaz ou a capa: uma imagem pública (TMDB…), nunca o endereço dos seus próprios serviços.

Tal como para as transferências, a primeira verificação de uma instância apenas regista o estado; após um reinício, as importações feitas enquanto o Hubarr esteve parado são enviadas uma vez (as das últimas 24 horas). Uma conta só recebe as importações das instâncias que pode ler. Um item seguido cuja instância foi eliminada, ou que foi retirado da sua instância, é esquecido automaticamente (verificado uma vez por dia).

## Notificações do navegador (web push)

Além dos canais, **cada conta** pode receber notificações diretamente no seu navegador, num computador ou num telemóvel, mesmo com o Hubarr fechado: **Perfil → Notificações → Ativar neste dispositivo**. O navegador pede autorização e o dispositivo aparece então com a sua própria lista de eventos a assinalar. **Enviar um teste** verifica que funciona; **Desativar** cancela a subscrição. Os outros dispositivos subscritos da conta são listados abaixo, cada um com um botão para cancelar a sua subscrição (um telemóvel perdido, um navegador antigo). **Terminar sessão** também cancela a subscrição do dispositivo, para que a próxima pessoa a usar um computador partilhado não receba as suas notificações; volte a ativá-las depois de iniciar sessão novamente.

Uma conta só recebe os eventos que o seu acesso permite, verificados de novo a cada envio (um acesso retirado interrompe de imediato as notificações correspondentes):

| Evento                                           | Quem as pode receber                                                   |
| ------------------------------------------------ | ---------------------------------------------------------------------- |
| Serviço inacessível, de volta, atualização       | administradores                                                        |
| Ação automática, alerta de reprodução            | administradores                                                        |
| Armazenamento quase cheio, resumo semanal        | administradores                                                        |
| Alerta do host                                   | administradores                                                        |
| Alerta da placa gráfica                          | administradores                                                        |
| Transferência bloqueada, transferência concluída | acesso a pelo menos um cliente de transferências                       |
| Multimédia importado                             | acesso de **leitura** à instância (Radarr, Sonarr, Lidarr ou Chaptarr) |
| Alerta TrueNAS                                   | acesso ao TrueNAS                                                      |
| Novo pedido Seerr                                | acesso de **Escrita** ao Seerr (quem aprova os pedidos)                |
| Novo pedido de livro (BookOrbit)                 | acesso de **Escrita** ao BookOrbit (quem aprova os pedidos)            |
| Livro pedido disponível (BookOrbit)              | acesso ao BookOrbit                                                    |
| Lançamento Audible                               | acesso à Audible (acompanhamentos da própria conta)                    |

Requisitos:

- O Hubarr tem de ser aberto em **HTTPS** (ou em `localhost`): os navegadores recusam as notificações num endereço `http` simples. Atrás de um [reverse proxy](./reverse-proxy.md), use o seu endereço HTTPS.
- No **iPhone e no iPad** (iOS 16.4 ou posterior), [adicione primeiro o Hubarr ao ecrã principal](./aplicacao-movel.md) e ative depois as notificações a partir da aplicação instalada.
- O Hubarr tem de conseguir aceder ao serviço push do navegador (Google para o Chrome, o Edge e o Android, Mozilla para o Firefox, Apple para o Safari) em HTTPS. A mensagem é cifrada de ponta a ponta para o navegador: o serviço push não a consegue ler. Só são aceites serviços push na Internet pública: uma subscrição que aponte para um endereço da rede local é recusada.

O mesmo evento não é repetido dentro do seu intervalo, tal como nos canais. Clicar numa notificação abre a página do Hubarr em causa (não é necessário endereço público). O histórico de **Definições → Notificações** mostra uma linha **Web push** por envio, bem-sucedida quando pelo menos um dispositivo a recebeu; um dispositivo cuja subscrição expirou ou foi revogada pelo navegador é removido automaticamente. O Hubarr guarda até 10 dispositivos por conta: subscrever um décimo primeiro substitui o mais antigo.

## Histórico

**Últimos envios** lista as notificações dos últimos 30 dias, das mais recentes para as mais antigas: data, evento, canal, título e, em caso de falha, o seu motivo (canal inacessível, token recusado, limite de ritmo, erro HTTP…). O histórico de um canal eliminado mantém-se até expirar. As entradas mais antigas são eliminadas automaticamente.
