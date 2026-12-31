# Arquitetura técnica

Esta página descreve **como o Hubarr é construído**: componentes, fluxos, dados, segurança e operação. Destina-se a quem aloja o Hubarr e quer perceber o que está a correr, e a quem quer contribuir (ver também [Desenvolver o Hubarr](./desenvolvimento.md)).

## Visão geral

```
            Browser (Vue 3 SPA, PWA)
                       │  HTTPS (through your reverse proxy)
                       ▼
   ┌───────────────── hubarr container ─────────────────┐
   │  Node.js 26 · Fastify 5                            │
   │  ├─ /            built front end (Vite) + index.html│
   │  ├─ /docs        documentation (VitePress)          │
   │  ├─ /api/*       JSON API, SSE stream /api/events   │
   │  ├─ SWR cache, refresh queue, pollers               │
   │  └─ SQLite (better-sqlite3) ── /data/hubarr.db      │
   └──────────┬─────────────────────────────────────────┘
              │ HTTP(S), server side only
              ▼
   Radarr · Sonarr · Lidarr · Chaptarr · Prowlarr · Bazarr · Seerr · qBittorrent · Transmission
   Deluge · SABnzbd · NZBGet · Gluetun · Tautulli · Tracearr · Emby · Jellyfin · Plex · TMDB
```

Um **único processo Node** serve o front-end, a documentação e a API. Não há base de dados externa, nem Redis, nem worker separado: a cache, a fila de atualização e o tempo real vivem no processo. O navegador nunca contacta diretamente um serviço; só as imagens do TMDB são carregadas a partir de `image.tmdb.org`, as outras imagens (Plex, Emby, Tracearr) passam por um proxy do Hubarr.

## Pilha de software

| Camada        | Escolha                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Servidor      | Node.js 26, **Fastify 5**, **zod 4** (validação e serialização), **Drizzle ORM** + **better-sqlite3**, **argon2id** (palavras-passe), undici (HTTP de saída) |
| Front-end     | **Vue 3.5** + Vite, **Vuetify 4** (Material), Vue Router, Pinia, **TanStack Query**, vue-i18n com mensagens ICU (`intl-messageformat`)                       |
| Documentação  | VitePress, multilingue, incluída na imagem                                                                                                                   |
| Linguagem     | TypeScript estrito em todo o lado (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)                                                       |
| Empacotamento | Imagem Docker única (`node:26-alpine`, `tini`, servidor sob `PUID:PGID`, nunca como root)                                                                    |

## Estrutura do repositório

Um monorepo **pnpm**:

```
apps/server         Fastify API, CLI, serving of the front end and docs
  src/app.ts          assembly: plugins, modules, routes
  src/plugins/        sessions, CSRF, setup guard, access control, headers
  src/modules/<x>/    one module per domain (movies, series, torrents, seerr…)
  src/integrations/   one client per service, on a shared HTTP layer
  src/cache/          SWR cache, refresh queue, refreshers
  src/live/           shared reads and real-time pollers
  src/db/             Drizzle schema, SQL migrations, opening and backup
  src/cli/            `hubarr` command (password reset…)
apps/web            Vue SPA
  src/app/            boot, router, API client, stores, theme, i18n
  src/components/     shared components and design system
  src/features/<x>/   one folder per screen or domain
packages/shared     single source of contracts: zod schemas, types, i18n, theme
docs                VitePress documentation (EN at the root, other languages under /<code>/)
e2e                 fake services (mocks) and Playwright tests
docker              multi-stage Dockerfile and build scripts
tools               translation conversion, OpenAPI types, licenses, ESLint rules
```

**`packages/shared` é a fonte única dos contratos**: cada endpoint declara os seus esquemas zod (parâmetros, corpo, resposta) em `packages/shared/src/schemas`. O servidor usa-os para validar a entrada e serializar a saída (uma chave fora do esquema nunca sai), o front-end para tipar as suas chamadas e validar as respostas. Uma alteração de contrato quebra, portanto, a compilação dos dois lados.

## Servidor

### Ciclo de vida de um pedido

1. **`rewriteUrl`** remove o prefixo de caminho opcional (`HUBARR_BASE_PATH`).
2. **Sessões**: o cookie `hubarr_session` resolve-se numa sessão e num utilizador.
3. **CSRF**: cada mutação exige o cabeçalho `x-csrf-token` da sessão; os pedidos `Sec-Fetch-Site` entre sites ou com cabeçalhos `Origin` externos são recusados.
4. **Guarda de configuração**: enquanto o assistente não estiver concluído, a API responde `409 SETUP_REQUIRED`.
5. **Controlo de acesso**: cada rota declara a sua política, caso contrário o servidor recusa-se a arrancar: `config.access` é `public` (sem sessão), `user` (qualquer conta com sessão iniciada: rotas pessoais, e páginas que agregam vários serviços e filtram por `request.access`), `admin` (definido para um módulo inteiro por `guardAdminModule()`) ou `service` (definido por `guardServiceModule()`; uma rota que não declara nenhum serviço fica reservada aos administradores), ou a rota declara `config.service`. O acesso é verificado em `onRequest`, antes da validação e antes do estado de configuração do serviço: uma conta sem o direito recebe 403 e não fica a saber nada sobre o formato esperado, se o serviço está configurado ou se um slug existe. `test/plugins/route-policies.test.ts` chama todas as rotas: 401 sem sessão, 403 para uma conta sem direitos, e a lista das rotas `user` está fixada.
6. **Guarda de serviço**: uma rota de um serviço não configurado ou desativado responde com um erro explícito. Verifica depois o direito da conta sobre o serviço (e sobre a instância Radarr/Sonarr): leitura para `GET`, escrita nos restantes casos, salvo se a rota declarar `config.permission` (`read` para uma pesquisa enviada como `POST`, `admin` para as definições de um serviço). As páginas que agregam vários serviços (painel, calendário, pesquisa, Descobrir, tópicos em direto, bootstrap) leem apenas o que a conta pode ler (`request.access`).
7. **Rota**: validação zod, chamada ao serviço, resposta serializada pelo seu esquema.
8. **Registo de atividade**: depois de enviada a resposta, cada mutação (`POST`, `PUT`, `PATCH`, `DELETE`) de uma conta com sessão iniciada, e cada tentativa de início de sessão, é registada em `audit_log` (`plugins/audit.ts`). Uma rota nomeia a sua ação com `config.audit` (`{ action, fields?, target? }`: `fields` é a lista de campos do corpo que são mantidos, nunca o corpo em bruto) ou `config.audit: false`; `auditModule()` dá às rotas de um módulo uma ação predefinida, e um handler pode precisar o alvo com `auditTarget()`. Sem declaração, a entrada é `other` com a rota declarada. As ações automáticas usam `app.audit.recordSystem()`.

Os erros têm sempre a forma `{ code, message?, service?, details? }`; o front-end traduz o `code`.

### Módulos e convenções da API

Cada domínio é um plugin Fastify em `src/modules/<domain>`. O caminho da API é `/api` seguido do caminho da página correspondente (por exemplo `/api/medias/films/films/7` para a página apresentada em `/medias/films/films/7`). Assim, os endereços das páginas mantêm-se legíveis e estáveis.

### Integrações

Cada serviço tem o seu cliente em `src/integrations/<service>`, construído sobre uma camada partilhada (`integrations/http`):

- **tempos limite** de ligação e de resposta por chamada;
- um **disjuntor por serviço e por instância**: uma falha de ligação marca o serviço como inacessível durante 10 s, e as chamadas seguintes falham de imediato em vez de esperarem pelo tempo limite;
- **estratégias de autenticação**: chave de API (cabeçalho ou parâmetro de consulta), autenticação Basic, token Bearer, e sessões específicas de cada cliente (cookies do qBittorrent e do Deluge, token do Transmission);
- uma **proteção contra SSRF**: os esquemas que não sejam `http(s)` e os endereços link-local são recusados, incluindo após a resolução DNS, com nova verificação a cada ligação (DNS rebinding);
- **erros tipados** (`UpstreamError`) mapeados para códigos da API (`SERVICE_UNREACHABLE`, `UPSTREAM_ERROR`…).

Os clientes do Radarr, Sonarr, Lidarr e Prowlarr são tipados a partir das respetivas especificações OpenAPI (`make openapi`); as outras respostas são validadas com zod. Os clientes do Radarr, Sonarr e Lidarr partilham `ArrClient` (`integrations/arr`), cujos recursos comuns (comandos, etiquetas, perfis de qualidade, pastas raiz, sistema, fila) são escritos uma única vez para a API v3 e reescritos para `/api/v1/…` no Lidarr e no Chaptarr (livros e audiolivros, apenas com API v1 nativa). A administração do Radarr, Sonarr, Lidarr e Chaptarr partilha um único módulo parametrizado pelo tipo de instância (Lidarr e Chaptarr: apenas qualidade, perfis de metadados e pastas raiz; o seu cliente HTTP reescreve os caminhos comuns `/api/v3/…` para `/api/v1/…`; o Chaptarr, um único servidor, em `/api/livres` sem `:slug`, com perfis por formato e os seus próprios perfis de metadados), e os três clientes torrent partilham uma única vista graças a adaptadores que declaram as suas capacidades.

O TrueNAS é a exceção ao HTTP: `integrations/truenas` comunica com a sua API WebSocket através de dois transportes por trás de uma única interface — JSON-RPC 2.0 em `/api/current` (25.04+) e o protocolo antigo em `/websocket` (24.10) — tentados por esta ordem. `modules/truenas` mantém uma ligação aberta (reaberta com um intervalo crescente), subscreve `reporting.realtime` e serve ele próprio a sonda de saúde e o teste de ligação.

### Cache e atualização

- **Cache stale-while-revalidate**: os dados dispendiosos (bibliotecas, índice do Bazarr, vocabulário de pesquisa, idiomas dos ficheiros de episódio de cada instância Sonarr para o filtro **Idioma em falta**) são servidos a partir da cache; os dados desatualizados são servidos de imediato e atualizados em segundo plano.
- **Fila de atualização no processo** (2 tarefas em simultâneo, sem duplicados por chave): uma atualização nunca corre dentro do pedido que a solicita.
- **Invalidação**: uma mutação (adição, eliminação, ação sobre um torrent…) invalida as entradas relacionadas, para que a leitura seguinte mostre o seu efeito.
- **Históricos de reprodução guardados na base de dados** (`modules/activity/history-store.ts`): os históricos do Plex, do Tautulli e do Tracearr (365 dias) são copiados para `activity_history`, uma linha por reprodução identificada pelo seu id na fonte, com o estado de cada cópia em `activity_history_sync`. A primeira leitura copia todo o período; depois, uma leitura da página Atividade, dos resumos de visualização ou da lista de utilizadores pede à fonte apenas as reproduções desde a mais recente já copiada, menos 24 horas (reproduções terminadas ou agrupadas mais tarde), no máximo uma vez por minuto. As durações dos títulos do Plex são lidas uma vez, quando uma reprodução é copiada, e guardadas com ela. Em segundo plano, cada fonte ativada é lida na íntegra uma vez por dia, o que também remove as reproduções eliminadas na fonte. As reproduções com mais de 365 dias são purgadas; um outro endereço de servidor ou um novo formato de linha esvazia a cópia, que é lida de novo. Uma fonte que não responde mantém a sua cópia.

### Tempo real

`GET /api/events?topics=…` abre um fluxo **Server-Sent Events** multiplexado por separador. Cada tópico (`downloads.qbittorrent`, `queue.radarr.films`…) tem um **poller partilhado** que só corre enquanto existir um subscritor e difunde cada leitura a todos eles. Cinco separadores abertos na mesma página provocam, portanto, uma única chamada ao serviço por intervalo. Uma falha duplica o intervalo (até 2 minutos). Sem SSE, o front-end recorre a polling simples.

A **frequência de atualização** da conta (`eco`, `normal`, `fast`, uma preferência do utilizador) acompanha o fluxo (`&rate=`): cada tópico pertence a uma família (transferências, sistema, reprodução, monitorização), e `refreshInterval()` em `@hubarr/shared` converte o seu intervalo normal no do subscritor. Um poller segue o intervalo mais curto entre os seus subscritores, nunca abaixo de um segundo, e um recém-chegado mais rápido antecipa a leitura seguinte. O navegador aplica a mesma regra ao seu próprio polling, reabre o fluxo quando a frequência muda e fecha-o quando o separador fica oculto durante 15 segundos. As leituras partilhadas dos dados mais movimentados (torrents, fila Usenet, filas do Radarr/Sonarr, visão geral do TrueNAS) mantêm-se frescas durante um segundo, pelo que vários separadores ou contas na frequência **Rápida** fazem, no máximo, uma chamada por segundo a um serviço.

A **monitorização dos serviços** (`modules/monitoring`) é a exceção: o seu poller corre em segundo plano, haja ou não subscritores. Reutiliza a saúde partilhada dos serviços (`ServiceHealthMonitor`, cache de 10 segundos, também por trás da entrada de menu **Serviços**), guarda cada verificação em `service_sample`, resume por hora as verificações com mais de 48 horas, lê as versões e as atualizações (API do serviço, ou então lançamentos no GitHub, em cache durante 6 horas) e emite as notificações `service_down`, `service_up` e `update_available`. Uma vez por hora, regista também a ocupação dos volumes (`modules/storage`: discos das pastas raiz do Radarr/Sonarr, pools do TrueNAS) em `storage_sample`, a partir do qual `GET /api/monitoring/storage` calcula uma tendência linear a 30 dias e a data estimada de enchimento, e envia `storage_full` abaixo do limiar de alerta. A sua verificação de atualizações executa também a do próprio Hubarr (`modules/app-update`: versão mais recente do repositório público com as respetivas notas, notificação `hubarr_update`, `GET /api/a-propos/update` para os administradores).

O **resumo semanal** (`modules/weekly-digest`) tem o seu próprio temporizador, definido para o dia e a hora guardados com as definições de notificação (fuso horário do servidor): a essa hora, se um canal ou um dispositivo subscrito tiver assinalado `weekly_digest`, lê o histórico de importações dos últimos sete dias (`/history/since` de cada instância Radarr, Sonarr e Lidarr e do Chaptarr) e um único resumo de visualização (Tracearr, ou então Tautulli, ou então Plex), e emite `weekly_digest` identificado pelo dia da ocorrência (o barramento de notificações descarta as repetições, mesmo entre reinícios). `GET /api/resume-semaine` constrói o mesmo resumo dentro do âmbito de acesso da conta, partilhado durante cinco minutos entre contas com os mesmos direitos.

### Base de dados

SQLite em modo WAL em `HUBARR_DATA_DIR` (`/data/hubarr.db`). Tabelas principais:

| Tabela                  | Conteúdo                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`                  | Contas: e-mail, hash argon2id, função, nome, avatar, preferências de apresentação                                                                                           |
| `user_permission`       | Acesso de uma conta que não é de administrador: serviço, instância Radarr/Sonarr, nível (`read`, `write`)                                                                   |
| `session`               | Sessões: hash SHA-256 do token, dados, expiração deslizante                                                                                                                 |
| `oidc_request`          | Contas de início de sessão único a aguardar a aprovação de um administrador: emissor, sujeito, nome, e-mail, última tentativa                                               |
| `setting`               | Definições chave-valor em JSON validado (preferências, painel, estado da configuração)                                                                                      |
| `service_instance`      | Uma linha por serviço ou instância: tipo, slug, nome, URL, credenciais, opções, predefinição, ativação, ordem                                                               |
| `watchlist_item`        | Lista para ver do TMDB e respetivas notas                                                                                                                                   |
| `anime_mapping`         | Correspondências AniList → TVDB memorizadas no separador Temporada de anime (globais, todas as instâncias do Sonarr), com títulos e temporada                               |
| `notification_channel`  | Canais de notificação (ntfy, Discord, Pushover, webhook): nome, definições com os respetivos segredos, eventos e prioridades                                                |
| `notification_log`      | Notificações enviadas nos últimos 30 dias, por canal (estado, motivo de uma falha)                                                                                          |
| `push_subscription`     | Subscrições web push dos navegadores: conta, endereço push, chaves do navegador, eventos assinalados, última entrega                                                        |
| `service_sample`        | Verificações de monitorização das últimas 48 horas (alvo, hora, sucesso, latência)                                                                                          |
| `truenas_metric`        | Medições do TrueNAS (CPU, memória, temperatura), uma por verificação de monitorização, guardadas durante 7 dias                                                             |
| `host_metric`           | Medições da máquina que executa o Hubarr (CPU, carga, memória, temperatura, rede, contentor do Hubarr), uma por verificação de monitorização, guardadas durante 48 horas    |
| `host_metric_hourly`    | Médias horárias de `host_metric`, guardadas durante 30 dias                                                                                                                 |
| `glances_metric`        | Medições da máquina lidas pelo Glances (CPU, carga, memória, temperatura, rede, todos os contentores), uma por verificação de monitorização, guardadas durante 48 horas     |
| `glances_metric_hourly` | Médias horárias de `glances_metric`, guardadas durante 30 dias                                                                                                              |
| `gpu_metric`            | Medições de cada placa gráfica lida pelo gpu-dashboard (utilização, vídeo, memória, temperatura, consumo), uma por verificação da monitorização, guardadas durante 48 horas |
| `gpu_metric_hourly`     | Médias horárias de `gpu_metric`, guardadas durante 30 dias                                                                                                                  |
| `audible_follow`        | Séries e livros da Audible acompanhados por cada conta: tipo, ASIN, mercado, título, última verificação e o seu erro                                                        |
| `audible_book`          | Volumes conhecidos de cada acompanhamento: ASIN, número, data de lançamento, capa, lançamento já notificado                                                                 |
| `stalled_download`      | Transferências vistas como bloqueadas: primeira deteção, notificada, ignorada, ação automática realizada                                                                    |
| `storage_sample`        | Ocupação dos volumes (volume, nome, origem, bytes usados e totais), uma leitura por hora, guardadas durante 90 dias                                                         |
| `service_sample_hourly` | Verificações de monitorização com mais de 48 horas, resumidas por hora, guardadas durante 90 dias                                                                           |
| `audit_log`             | Registo de atividade: conta, ação, alvo, serviço, resultado, endereço IP, detalhes permitidos (90 dias)                                                                     |

As migrações SQL (Drizzle) são executadas **no arranque**, após uma cópia `hubarr.db.bak`. O servidor recusa-se a arrancar com uma base de dados mais recente do que ele próprio (downgrade) ou com uma base de dados estranha.

## Front-end

- **Arranque**: `GET /api/bootstrap` devolve o utilizador, o token CSRF, o idioma e o estado da configuração. O tema é fixo (`packages/shared/src/theme/palette.ts`, uma variante escura e uma clara): `public/theme-init.js` aplica a variante guardada pelo navegador e `GET /api/theme.css` o fundo correspondente antes da primeira renderização (sem flash de cor).
- **Dados**: TanStack Query para todas as leituras (cache, novas obtenções, invalidação após mutações); o cliente da API acrescenta o token CSRF, repete uma vez um pedido recusado por token expirado e mapeia os erros.
- **Navegação**: os endereços das páginas são os que aparecem na barra do navegador; as guardas do router tratam da configuração, do início de sessão, da função e dos serviços indisponíveis.
- **Interface**: Vuetify 4, mobile first. Menu lateral permanente num computador, sem barra superior (entradas construídas por `app/drawer.ts`: Início, Descobrir, Calendário, Pedidos, depois os grupos Biblioteca e Fluxo; cada página tem o seu título com `PageHeader`); no telemóvel, uma dock flutuante fora do layout Vuetify (`app/mobile-nav.ts`: Início, Filmes e Séries na última instância aberta, Calendário, Mais; o conteúdo mantém `--hb-dock-space` livre em baixo, e uma vista pode ocultar a dock com `useHideDock`), uma página **Mais** de cartões de navegação (`app/more.ts`, `components/NavCardList.vue`, contadores partilhados com o menu lateral em `app/nav-badges.ts`) e um botão de ação flutuante redondo acima da dock; uma rota declara os separadores da sua página (`meta.tabs`, filtrados por uma condição `visible` opcional, `app/route-tabs.ts`), apresentados por baixo do título no telemóvel; os marcadores de cor das instâncias usam por predefinição a cor do serviço, depois `INSTANCE_COLORS`; tema único (escuro por predefinição, variante clara escolhida por navegador) com uma única cor de destaque; as cores dos serviços (`SERVICE_COLORS`) são apenas marcadores junto a um nome. As fontes Sora (títulos), DM Sans (texto e algarismos tabulares) e JetBrains Mono (apenas código: registos, caminhos) estão incluídas (`@fontsource`); os papéis do tema, a escala tipográfica e as variáveis de espaçamento vivem em `packages/shared/src/theme/palette.ts` e `app/theme/theme.css` (classes `.num` para algarismos, `.code` para código, `.micro-label`); as medidas dos componentes vivem em `theme.css` (`--hb-radius-*`, `--hb-*-height`: botões em pastilha de 44 px num computador e 48 px no telemóvel, campos de formulário de 48/52 px com raio de 14 px, campos de pesquisa em pastilha de 48 px, chips de filtro de 40 px, distintivos de 24 px, interruptores de 46 × 28, caixas de verificação de 22 px desenhadas por `components/checkbox-icons.ts`, separadores de 48 px com um sublinhado de 3 px, diálogos com raio de 28 px sobre um fundo escurecido a 60 %), aplicadas uma única vez para toda a aplicação através dos defaults do Vuetify (`app/plugins/vuetify.ts`) e da camada `vuetify-overrides` de `components/ds/design-system.css` (botões, campos, interruptor, caixa de verificação, barras de progresso sobre o carril `track`, separadores, tabelas, diálogos, anel de foco comum). Os componentes de base vivem em `components/ds` (`PageHeader`, `StatTile`, `SegmentedControl` para grupos de botões de escolha única com `aria-pressed` e um tamanho `large`, `FilterChips` para filtros de escolha única, `ToggleChips` para chips de escolha múltipla, `StatusChip` para distintivos de estado com um ponto e uma etiqueta, incluindo um distintivo `overlay` claro sobre os cartazes, `PosterCard`, `ServiceDot` para marcadores de cor, `StatusDot` para um ponto colorido seguido da sua etiqueta, `progressColor()` para os preenchimentos de progresso): os ecrãs usam-nos em vez de variantes locais. Os ícones são **Material Symbols** (estilo Rounded, Apache-2.0): apenas os caminhos em uso são mantidos em `apps/web/src/components/symbols.ts`, desenhados por um conjunto de ícones Vuetify (`app/plugins/material-symbols.ts`) que cobre também os ícones do próprio Vuetify. Para acrescentar um ícone, copie o caminho de `rounded/<name>.svg` (ou `<name>-fill.svg`) de `@material-symbols/svg-400` para esse ficheiro.
- **Traduções**: um catálogo JSON por idioma (EN, FR, ES, DE, IT, PT-PT) em formato ICU em `packages/shared/src/i18n`, carregado por idioma. Uma regra ESLint proíbe texto escrito diretamente nos componentes.
- **Cache persistente**: uma lista de consultas TanStack Query permitidas (painel, Descobrir, calendário, bibliotecas e páginas do Radarr/Sonarr) é guardada no IndexedDB (`app/query-persist.ts`, `@tanstack/query-persist-client-core`) e restaurada antes da montagem, sendo depois revalidada; uma barra fina no topo mostra a atualização. A chave da cache combina `HUBARR_VERSION` e o id do utilizador, com uma idade máxima de 24 horas; é apagada da memória e do armazenamento assim que a sessão termina ou muda de utilizador. Os registos, as definições, o perfil e os fluxos em tempo real nunca são persistidos; as imagens não são guardadas (apenas os seus URL: os públicos do TMDB, ou o proxy de imagens do Hubarr), e nenhum endereço dos serviços do utilizador é guardado.
- **PWA**: manifesto, ícones e um service worker (`public/sw.js`) que só coloca em cache o esqueleto da aplicação, nunca os dados. Mostra também as notificações web push (cifradas segundo o RFC 8291 e assinadas com VAPID pelo servidor, apenas com `node:crypto`). Em desenvolvimento (`make dev`), o worker é registado como versão `dev`: não coloca nada em cache e só trata das notificações.

## Segurança

- **Palavras-passe** com hash argon2id; as **sessões** usam um token aleatório de 256 bits do qual só o hash é guardado; cookie `HttpOnly`, `SameSite=Lax`, `Secure` em HTTPS, cujo caminho está limitado ao prefixo de caminho. Os direitos são relidos a cada pedido, e os fluxos de atualização em direto fecham-se ao terminar a sessão ou quando os direitos da conta mudam.
- **CSRF**: token sincronizador em todas as mutações, incluindo o início de sessão, mais verificações de `Sec-Fetch-Site` e `Origin`.
- **Limitação dos inícios de sessão**: 5 tentativas em 15 minutos por conta e IP, 25 por IP, e 50 por conta independentemente do IP (um cliente de confiança como proxy pode alterar o seu `X-Forwarded-For` à vontade). Um endereço IP a partir do qual a conta iniciou sessão nos últimos 30 dias está isento deste último limite, para que tentativas vindas de outro lado não possam bloquear a conta. A verificação da palavra-passe atual a partir do perfil tem o mesmo limite de 5 tentativas.
- **Início de sessão com um servidor multimédia** (Plex, Emby, Jellyfin): só as contas associadas a um utilizador do servidor podem iniciar sessão; o token emitido pelo servidor nunca é guardado (as sessões do Emby e do Jellyfin são fechadas de imediato), a palavra-passe vai apenas para o servidor multimédia, e cada recusa de um nome de utilizador e palavra-passe recebe a mesma resposta `INVALID_CREDENTIALS` após a mesma chamada ao servidor, com a mesma limitação que o início de sessão por palavra-passe.
- **Cabeçalhos**: CSP estrita (`script-src 'self'`, sem script inline na aplicação), `frame-ancestors` configurável (`HUBARR_FRAME_ANCESTORS`), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy`.
- **Segredos dos serviços** guardados do lado do servidor e nunca devolvidos ao navegador; uma importação que altera a origem (esquema, host, porta) de um serviço apaga os seus segredos guardados, e um segredo mascarado de um indexador, aplicação ou cliente só é mantido quando o seu destino não muda.
- **Associação de contas**: o início de sessão único, o início de sessão com um servidor multimédia e as associações ao Tracearr nunca se apoderam de uma conta protegida (administrador, ou conta com palavra-passe); essas associações fazem-se a partir do perfil de uma conta com sessão iniciada, ou por um administrador; uma conta Tracearr só é associada por um administrador.
- **Tamanhos**: os corpos de pedido JSON estão limitados a 1 MiB (exceto envios de ficheiros), e as respostas dos serviços são lidas até um limite fixo.
- **Pedidos de saída e erros**: as subscrições web push só chegam a endereços públicos da Internet; as mensagens de erro enviadas ao navegador não contêm nenhum URL ou endereço interno (os detalhes vão para o registo do servidor).
- **Ficheiros de dados**: os ficheiros em `/data` não são legíveis pelos outros utilizadores do host (a base de dados e as suas cópias de segurança são privadas da conta que executa o Hubarr).
- **Proxy de imagens** restrito aos caminhos esperados de cada serviço.
- **Reverse proxy**: `X-Forwarded-*` e `X-Forwarded-Prefix` só são considerados fiáveis quando vêm dos endereços em `HUBARR_TRUST_PROXY`.

## Imagem Docker e operação

O `docker/Dockerfile` multi-stage produz a imagem final:

1. **build**: instala as dependências bloqueadas, constrói o front-end (Vite), o servidor (tsup) e a documentação (VitePress);
2. **prune**: `pnpm deploy --prod` mantém apenas as dependências de execução; os binários nativos (SQLite, argon2) são carregados durante a construção, que falha se faltarem;
3. **runtime**: `node:26-alpine`, `tini`, volume `/data`, porta 7070, `HEALTHCHECK` em `/api/health`. O entrypoint atribui `/data` a `PUID:PGID` (1000 por predefinição) e depois inicia o Hubarr sob essa identidade com `su-exec`: o servidor nunca corre como root, e o código da aplicação pertence ao root, só de leitura para o servidor.

A imagem é publicada no GitHub Container Registry (`ghcr.io/kilianmahe/hubarr`) como um manifesto multiarquitetura, **amd64** e **arm64**; `make build` constrói-a a partir do código-fonte para a arquitetura da máquina. O JavaScript é construído uma única vez na plataforma da máquina de construção; o better-sqlite3 e o argon2 incluem binários musl pré-compilados para as duas arquiteturas, e a imagem mantém apenas os do alvo, pelo que o arm64 nunca compila nada sob emulação. Toda a configuração passa por variáveis de ambiente (ver [Instalação](./instalacao.md#variaveis-de-ambiente)). Os registos vão para a saída padrão (nível `HUBARR_LOG_LEVEL`), com os segredos mascarados; as últimas 1000 entradas são também guardadas em memória para a página **Registos** (`GET /api/admin/logs`, nível `HUBARR_LOG_BUFFER_LEVEL`).

**Cópia de segurança**: todo o estado do Hubarr vive na pasta montada em `/data` (base de dados, cópia de segurança automática, avatares). A exportação JSON das definições transporta também a configuração dos serviços para outra instalação.

## Qualidade

- **Vitest** para o servidor (serviços, clientes HTTP contra agentes simulados, cache, rotas via `fastify.inject`) e para o front-end (componentes, composables).
- **Playwright** contra a verdadeira imagem de produção e um servidor de **serviços falsos** (`e2e/mocks`), em computador e em telemóvel, com verificações de acessibilidade.
- **ESLint** (regras com tipos, cabeçalho de licença SPDX, sem texto escrito diretamente), **Prettier**, `vue-tsc`, e verificação das licenças das dependências.
- Estas verificações correm no Docker através de `make check` e `make e2e`, e um hook git executa o lint e a verificação de tipos antes de cada commit.
