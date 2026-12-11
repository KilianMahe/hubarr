# Monitorização

A página **Monitorização** acompanha a disponibilidade de todos os serviços configurados (exceto o TMDB, uma API externa, e o Gluetun) e de todas as instâncias Radarr/Sonarr ativas, guarda o seu histórico e avisa quando sai uma atualização. Está reservada aos administradores: abra-a a partir da entrada **Serviços** do menu lateral (grupo **Infraestrutura**, página **Mais** em telemóvel), que mostra também quantos destes serviços respondem (o mesmo total que o mosaico **Online**), ou vá a `/monitoring`.

## Como funciona

O Hubarr verifica cada serviço em segundo plano, a cada 60 segundos por predefinição, quer alguém tenha uma página aberta ou não. Uma verificação é o mesmo pedido que o do cartão **Serviços** e do botão **Testar** das definições (`system/status` para os \*arr, `app/version` para o qBittorrent…): regista se o serviço respondeu e quanto tempo demorou.

- **Estado**: **Online** (responde em 750 ms ou menos), **Lento** (até 2 segundos), **Muito lento** (acima disso), **Inacessível**, ou **Inacessível (em pausa)** quando o Hubarr espera um pouco antes de voltar a tentar um serviço que deixou de responder.
- **Disponibilidade**: a proporção de verificações bem-sucedidas nas últimas 24 horas, 7 dias e 30 dias.
- **Histórico**: as verificações são guardadas em detalhe durante 48 horas, depois agregadas por hora e guardadas 90 dias. O histórico sobrevive aos reinícios.

## A página

No topo, quatro números: serviços online, disponibilidade média nas últimas 24 horas, latência média e número de atualizações disponíveis. **Atualizar** executa de uma só vez uma verificação de todos os serviços (atualizações incluídas).

Abaixo, um cartão por serviço ou instância:

| Elemento        | Conteúdo                                                                                                                                                                                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estado          | Ponto colorido e rótulo; durante uma falha, há quanto tempo começou.                                                                                                                                                                                                                                                                        |
| Latência        | Tempo de resposta da última verificação.                                                                                                                                                                                                                                                                                                    |
| Versão          | Versão instalada, lida a partir do serviço.                                                                                                                                                                                                                                                                                                 |
| Atualização     | **Versão x.y.z disponível**, com uma ligação para as notas de versão quando a informação vem do GitHub.                                                                                                                                                                                                                                     |
| Disponibilidade | 24 horas, 7 dias e 30 dias, cada uma com um pequeno indicador.                                                                                                                                                                                                                                                                              |
| Linha temporal  | Um bloco por fatia do período escolhido (30 minutos em 24 horas, 3 horas em 7 dias, um dia em 30 dias): verde quando todas as verificações foram bem-sucedidas, laranja para uma falha parcial, vermelho quando o serviço nunca respondeu, sobre a calha vazia sem verificações. Passe o rato ou toque num bloco para ver os seus detalhes. |
| **Latência**    | Abre a latência média do período num gráfico de área (com uma interrupção onde nenhuma verificação foi bem-sucedida).                                                                                                                                                                                                                       |

O seletor **24 h / 7 dias / 30 dias** muda o período de todas as linhas temporais.

## Previsão de armazenamento

Abaixo dos serviços, a secção **Armazenamento** acompanha o enchimento dos seus volumes e estima quando ficarão cheios:

- os discos que contêm uma **pasta raiz** do Radarr ou do Sonarr (todas as instâncias ativas, sendo um disco visto por várias instâncias contado uma só vez, como no widget **Espaço em disco**);
- os **pools** do [TrueNAS](./truenas.md) (capacidade utilizável, tal como o TrueNAS a mostra).

O Hubarr regista a sua utilização **uma vez por hora**, com as verificações dos serviços, e guarda 90 dias de leituras. A tendência é uma reta ajustada às leituras dos últimos 30 dias; precisa de pelo menos 24 horas de leituras.

| Elemento       | Conteúdo                                                                                                                                                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Utilização     | Espaço usado e total, percentagem e barra (laranja acima de 90 %, vermelha quando o volume está prestes a ficar cheio).                                                                                               |
| Crescimento    | Espaço médio acrescentado por dia ao longo do período.                                                                                                                                                                |
| Cheio previsto | Data e dias restantes, com **Cheio em breve** abaixo do limiar de alerta; **Não está a encher** quando a tendência é estável, descendente ou a mais de 5 anos; **Ainda sem leituras suficientes** antes das 24 horas. |
| Gráfico        | Utilização diária nos últimos 30 dias, com a linha de tendência.                                                                                                                                                      |

Os volumes mais perto de ficarem cheios aparecem primeiro. O widget **Previsão de armazenamento** do painel (administradores) mostra a mesma lista de forma resumida.

## Versões e atualizações

A versão instalada é lida uma vez por hora, e novamente quando um serviço volta.

- **Radarr, Sonarr, Prowlarr, [Plex](./plex.md) e [TrueNAS](./truenas.md)** indicam as suas próprias atualizações: o Hubarr mostra a versão mais recente que propõem.
- Para os outros serviços (Bazarr, qBittorrent, Transmission, Deluge, SABnzbd, NZBGet, Tautulli, Emby, Jellyfin, Seerr, Tracearr), o Hubarr compara a versão instalada com a **última versão publicada no GitHub** pelo projeto (pré-versões excluídas), verificada a cada 6 horas.

O Gluetun não tem versão a comparar.

As novas versões do próprio Hubarr são verificadas ao mesmo tempo, a partir do seu repositório público: ver [Aviso de nova versão](./primeiro-arranque.md#aviso-de-nova-versao).

O GitHub é contactado de forma anónima e apenas para os serviços que utiliza (e para o próprio Hubarr). Desmarque **Procurar atualizações no GitHub** nas definições e o Hubarr nunca contacta o GitHub.

## Definições

O botão de ajustes da página leva a **Definições → Automatização → Monitorização** (`/admin/settings/automation/monitoring`), comum a todos os administradores:

| Definição                           | Predefinição | Utilização                                                                                                                               |
| ----------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Intervalo de verificação**        | 60 s         | Tempo entre duas verificações de cada serviço (30 a 3600 segundos).                                                                      |
| **Atraso do alerta**                | 5 min        | Falha contínua antes da notificação **Serviço inacessível** (1 a 240 minutos).                                                           |
| **Procurar atualizações no GitHub** | ativado      | Ver acima.                                                                                                                               |
| **Alerta de armazenamento**         | 30 dias      | **Armazenamento quase cheio** é enviado quando a data estimada em que um volume fica cheio está mais próxima do que isto (1 a 365 dias). |

## Notificações

Com as [notificações](./notificacoes.md) configuradas, a monitorização envia:

- **Serviço inacessível**, uma vez por falha, após o atraso do alerta: um corte breve não gera aviso;
- **Serviço de volta** quando um serviço assinalado como inacessível volta a responder;
- **Atualização disponível**, uma vez por nova versão;
- **Nova versão do Hubarr**, uma vez por nova versão do Hubarr;
- **Armazenamento quase cheio** quando a data estimada em que um volume fica cheio está mais próxima do que o alerta de armazenamento, no máximo uma vez por semana por volume.

Uma falha em curso quando o Hubarr reinicia é retomada onde estava: não é assinalada duas vezes nem esquecida.
