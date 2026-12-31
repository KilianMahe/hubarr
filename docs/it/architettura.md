# Architettura tecnica

Questa pagina descrive **come è costruito Hubarr**: componenti, flussi, dati, sicurezza e gestione operativa. È pensata per chi ospita Hubarr e vuole capire cosa gira, e per chi vuole contribuire (vedi anche [Sviluppare Hubarr](./sviluppo.md)).

## Panoramica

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

Un **unico processo Node** serve il front end, la documentazione e l'API. Non c'è alcun database esterno, nessun Redis e nessun worker separato: la cache, la coda di aggiornamento e il tempo reale vivono nel processo. Il browser non contatta mai direttamente un servizio; solo le immagini TMDB vengono caricate da `image.tmdb.org`, le altre immagini (Plex, Emby, Tracearr) passano da un proxy di Hubarr.

## Stack software

| Livello        | Scelta                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Server         | Node.js 26, **Fastify 5**, **zod 4** (validazione e serializzazione), **Drizzle ORM** + **better-sqlite3**, **argon2id** (password), undici (HTTP in uscita) |
| Front end      | **Vue 3.5** + Vite, **Vuetify 4** (Material), Vue Router, Pinia, **TanStack Query**, vue-i18n con messaggi ICU (`intl-messageformat`)                        |
| Documentazione | VitePress, multilingue, integrata nell'immagine                                                                                                              |
| Linguaggio     | TypeScript rigoroso ovunque (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)                                                             |
| Pacchetto      | Un'unica immagine Docker (`node:26-alpine`, `tini`, server con `PUID:PGID`, mai root)                                                                        |

## Struttura del repository

Un monorepo **pnpm**:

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

**`packages/shared` è l'unica fonte dei contratti**: ogni endpoint dichiara i suoi schemi zod (parametri, body, risposta) in `packages/shared/src/schemas`. Il server li usa per validare l'input e serializzare l'output (una chiave fuori dallo schema non esce mai), il front end per tipizzare le sue chiamate e validare le risposte. Una modifica di contratto rompe quindi la compilazione da entrambe le parti.

## Server

### Ciclo di vita di una richiesta

1. **`rewriteUrl`** rimuove il prefisso di percorso facoltativo (`HUBARR_BASE_PATH`).
2. **Sessioni**: il cookie `hubarr_session` viene risolto in una sessione e un utente.
3. **CSRF**: ogni modifica richiede l'header `x-csrf-token` della sessione; le richieste `Sec-Fetch-Site` cross-site o con header `Origin` estranei vengono rifiutate.
4. **Guardia di configurazione**: finché la procedura guidata non è completata, l'API risponde `409 SETUP_REQUIRED`.
5. **Controllo degli accessi**: ogni route dichiara la sua policy, altrimenti il server si rifiuta di avviarsi: `config.access` vale `public` (nessuna sessione), `user` (qualsiasi account connesso: route personali, e pagine che aggregano più servizi e filtrano tramite `request.access`), `admin` (impostato su un intero modulo da `guardAdminModule()`) o `service` (impostato da `guardServiceModule()`; una route che non dichiara alcun servizio resta riservata agli amministratori), oppure la route dichiara `config.service`. L'accesso viene verificato in `onRequest`, prima della validazione e prima dello stato di configurazione del servizio: un account senza il diritto riceve 403 e non apprende nulla sul formato atteso, sul fatto che il servizio sia configurato o che uno slug esista. `test/plugins/route-policies.test.ts` chiama ogni route: 401 senza sessione, 403 per un account senza diritti, e l'elenco delle route `user` è fissato.
6. **Guardia del servizio**: una route di un servizio non configurato o disattivato risponde con un errore esplicito. Verifica poi il diritto dell'account sul servizio (e sull'istanza Radarr/Sonarr): lettura per `GET`, scrittura altrimenti, a meno che la route non dichiari `config.permission` (`read` per una ricerca inviata come `POST`, `admin` per le impostazioni di un servizio). Le pagine che aggregano più servizi (dashboard, calendario, ricerca, scopri, topic in tempo reale, bootstrap) leggono solo ciò che l'account può leggere (`request.access`).
7. **Route**: validazione zod, chiamata al servizio, risposta serializzata dal suo schema.
8. **Registro attività**: una volta inviata la risposta, ogni modifica (`POST`, `PUT`, `PATCH`, `DELETE`) di un account connesso, e ogni tentativo di accesso, viene registrata in `audit_log` (`plugins/audit.ts`). Una route dà un nome alla sua azione con `config.audit` (`{ action, fields?, target? }`: `fields` è l'allowlist dei campi del body conservati, mai il body grezzo) o `config.audit: false`; `auditModule()` assegna alle route di un modulo un'azione predefinita, e un handler può precisare il bersaglio con `auditTarget()`. Senza dichiarazione, la voce è `other` con la route dichiarata. Le azioni automatiche usano `app.audit.recordSystem()`.

Gli errori hanno sempre la forma `{ code, message?, service?, details? }`; il front end traduce il `code`.

### Moduli e convenzioni dell'API

Ogni dominio è un plugin Fastify in `src/modules/<domain>`. Il percorso dell'API è `/api` seguito dal percorso della pagina corrispondente (per esempio `/api/medias/films/films/7` per la pagina mostrata su `/medias/films/films/7`). Gli indirizzi delle pagine restano così leggibili e stabili.

### Integrazioni

Ogni servizio ha il suo client in `src/integrations/<service>`, costruito su uno strato condiviso (`integrations/http`):

- **timeout** di connessione e di risposta per chiamata;
- un **circuit breaker per servizio e per istanza**: un errore di connessione segna il servizio come irraggiungibile per 10 s, e le chiamate successive falliscono subito invece di attendere il timeout;
- **strategie di autenticazione**: chiave API (header o query), Basic auth, token Bearer e sessioni specifiche del client (cookie di qBittorrent e Deluge, token di Transmission);
- una **protezione SSRF**: schemi diversi da `http(s)` e indirizzi link-local vengono rifiutati, anche dopo la risoluzione DNS, con una nuova verifica a ogni connessione (DNS rebinding);
- **errori tipizzati** (`UpstreamError`) mappati su codici API (`SERVICE_UNREACHABLE`, `UPSTREAM_ERROR`…).

I client di Radarr, Sonarr, Lidarr e Prowlarr sono tipizzati a partire dalle loro specifiche OpenAPI (`make openapi`); le altre risposte vengono validate con zod. I client di Radarr, Sonarr e Lidarr condividono `ArrClient` (`integrations/arr`), le cui risorse comuni (comandi, tag, profili qualità, cartelle radice, sistema, coda) sono scritte una volta per l'API v3 e riscritte in `/api/v1/…` per Lidarr e Chaptarr (libri e audiolibri, solo API v1 nativa). L'amministrazione di Radarr, Sonarr, Lidarr e Chaptarr condivide un unico modulo parametrizzato per tipo di istanza (Lidarr e Chaptarr: solo qualità, profili di metadati e cartelle radice; il loro client HTTP riscrive i percorsi comuni `/api/v3/…` in `/api/v1/…`; Chaptarr, un unico server, sotto `/api/livres` senza `:slug`, con profili per formato e i propri profili di metadati), e i tre client torrent condividono un'unica vista grazie ad adattatori che dichiarano le loro capacità.

TrueNAS è l'eccezione all'HTTP: `integrations/truenas` dialoga con la sua API WebSocket con due trasporti dietro un'unica interfaccia — JSON-RPC 2.0 su `/api/current` (25.04+) e il protocollo legacy su `/websocket` (24.10) — provati in quest'ordine. `modules/truenas` mantiene una connessione aperta (riaperta con un ritardo crescente), si iscrive a `reporting.realtime` e gestisce da sé la sonda di stato e il test di connessione.

### Cache e aggiornamento

- **Cache stale-while-revalidate**: i dati costosi (librerie, indice di Bazarr, vocabolario di ricerca, lingue dei file degli episodi di ogni istanza Sonarr per il filtro **Lingua mancante**) vengono serviti dalla cache; i dati scaduti vengono serviti subito e aggiornati in background.
- **Coda di aggiornamento nel processo** (2 job simultanei, deduplicati per chiave): un aggiornamento non viene mai eseguito all'interno della richiesta che lo chiede.
- **Invalidazione**: una modifica (aggiunta, eliminazione, azione su un torrent…) invalida le voci collegate, così la lettura successiva ne mostra l'effetto.
- **Cronologie di riproduzione conservate nel database** (`modules/activity/history-store.ts`): le cronologie di Plex, Tautulli e Tracearr (365 giorni) vengono copiate in `activity_history`, una riga per riproduzione identificata dal suo id nella fonte, con lo stato di ogni copia in `activity_history_sync`. La prima lettura copia l'intero periodo; poi una lettura della pagina Attività, dei riepiloghi di visione o dell'elenco degli utenti chiede alla fonte solo le riproduzioni successive alla più recente copiata, meno 24 ore (riproduzioni terminate o raggruppate più tardi), al massimo una volta al minuto. Le durate dei titoli Plex vengono lette una volta, quando una riproduzione viene copiata, e conservate con essa. In background, ogni fonte attivata viene letta per intero una volta al giorno, il che rimuove anche le riproduzioni eliminate nella fonte. Le riproduzioni più vecchie di 365 giorni vengono eliminate; un altro indirizzo del server o un nuovo formato di riga svuota la copia, che viene riletta. Una fonte che non risponde conserva la sua copia.

### Tempo reale

`GET /api/events?topics=…` apre un flusso **Server-Sent Events** multiplexato per scheda. Ogni topic (`downloads.qbittorrent`, `queue.radarr.films`…) ha un **poller condiviso** che gira solo finché esiste un iscritto e trasmette ogni lettura a tutti. Cinque schede aperte sulla stessa pagina generano quindi una sola chiamata al servizio per intervallo. Un errore raddoppia l'intervallo (fino a 2 minuti). Senza SSE, il front end ripiega su un semplice polling.

La **frequenza di aggiornamento** dell'account (`eco`, `normal`, `fast`, una preferenza dell'utente) viaggia con il flusso (`&rate=`): ogni topic appartiene a una famiglia (download, sistema, riproduzione, monitoraggio), e `refreshInterval()` in `@hubarr/shared` trasforma il suo intervallo normale in quello dell'iscritto. Un poller segue l'intervallo più breve tra i suoi iscritti, mai sotto un secondo, e un nuovo iscritto più veloce anticipa la lettura successiva. Il browser applica la stessa regola al proprio polling, riapre il flusso quando la frequenza cambia e lo chiude quando la scheda è nascosta da 15 secondi. Le letture condivise dei dati più sollecitati (torrent, coda Usenet, code di Radarr/Sonarr, panoramica TrueNAS) restano fresche per un secondo, così più schede o account in Veloce fanno comunque al massimo una chiamata al secondo a un servizio.

Il **monitoraggio dei servizi** (`modules/monitoring`) è l'eccezione: il suo poller gira in background che qualcuno sia iscritto o no. Riutilizza lo stato condiviso dei servizi (`ServiceHealthMonitor`, cache di 10 secondi, usato anche dalla voce di menu **Servizi**), salva ogni controllo in `service_sample`, riassume per ora i controlli più vecchi di 48 ore, legge versioni e aggiornamenti (API del servizio, altrimenti release GitHub, in cache per 6 ore) ed emette le notifiche `service_down`, `service_up` e `update_available`. Una volta all'ora registra anche il riempimento dei volumi (`modules/storage`: dischi delle cartelle radice di Radarr/Sonarr, pool TrueNAS) in `storage_sample`, da cui `GET /api/monitoring/storage` calcola una tendenza lineare su 30 giorni e la data stimata di riempimento, e invia `storage_full` sotto la soglia di avviso. Il suo controllo degli aggiornamenti esegue anche quello di Hubarr (`modules/app-update`: ultima release del repository pubblico con le sue note, notifica `hubarr_update`, `GET /api/a-propos/update` per gli amministratori).

Il **riepilogo settimanale** (`modules/weekly-digest`) ha un proprio timer, impostato sul giorno e sull'ora salvati con le impostazioni delle notifiche (fuso orario del server): a quell'ora, se un canale o un dispositivo iscritto ha selezionato `weekly_digest`, legge la cronologia delle importazioni degli ultimi sette giorni (`/history/since` di ogni istanza di Radarr, Sonarr e Lidarr e di Chaptarr) e un unico riepilogo di visione (Tracearr, altrimenti Tautulli, altrimenti Plex), poi emette `weekly_digest` identificato dal giorno dell'occorrenza (il bus delle notifiche scarta le ripetizioni, anche tra un riavvio e l'altro). `GET /api/resume-semaine` costruisce lo stesso riepilogo nel perimetro di accesso dell'account, condiviso per cinque minuti tra account con gli stessi diritti.

### Database

SQLite in modalità WAL in `HUBARR_DATA_DIR` (`/data/hubarr.db`). Tabelle principali:

| Tabella                 | Contenuto                                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`                  | Account: e-mail, hash argon2id, ruolo, nome, avatar, preferenze di visualizzazione                                                                             |
| `user_permission`       | Accessi di un account non amministratore: servizio, istanza Radarr/Sonarr, livello (`read`, `write`)                                                           |
| `session`               | Sessioni: hash SHA-256 del token, dati, scadenza scorrevole                                                                                                    |
| `oidc_request`          | Account single sign-on in attesa dell'approvazione di un amministratore: issuer, subject, nome, e-mail, ultimo tentativo                                       |
| `setting`               | Impostazioni chiave-valore in JSON validato (preferenze, dashboard, stato della configurazione)                                                                |
| `service_instance`      | Una riga per servizio o istanza: tipo, slug, nome, URL, credenziali, opzioni, predefinita, attivata, ordine                                                    |
| `watchlist_item`        | Watchlist TMDB e relative note                                                                                                                                 |
| `anime_mapping`         | Corrispondenze AniList → TVDB salvate dalla scheda Stagione anime (globali, tutte le istanze Sonarr), con titoli e stagione                                    |
| `notification_channel`  | Canali di notifica (ntfy, Discord, Pushover, webhook): nome, impostazioni con i loro segreti, eventi e priorità                                                |
| `notification_log`      | Notifiche inviate negli ultimi 30 giorni, per canale (stato, motivo di un errore)                                                                              |
| `push_subscription`     | Iscrizioni web push del browser: account, indirizzo push, chiavi del browser, eventi selezionati, ultima consegna                                              |
| `service_sample`        | Controlli del monitoraggio delle ultime 48 ore (bersaglio, ora, esito, latenza)                                                                                |
| `truenas_metric`        | Misure di TrueNAS (CPU, memoria, temperatura), una per controllo del monitoraggio, conservate 7 giorni                                                         |
| `host_metric`           | Misure della macchina su cui gira Hubarr (CPU, carico, memoria, temperatura, rete, container di Hubarr), una per controllo del monitoraggio, conservate 48 ore |
| `host_metric_hourly`    | Medie orarie di `host_metric`, conservate 30 giorni                                                                                                            |
| `glances_metric`        | Misure della macchina lette da Glances (CPU, carico, memoria, temperatura, rete, tutti i container), una per controllo del monitoraggio, conservate 48 ore     |
| `glances_metric_hourly` | Medie orarie di `glances_metric`, conservate 30 giorni                                                                                                         |
| `gpu_metric`            | Misure di ogni scheda grafica letta da gpu-dashboard (utilizzo, video, memoria, temperatura, consumo), una per controllo del monitoraggio, conservate 48 ore   |
| `gpu_metric_hourly`     | Medie orarie di `gpu_metric`, conservate 30 giorni                                                                                                             |
| `audible_follow`        | Serie e libri Audible seguiti da ogni account: tipo, ASIN, mercato, titolo, ultimo controllo e il suo errore                                                   |
| `audible_book`          | Volumi noti di ogni elemento seguito: ASIN, numero, data di uscita, copertina, uscita già notificata                                                           |
| `stalled_download`      | Download visti bloccati: prima rilevazione, notificato, ignorato, azione automatica eseguita                                                                   |
| `storage_sample`        | Occupazione dei volumi (volume, nome, fonte, byte usati e totali), una lettura all'ora, conservata 90 giorni                                                   |
| `service_sample_hourly` | Controlli del monitoraggio più vecchi di 48 ore, riassunti per ora, conservati 90 giorni                                                                       |
| `audit_log`             | Registro attività: account, azione, bersaglio, servizio, esito, indirizzo IP, dettagli in allowlist (90 giorni)                                                |

Le migrazioni SQL (Drizzle) vengono eseguite **all'avvio**, dopo una copia `hubarr.db.bak`. Il server si rifiuta di avviarsi su un database più recente di sé (downgrade) o su un database estraneo.

## Front end

- **Avvio**: `GET /api/bootstrap` restituisce l'utente, il token CSRF, la lingua e lo stato della configurazione. Il tema è fisso (`packages/shared/src/theme/palette.ts`, una variante scura e una chiara): `public/theme-init.js` imposta la variante salvata dal browser e `GET /api/theme.css` lo sfondo corrispondente prima del primo rendering (nessun lampo di colore).
- **Dati**: TanStack Query per ogni lettura (cache, nuovi recuperi, invalidazione dopo le modifiche); il client API aggiunge il token CSRF, ripete una volta una richiesta rifiutata per token scaduto e mappa gli errori.
- **Navigazione**: gli indirizzi delle pagine sono quelli mostrati nella barra del browser; le guardie del router gestiscono configurazione iniziale, accesso, ruolo e servizi non disponibili.
- **Interfaccia**: Vuetify 4, mobile first. Menu laterale permanente su computer, senza barra superiore (voci costruite da `app/drawer.ts`: Home, Scopri, Calendario, Richieste, poi i gruppi Libreria e Pipeline; ogni pagina porta il proprio titolo con `PageHeader`); su mobile, un dock flottante fuori dal layout Vuetify (`app/mobile-nav.ts`: Home, Film e Serie sull'ultima istanza aperta, Calendario, Altro; il contenuto lascia libero `--hb-dock-space` in basso, e una vista può nascondere il dock con `useHideDock`), una pagina **Altro** di schede di navigazione (`app/more.ts`, `components/NavCardList.vue`, contatori condivisi con il menu laterale in `app/nav-badges.ts`) e un pulsante d'azione flottante rotondo sopra il dock; una route dichiara le schede della sua pagina (`meta.tabs`, filtrate da una condizione `visible` facoltativa, `app/route-tabs.ts`), mostrate sotto il titolo su mobile; i marcatori di colore delle istanze usano per impostazione predefinita il colore del servizio, poi `INSTANCE_COLORS`; tema unico (scuro per impostazione predefinita, variante chiara scelta per browser) con un solo colore d'accento; i colori dei servizi (`SERVICE_COLORS`) sono solo marcatori accanto a un nome. I font Sora (titoli), DM Sans (testo e cifre tabellari) e JetBrains Mono (solo codice: log, percorsi) sono inclusi (`@fontsource`); i ruoli del tema, la scala tipografica e le variabili di spaziatura si trovano in `packages/shared/src/theme/palette.ts` e `app/theme/theme.css` (classi `.num` per le cifre, `.code` per il codice, `.micro-label`); le misure dei componenti si trovano in `theme.css` (`--hb-radius-*`, `--hb-*-height`: pulsanti a pillola di 44 px su computer e 48 px su mobile, campi dei moduli con raggio di 14 px da 48/52 px, campi di ricerca a pillola da 48 px, chip di filtro da 40 px, badge da 24 px, interruttori 46 × 28, caselle di controllo da 22 px disegnate da `components/checkbox-icons.ts`, schede da 48 px con una sottolineatura di 3 px, finestre di dialogo con raggio di 28 px su uno scrim al 60 %), applicate una volta per tutta l'app tramite i default di Vuetify (`app/plugins/vuetify.ts`) e il livello `vuetify-overrides` di `components/ds/design-system.css` (pulsanti, campi, interruttore, casella di controllo, barre di avanzamento sulla traccia `track`, schede, tabelle, finestre di dialogo, anello di focus comune). I componenti di base si trovano in `components/ds` (`PageHeader`, `StatTile`, `SegmentedControl` per i gruppi di pulsanti a scelta singola con `aria-pressed` e una dimensione `large`, `FilterChips` per i filtri a scelta singola, `ToggleChips` per i chip a scelta multipla, `StatusChip` per i badge di stato con un pallino e un'etichetta, incluso un badge `overlay` chiaro sui poster, `PosterCard`, `ServiceDot` per i marcatori di colore, `StatusDot` per un pallino colorato seguito dalla sua etichetta, `progressColor()` per i riempimenti di avanzamento): le schermate li usano al posto di varianti locali. Le icone sono **Material Symbols** (stile Rounded, Apache-2.0): solo i tracciati in uso sono conservati in `apps/web/src/components/symbols.ts`, disegnati da un set di icone Vuetify (`app/plugins/material-symbols.ts`) che copre anche le icone proprie di Vuetify. Per aggiungere un'icona, copia il tracciato di `rounded/<name>.svg` (o `<name>-fill.svg`) da `@material-symbols/svg-400` in quel file.
- **Traduzioni**: un catalogo JSON per lingua (EN, FR, ES, DE, IT, PT-PT) in formato ICU in `packages/shared/src/i18n`, caricato per lingua. Una regola ESLint vieta il testo scritto direttamente nei componenti.
- **Cache persistente**: un'allowlist di query TanStack Query (dashboard, Scopri, calendario, librerie e pagine di Radarr/Sonarr) viene salvata in IndexedDB (`app/query-persist.ts`, `@tanstack/query-persist-client-core`) e ripristinata prima del montaggio, poi riconvalidata; una sottile barra in alto mostra l'aggiornamento. La chiave della cache combina `HUBARR_VERSION` e l'id dell'utente, con un'età massima di 24 ore; viene cancellata dalla memoria e dallo storage non appena la sessione termina o cambia utente. Log, impostazioni, profilo e flussi in tempo reale non vengono mai resi persistenti; le immagini non vengono salvate (solo i loro URL: quelli pubblici di TMDB, o il proxy di immagini di Hubarr), e nessun indirizzo dei servizi dell'utente viene conservato.
- **PWA**: manifest, icone e un service worker (`public/sw.js`) che mette in cache solo la shell dell'applicazione, mai i dati. Mostra anche le notifiche web push (cifrate secondo la RFC 8291 e firmate con VAPID dal server, solo con `node:crypto`). In sviluppo (`make dev`), il worker viene registrato con la versione `dev`: non mette nulla in cache e gestisce solo le notifiche.

## Sicurezza

- **Password** con hash argon2id; le **sessioni** usano un token casuale a 256 bit di cui viene salvato solo l'hash; cookie `HttpOnly`, `SameSite=Lax`, `Secure` in HTTPS, il cui percorso è limitato al prefisso di percorso. I diritti vengono riletti a ogni richiesta, e i flussi di aggiornamento in tempo reale si chiudono all'uscita o quando i diritti dell'account cambiano.
- **CSRF**: token sincronizzatore su ogni modifica, accesso compreso, più i controlli di `Sec-Fetch-Site` e `Origin`.
- **Limitazione degli accessi**: 5 tentativi in 15 minuti per account e IP, 25 per IP, e 50 per account qualunque sia l'IP (un client considerato attendibile come proxy può cambiare a piacere il suo `X-Forwarded-For`). Un indirizzo IP da cui l'account ha effettuato l'accesso negli ultimi 30 giorni è esente da quest'ultimo limite, così che tentativi da altrove non possano bloccare l'account. La verifica della password attuale dal profilo ha lo stesso limite di 5 tentativi.
- **Accesso con un media server** (Plex, Emby, Jellyfin): solo gli account collegati a un utente del server possono accedere; il token rilasciato dal server non viene mai salvato (le sessioni Emby e Jellyfin vengono chiuse subito), la password va solo al media server, e ogni rifiuto di nome utente e password riceve la stessa risposta `INVALID_CREDENTIALS` dopo la stessa chiamata al server, con la stessa limitazione dell'accesso con password.
- **Header**: CSP rigorosa (`script-src 'self'`, nessuno script inline nell'applicazione), `frame-ancestors` configurabile (`HUBARR_FRAME_ANCESTORS`), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy`.
- **Segreti dei servizi** salvati lato server e mai rinviati al browser; un'importazione che cambia l'origine (schema, host, porta) di un servizio cancella i suoi segreti salvati, e un segreto mascherato di un indexer, un'applicazione o un client viene conservato solo se la sua destinazione resta invariata.
- **Collegamento degli account**: il single sign-on, l'accesso con un media server e i collegamenti Tracearr non prendono mai il controllo di un account protetto (amministratore, o account con password); tali collegamenti si fanno dal profilo di un account connesso, o da un amministratore; un account Tracearr viene collegato solo da un amministratore.
- **Dimensioni**: i body JSON delle richieste sono limitati a 1 MiB (esclusi i caricamenti di file), e le risposte dei servizi vengono lette fino a un limite fisso.
- **Richieste in uscita ed errori**: le iscrizioni web push raggiungono solo indirizzi Internet pubblici; i messaggi di errore inviati al browser non contengono URL o indirizzi interni (i dettagli vanno nel log del server).
- **File di dati**: i file in `/data` non sono leggibili dagli altri utenti dell'host (il database e i suoi backup sono privati per l'account che esegue Hubarr).
- **Proxy di immagini** limitato ai percorsi attesi di ogni servizio.
- **Reverse proxy**: `X-Forwarded-*` e `X-Forwarded-Prefix` sono considerati attendibili solo dagli indirizzi in `HUBARR_TRUST_PROXY`.

## Immagine Docker e gestione operativa

Il `docker/Dockerfile` multi-stage produce l'immagine finale:

1. **build**: installa le dipendenze bloccate, compila il front end (Vite), il server (tsup) e la documentazione (VitePress);
2. **prune**: `pnpm deploy --prod` mantiene solo le dipendenze di runtime; i binari nativi (SQLite, argon2) vengono caricati durante la build, che fallisce se mancano;
3. **runtime**: `node:26-alpine`, `tini`, volume `/data`, porta 7070, `HEALTHCHECK` su `/api/health`. L'entrypoint assegna `/data` a `PUID:PGID` (1000 per impostazione predefinita) poi avvia Hubarr con quell'identità tramite `su-exec`: il server non gira mai come root, e il codice dell'applicazione appartiene a root, in sola lettura per il server.

L'immagine è pubblicata su GitHub Container Registry (`ghcr.io/kilianmahe/hubarr`) come manifest multi-architettura, **amd64** e **arm64**; `make build` la costruisce dai sorgenti per l'architettura della macchina. Il JavaScript viene compilato una sola volta sulla piattaforma della macchina di build; better-sqlite3 e argon2 forniscono binari musl precompilati per entrambe le architetture, e l'immagine conserva solo quelli del target, così arm64 non compila mai nulla in emulazione. Tutta la configurazione passa per le variabili d'ambiente (vedi [Installazione](./installazione.md#variabili-d-ambiente)). I log vanno sullo standard output (livello `HUBARR_LOG_LEVEL`), con i segreti mascherati; le ultime 1.000 voci sono conservate anche in memoria per la pagina **Log** (`GET /api/admin/logs`, livello `HUBARR_LOG_BUFFER_LEVEL`).

**Backup**: l'intero stato di Hubarr vive nella cartella montata su `/data` (database, backup automatico, avatar). L'esportazione JSON delle impostazioni porta anche la configurazione dei servizi verso un'altra installazione.

## Qualità

- **Vitest** per il server (servizi, client HTTP contro agenti fittizi, cache, route tramite `fastify.inject`) e per il front end (componenti, composable).
- **Playwright** contro la vera immagine di produzione e un server di **servizi fittizi** (`e2e/mocks`), su desktop e mobile, con controlli di accessibilità.
- **ESLint** (regole basate sui tipi, header di licenza SPDX, nessun testo scritto direttamente), **Prettier**, `vue-tsc` e controllo delle licenze delle dipendenze.
- Questi controlli girano in Docker tramite `make check` e `make e2e`, e un hook git esegue lint e controllo dei tipi prima di ogni commit.
