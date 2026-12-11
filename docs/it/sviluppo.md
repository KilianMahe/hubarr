# Sviluppare Hubarr

Guida per chi contribuisce: ambiente, convenzioni, test e rilasci. L'organizzazione del codice è descritta in [Architettura tecnica](./architettura.md).

## Ambiente: tutto in Docker

Servono solo **Docker Engine**, **Docker Compose v2**, `git` e `make`. Node, pnpm, Playwright e i browser vivono nei container; non eseguire `node` o `pnpm` sull'host.

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd Hubarr
make hooks   # make check-staged on each commit (also enabled by any make command)
make dev     # API :7070, front end :5173, fake services :7171, docs :5174
```

Apri `http://localhost:5173`. Il front-end (Vite) e l'API (`tsx watch`) si ricaricano a caldo; il database di sviluppo si trova in `data-dev/`. I **servizi fittizi** (`e2e/mocks`) imitano Radarr, Sonarr, Prowlarr, Bazarr, Seerr, i client di download, Tautulli, Tracearr, Emby, Plex e TMDB: per esempio, inserisci `http://mocks:7171/radarr` con la chiave `e2e-radarr-key`. `make stack` aggiunge uno stack reale (Radarr, Sonarr, Prowlarr, qBittorrent, SABnzbd) per provare con le applicazioni vere.

## Comandi

| Comando                                      | Effetto                                                                                               |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `make dev`, `make stack`, `make down`        | Ambiente di sviluppo (con o senza uno stack reale)                                                    |
| `make install`                               | Installa le dipendenze (dopo una modifica di `package.json`)                                          |
| `make sh`                                    | Shell nel container `server`                                                                          |
| `make lint`, `make typecheck`, `make test`   | ESLint + Prettier, tipi, test Vitest                                                                  |
| `make check-fast`                            | Lint + tipi dell'intero repository                                                                    |
| `make check-staged`                          | Hook di pre-commit: lint e formattazione dei file in stage (con cache), tipi incrementali             |
| `make check`                                 | Lint + tipi + test + licenze                                                                          |
| `make scan`                                  | Scansione delle vulnerabilità con Trivy delle dipendenze e dell'immagine `hubarr:local`, su richiesta |
| `make e2e`                                   | Costruisce l'immagine e poi esegue Playwright su desktop e mobile (`GREP=pattern` per filtrare)       |
| `make screenshots`                           | Rigenera gli screenshot della documentazione e del README                                             |
| `make build`, `make prod`                    | Immagine `hubarr:local` ed esecuzione simile alla produzione                                          |
| `make db-generate NAME=…`, `make db-migrate` | Migrazione Drizzle da `schema.ts`, applicazione                                                       |
| `make openapi SERVICE=radarr`                | Rigenera i tipi di un servizio dalla sua specifica OpenAPI                                            |
| `make docs`                                  | Costruisce la documentazione                                                                          |
| `make publish VERSION=x.y.z`                 | Costruisce e pubblica `naroner/hubarr:x.y.z` e `latest` (amd64 + arm64) su Docker Hub                 |
| `make smoke-arm64`                           | Avvia l'immagine arm64 in emulazione QEMU e ne verifica lo stato                                      |
| `make release VERSION=x.y.z`                 | Prepara un rilascio (vedi sotto)                                                                      |
| `make help`                                  | Tutti i target                                                                                        |

## Convenzioni

- **TypeScript strict**, niente `any` o `@ts-ignore` senza una giustificazione.
- **Contratti in `packages/shared`**: ogni endpoint dichiara i suoi schemi zod in `packages/shared/src/schemas`; il front-end ne inferisce i tipi dagli stessi schemi.
- **Nessun testo scritto nel codice** nel front-end: chiavi i18n, tradotte in ogni lingua supportata (`packages/shared/src/i18n`, vedi [Aggiungere una lingua](#aggiungere-una-lingua)). La regola ESLint `no-raw-text` lo impone. `apps/web/test/i18n-keys.test.ts` verifica in entrambe le direzioni: ogni chiave usata dal codice esiste, e ogni chiave dei cataloghi è usata da qualche parte (front-end, server o pacchetto condiviso); una chiave non più usata viene rimossa da ogni catalogo.
- **Errori API** nella forma `{ code, message?, service?, details? }`; messaggi tradotti lato client.
- **Sicurezza**: ogni route dichiara la sua politica di accesso (altrimenti il server si rifiuta di avviarsi): `guardAdminModule()` sui moduli di amministrazione di Hubarr, `guardServiceModule()` sui moduli dei servizi (ogni route dichiara `config.service`, e `config.permission` quando il metodo HTTP non distingue lettura da scrittura), `config.access: 'user'` solo per una route personale o un aggregato che filtra per `request.access` (elenco fissato in `route-policies.test.ts`), token CSRF su ogni mutazione, nessun URL dei servizi esposto al browser (immagini tramite proxy).
- **Licenza**: intestazione `// SPDX-License-Identifier: AGPL-3.0-or-later` in ogni file sorgente (regola ESLint, correggibile con `make lint-fix`). Licenze delle dipendenze accettate: MIT, Apache-2.0, ISC, BSD (verificate da `tools/check-licenses.js`).
- **Fattorizzare**: un solo modulo per l'amministrazione di Radarr/Sonarr, una sola vista per i client torrent.
- **Margini delle pagine**: il contenitore di ogni pagina porta la classe `.hb-page` (`components/ds/design-system.css`), che applica gli stessi margini ovunque: `--hb-page-margin` ai lati e in alto (8 px su mobile, 12 px su computer) e `--hb-page-margin-bottom` in basso (0 su mobile, 16 px su computer), definiti in `app/theme/theme.css`. Una pagina non imposta mai un proprio padding.
- Documentazione di alto livello e commenti in **francese**, codice e identificatori in **inglese**.
- I **commit** seguono Conventional Commits, in francese, con uno scope: `feat(radarr): …`, `fix(auth): …`.

## Aggiungere un'integrazione

1. **Client** in `apps/server/src/integrations/<service>`, su `integrations/http` (timeout, circuit breaker, autenticazione, `UpstreamError`). Tipi generati da OpenAPI quando il servizio pubblica una specifica, altrimenti schemi zod.
2. **Configurazione**: dichiara il servizio in `packages/shared/src/constants/services.ts` (campi, prova della connessione).
3. **Schemi** degli endpoint in `packages/shared/src/schemas/<service>.ts`.
4. **Modulo Fastify** in `apps/server/src/modules/<service>`: route, guardia del servizio e accesso (`guardServiceModule()`, `config.permission`), invalidazione della cache dopo le mutazioni. Sullo schermo, nascondi le azioni di scrittura con `v-write` (o `useServiceAccess`).
5. **Schermata** in `apps/web/src/features/<service>`, route e voci di menu (vedi [Dove aggiungere una pagina o un link](#dove-aggiungere-una-pagina-o-un-link)), chiavi i18n in ogni lingua.
6. **Servizio fittizio** in `e2e/mocks/src/<service>` e un test Playwright.
7. **Pagina** in `docs/` (e `docs/fr/`).

## Dove aggiungere una pagina o un link

La navigazione ha diversi punti di ingresso, desktop e mobile; una nuova pagina o un nuovo link di solito ne tocca diversi:

| Punto di ingresso                        | File                                                             | Ruolo                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route                                    | `apps/web/src/app/router/index.ts`                               | URL (mantenuto dall'originale), titolo (`meta.titleKey`), accesso (`meta.requiresAdmin`, `meta.service`), tab mobile (`meta.bottomNav`), destinazione del pulsante indietro su mobile (`meta.backTo`); un redirect mantiene funzionante un vecchio indirizzo. |
| Voci del menu laterale                   | `apps/web/src/app/drawer.ts`                                     | Voci dei servizi e delle pagine, raggruppate per uso (Home, Libreria, Pipeline…), filtrate per configurazione, visibilità e accesso; disegnate da `components/SidebarNavList.vue`, condiviso con la pagina **Altro**.                                         |
| Cornice del menu laterale                | `apps/web/src/components/NavDrawer.vue`                          | Logo, ricerca, account, impostazioni e uscita, riga in basso (Informazioni, chiaro/scuro, comprimi).                                                                                                                                                          |
| Pagina **Altro** (mobile)                | `apps/web/src/features/more/MoreView.vue`                        | Controparte mobile del menu laterale: account, ricerca, le stesse sezioni, poi **App** (Impostazioni, Informazioni, chiaro/scuro).                                                                                                                            |
| Dock flottante (mobile)                  | `apps/web/src/app/mobile-nav.ts`                                 | Fino a quattro voci fissate da ogni account (preferenza `dock`, scelte tra le voci del menu), poi Altro, e quale è attiva per una route.                                                                                                                      |
| Tab dei servizi (mobile)                 | `apps/web/src/app/route-tabs.ts`                                 | Tab sotto il titolo della pagina, da `meta.bottomNav` (tipi in `app/navigation.ts`).                                                                                                                                                                          |
| Sezioni delle impostazioni               | `apps/web/src/features/settings/sections.ts`, `SettingsView.vue` | Gruppi, sezioni e i loro percorsi (`/admin/settings/<group>/<section>`).                                                                                                                                                                                      |
| Pagine di amministrazione di un servizio | `apps/web/src/app/service-admin.ts`                              | Pagine di configurazione e di sistema di Radarr, Sonarr, Prowlarr e Seerr, aperte da **Impostazioni → Servizi**.                                                                                                                                              |

Verifica su desktop (menu espanso e compresso) e su mobile (dock, **Altro**, pulsante indietro), a 390 px, 1440 px e 1920 × 1080, nei temi chiaro e scuro, e copri il percorso con un test Vitest (`apps/web/test/shell.test.ts` per la shell) e un test E2E mirato.

## Aggiungere una lingua

L'interfaccia e la documentazione sono tradotte per intero: non c'è ripiego sull'inglese, una chiave mancante fa fallire i test.

1. **Elenco**: aggiungi il codice BCP 47 a `SUPPORTED_LOCALES` (`packages/shared/src/constants/i18n.ts`), con la sua voce in `LOCALE_INFO`: nome nativo (selettori di lingua), unità di misura delle dimensioni (`octet` o `byte`) e cartella della documentazione (`<code>/`, o la sola lingua per un codice regionale: `pt/` per `pt-PT`). Il codice viene usato così com'è per `Intl` (date, numeri, plurali): scrivi `pt-PT`, non `pt`. Tutto il resto deriva da questo elenco: schemi delle richieste, la preferenza `display_language`, i selettori di lingua della procedura guidata e di **Impostazioni → Lingue**, il rilevamento della lingua del browser (`Accept-Language`, poi `navigator.languages`), il link **Aiuto**.
2. **Catalogo**: `packages/shared/src/i18n/<code>.json`, una traduzione completa di `en.json`, e il suo loader in `catalogs.ts` (il tipo `Record<Locale, …>` rifiuta una lingua che ne sia priva). `packages/shared/test/i18n.test.ts` verifica la parità stretta con l'inglese: stesse chiavi, nessuna mancante o in più, nessun messaggio vuoto, stessi argomenti ICU, categorie di plurale valide per la lingua (`Intl.PluralRules`) e un caso `other` ovunque.
3. **Documentazione**: `docs/.vitepress/locales/<code>.js` (etichetta, descrizione, menu, barra laterale ed etichette del tema, link relativi alla cartella della lingua), aggiunto a `LOCALES` in `docs/.vitepress/config.js`, e ogni pagina tradotta sotto `docs/<code>/`, con i nomi delle pagine nella lingua, come in `docs/fr/`.
4. **Test**: test di `packages/shared`, poi l'E2E mirato della lingua (`make e2e GREP="nom natif"`); verifica le schermate nella nuova lingua (`?_locale=<code>` mostra un'anteprima di una pagina senza salvare nulla).

## Test

- **Vitest**: `apps/server/test` (route tramite `fastify.inject`, client contro `MockAgent`, cache, database in memoria) e `apps/web/test` (componenti con `@vue/test-utils`). Per eseguirne una parte: `docker compose -f compose.dev.yml run --rm server sh -c 'cd apps/server && pnpm exec vitest run test/modules/web'`.
- **Playwright**: la vera immagine di produzione (`e2e-app`, database nuovo in memoria), la stessa immagine sotto un prefisso di percorso (`e2e-app-prefix`) e i servizi fittizi (`e2e-mocks`). Due progetti, desktop (1440 px) e mobile (Pixel 7), più controlli di accessibilità. `specs/screens.spec.ts` scrive gli screenshot di riferimento delle schermate principali (`e2e/playwright/screenshots/`, desktop anche in 1920 × 1080) e `make screenshots VERSION=x.y.z` quelli del README e della documentazione (`specs/showcase.spec.ts`, 1920 × 1080 e 390 × 844).
- L'hook git (`make hooks`) esegue `make check-staged` prima di ogni commit: ESLint (avvisi compresi) e Prettier, entrambi con cache in base al contenuto dei file, solo sui file in stage, e un controllo incrementale dei tipi di ogni pacchetto. Non aggirarlo. `core.hooksPath` non viene copiato da `git clone`: qualsiasi comando `make` attiva l'hook in un clone in cui manca, e lo stesso fa l'avvio di una sessione Claude Code (`.claude/settings.json`). Gli strumenti leggono la copia di lavoro: un file modificato di nuovo dopo `git add` viene segnalato, perché la sua versione in stage non è quella verificata. Il controllo completo dei tipi del front-end (`vue-tsc`) richiede circa 3 GB: i suoi script portano l'heap di Node a 4 GB (`NODE_OPTIONS`), dato che il limite predefinito (un quarto della memoria) è troppo basso su una macchina con meno di 16 GB; ESLint riceve lo stesso limite, in `pnpm lint` e nell'hook. I core dump sono disattivati nei container di sviluppo (`ulimits` in `compose.dev.yml`): un processo Node che esaurisce la memoria scriverebbe altrimenti un file `core.<pid>` di diversi GB nel repository montato. `make check-fast` esegue il lint dell'intero repository, per una modifica che potrebbe rompere un file che non hai toccato. La suite completa (`pnpm check`) gira nella CI a ogni pull request.
- **Vulnerabilità**: `make scan` esegue Trivy su `pnpm-lock.yaml` e sull'immagine di produzione. Fallisce su una vulnerabilità HIGH o CRITICAL con una correzione nota in una dipendenza di produzione o nell'immagine (`trivy.yaml`); le eccezioni accettate vanno in `.trivyignore.yaml`, ognuna con una giustificazione e una data di scadenza.

## Rilascio

```sh
make release VERSION=1.2.0
```

Il target verifica che tu sia su `main` con un albero pulito, esegue `make e2e` (la CI non esegue i test end-to-end, quindi questa è la loro esecuzione completa prima di un rilascio), sposta la sezione "Unreleased" di `CHANGELOG.md` sotto la nuova versione, rigenera i link di confronto in fondo a `CHANGELOG.md` (`tools/changelog-links.sh`: `[Unreleased]` rispetto alla nuova versione, ogni versione rispetto alla precedente), poi crea il commit (che include anche gli screenshot di riferimento di Playwright appena rigenerati da `make e2e` in `e2e/playwright/screenshots`) e il tag `v1.2.0`. Non esegue `make check`, che la CI ha già eseguito sulla pull request fusa in `main`, né costruisce l'immagine del rilascio, che la CI costruisce da sé (`make prod` costruisce `hubarr:local` per provare il rilascio in locale).

Il push del tag (`git push origin main --follow-tags`) avvia la pipeline di rilascio della CI del progetto, che pubblica tutto: l'immagine Docker Hub (`1.2.0`, e `latest` a meno che la versione non sia una pre-release come `1.2.0-rc.1`, per amd64 e arm64, dopo uno smoke test dell'immagine arm64 in emulazione), il repository pubblico GitHub, la release GitHub e la descrizione su Docker Hub. Prima verifica che il tag sia su `main`, che `package.json` e `CHANGELOG.md` riportino la versione, che il commit di rilascio modifichi solo ciò che modifica `make release`, e che il job `check` sia passato sul commit di `main` da cui parte. Ogni passaggio può essere rieseguito senza rischi: una versione già presente su GitHub viene lasciata com'è e la pagina della release viene aggiornata. Un tag che contiene `dryrun` (per esempio `v0.0.0-dryrun.1`), anch'esso su un commit di `main`, esegue la stessa pipeline senza pubblicare nulla: costruisce l'immagine per entrambe le architetture, esegue lo smoke test di quella arm64, verifica il login a Docker Hub e l'accesso in scrittura a GitHub, e stampa le note di rilascio.

Gli stessi passaggi si possono eseguire a mano:

- `make publish VERSION=1.2.0`: Docker Hub, amd64 e arm64 in un'unica immagine multi-architettura (`DRY_RUN=1` costruisce senza pubblicare). Su una macchina amd64, arm64 richiede l'emulazione QEMU, registrata una volta per macchina: `docker run --privileged --rm tonistiigi/binfmt --install arm64`;
- `make publish-github VERSION=1.2.0`: repository pubblico GitHub, un commit per rilascio (via SSH con il remote `github`, oppure via HTTPS con `GITHUB_PUSH_TOKEN`; `DRY_RUN=1` verifica l'accesso senza fare il push);
- `GITHUB_TOKEN=… make github-release VERSION=1.2.0`: pagina della release GitHub dal changelog (`DRY_RUN=1` ne mostra un'anteprima);
- `DOCKERHUB_TOKEN=… make dockerhub-description` (scope del token "Read, Write, Delete"): descrizione su Docker Hub da `docker/DOCKERHUB.md`.
