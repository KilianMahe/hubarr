# Hubarr entwickeln

Leitfaden für Mitwirkende: Umgebung, Konventionen, Tests und Releases. Der Aufbau des Codes ist in [Technische Architektur](./architektur.md) beschrieben.

## Umgebung: alles in Docker

Benötigt werden nur **Docker Engine**, **Docker Compose v2**, `git` und `make`. Node, pnpm, Playwright und die Browser laufen in Containern; führe `node` oder `pnpm` nicht auf dem Host aus.

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd Hubarr
make hooks   # make check-staged on each commit (also enabled by any make command)
make dev     # API :7070, front end :5173, fake services :7171, docs :5174
```

Öffne `http://localhost:5173`. Das Front-End (Vite) und die API (`tsx watch`) laden per Hot Reload neu; die Entwicklungsdatenbank liegt in `data-dev/`. Die **Fake-Dienste** (`e2e/mocks`) ahmen Radarr, Sonarr, Prowlarr, Bazarr, Seerr, die Download-Clients, Tautulli, Tracearr, Emby, Plex und TMDB nach: Gib zum Beispiel `http://mocks:7171/radarr` mit dem Schlüssel `e2e-radarr-key` ein. `make stack` fügt einen echten Stack (Radarr, Sonarr, Prowlarr, qBittorrent, SABnzbd) hinzu, um gegen die echten Anwendungen zu testen.

## Befehle

| Befehl                                       | Wirkung                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `make dev`, `make stack`, `make down`        | Entwicklungsumgebung (mit oder ohne echten Stack)                                                |
| `make install`                               | Abhängigkeiten installieren (nach einer Änderung an `package.json`)                              |
| `make sh`                                    | Shell im Container `server`                                                                      |
| `make lint`, `make typecheck`, `make test`   | ESLint + Prettier, Typen, Vitest-Tests                                                           |
| `make check-fast`                            | Lint + Typen des gesamten Repositorys                                                            |
| `make check-staged`                          | Pre-Commit-Hook: Lint und Formatierung der gestagten Dateien (gecacht), inkrementelle Typprüfung |
| `make check`                                 | Lint + Typen + Tests + Lizenzen                                                                  |
| `make scan`                                  | Trivy-Schwachstellenscan der Abhängigkeiten und des Images `hubarr:local`, auf Anforderung       |
| `make e2e`                                   | Image bauen, dann Playwright auf Desktop und Handy ausführen (`GREP=pattern` zum Filtern)        |
| `make screenshots`                           | Screenshots der Dokumentation und der README neu erzeugen                                        |
| `make build`, `make prod`                    | Image `hubarr:local` und produktionsnaher Lauf                                                   |
| `make db-generate NAME=…`, `make db-migrate` | Drizzle-Migration aus `schema.ts` erzeugen, anwenden                                             |
| `make openapi SERVICE=radarr`                | Typen eines Dienstes aus seiner OpenAPI-Spezifikation neu erzeugen                               |
| `make docs`                                  | Dokumentation bauen                                                                              |
| `make publish VERSION=x.y.z`                 | `naroner/hubarr:x.y.z` und `latest` (amd64 + arm64) bauen und zu Docker Hub pushen               |
| `make smoke-arm64`                           | Das arm64-Image unter QEMU-Emulation starten und seinen Zustand prüfen                           |
| `make release VERSION=x.y.z`                 | Ein Release vorbereiten (siehe unten)                                                            |
| `make help`                                  | Alle Targets                                                                                     |

## Konventionen

- **Striktes TypeScript**, kein `any` oder `@ts-ignore` ohne Begründung.
- **Verträge in `packages/shared`**: Jeder Endpunkt deklariert seine zod-Schemas in `packages/shared/src/schemas`; das Front-End leitet seine Typen aus denselben Schemas ab.
- **Kein fest einkodierter Text** im Front-End: i18n-Schlüssel, in jeder unterstützten Sprache übersetzt (`packages/shared/src/i18n`, siehe [Eine Sprache hinzufügen](#eine-sprache-hinzufugen)). Die ESLint-Regel `no-raw-text` erzwingt das. `apps/web/test/i18n-keys.test.ts` prüft in beide Richtungen: Jeder vom Code verwendete Schlüssel existiert, und jeder Schlüssel der Kataloge wird irgendwo verwendet (Front-End, Server oder Shared-Paket); ein nicht mehr verwendeter Schlüssel wird aus jedem Katalog entfernt.
- **API-Fehler** im Format `{ code, message?, service?, details? }`; Nachrichten werden clientseitig übersetzt.
- **Sicherheit**: Jede Route deklariert ihre Zugriffsrichtlinie (der Server verweigert sonst den Start): `guardAdminModule()` bei den Verwaltungsmodulen von Hubarr, `guardServiceModule()` bei Dienstmodulen (jede Route deklariert `config.service` und `config.permission`, wenn die HTTP-Methode Lesen nicht von Schreiben unterscheidet), `config.access: 'user'` nur für eine persönliche Route oder ein Aggregat, das nach `request.access` filtert (angeheftete Liste in `route-policies.test.ts`), CSRF-Token bei jeder Mutation, keine Dienst-URL dem Browser gegenüber offengelegt (Bilder über Proxy).
- **Lizenz**: Header `// SPDX-License-Identifier: AGPL-3.0-or-later` in jeder Quelldatei (ESLint-Regel, mit `make lint-fix` behebbar). Akzeptierte Lizenzen für Abhängigkeiten: MIT, Apache-2.0, ISC, BSD (geprüft von `tools/check-licenses.js`).
- **Zusammenführen**: ein Modul für die Radarr-/Sonarr-Verwaltung, eine Ansicht für die Torrent-Clients.
- **Seitenränder**: Der Container jeder Seite trägt die Klasse `.hb-page` (`components/ds/design-system.css`), die überall dieselben Ränder anwendet: `--hb-page-margin` an den Seiten und oben (8 px auf dem Handy, 12 px auf dem Computer) und `--hb-page-margin-bottom` unten (0 auf dem Handy, 16 px auf dem Computer), definiert in `app/theme/theme.css`. Eine Seite setzt nie ihr eigenes Padding.
- Übergeordnete Dokumentation und Kommentare auf **Französisch**, Code und Bezeichner auf **Englisch**.
- **Commits** folgen Conventional Commits, auf Französisch, mit Scope: `feat(radarr): …`, `fix(auth): …`.

## Eine Integration hinzufügen

1. **Client** in `apps/server/src/integrations/<service>`, auf Basis von `integrations/http` (Timeouts, Circuit Breaker, Authentifizierung, `UpstreamError`). Aus OpenAPI erzeugte Typen, wenn der Dienst eine Spezifikation veröffentlicht, sonst zod-Schemas.
2. **Konfiguration**: Den Dienst in `packages/shared/src/constants/services.ts` deklarieren (Felder, Verbindungstest).
3. **Schemas** der Endpunkte in `packages/shared/src/schemas/<service>.ts`.
4. **Fastify-Modul** in `apps/server/src/modules/<service>`: Routen, Dienst-Guard und Zugriff (`guardServiceModule()`, `config.permission`), Cache-Invalidierung nach Mutationen. Auf dem Bildschirm Schreibaktionen mit `v-write` (oder `useServiceAccess`) ausblenden.
5. **Ansicht** in `apps/web/src/features/<service>`, Routen und Menüeinträge (siehe [Wo man eine Seite oder einen Link hinzufügt](#wo-man-eine-seite-oder-einen-link-hinzufugt)), i18n-Schlüssel in jeder Sprache.
6. **Fake-Dienst** in `e2e/mocks/src/<service>` und ein Playwright-Test.
7. **Seite** in `docs/` (und `docs/fr/`).

## Wo man eine Seite oder einen Link hinzufügt

Die Navigation hat mehrere Einstiegspunkte, auf Desktop und Handy; eine neue Seite oder ein neuer Link berührt meist mehrere davon:

| Einstiegspunkt                   | Datei                                                            | Rolle                                                                                                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route                            | `apps/web/src/app/router/index.ts`                               | URL (vom Original übernommen), Titel (`meta.titleKey`), Zugriff (`meta.requiresAdmin`, `meta.service`), mobile Tabs (`meta.bottomNav`), mobiles Zurück-Ziel (`meta.backTo`); eine Weiterleitung hält eine frühere Adresse am Laufen.     |
| Einträge des Seitenmenüs         | `apps/web/src/app/drawer.ts`                                     | Einträge für Dienste und Seiten, nach Verwendung gruppiert (Startseite, Bibliothek, Pipeline …), gefiltert nach Konfiguration, Sichtbarkeit und Zugriff; gezeichnet von `components/SidebarNavList.vue`, geteilt mit der Seite **Mehr**. |
| Rahmen des Seitenmenüs           | `apps/web/src/components/NavDrawer.vue`                          | Logo, Suche, Konto, Einstellungen und Abmelden, untere Zeile (Über, Hell/Dunkel, Einklappen).                                                                                                                                            |
| Seite **Mehr** (Handy)           | `apps/web/src/features/more/MoreView.vue`                        | Mobiles Gegenstück des Seitenmenüs: Konto, Suche, dieselben Bereiche, dann **App** (Einstellungen, Über, Hell/Dunkel).                                                                                                                   |
| Schwebendes Dock (Handy)         | `apps/web/src/app/mobile-nav.ts`                                 | Bis zu vier von jedem Konto angeheftete Einträge (Präferenz `dock`, aus den Menüeinträgen gewählt), dann Mehr, und welcher davon für eine Route aktiv ist.                                                                               |
| Dienst-Tabs (Handy)              | `apps/web/src/app/route-tabs.ts`                                 | Tabs unter dem Seitentitel, aus `meta.bottomNav` (Typen in `app/navigation.ts`).                                                                                                                                                         |
| Bereiche der Einstellungen       | `apps/web/src/features/settings/sections.ts`, `SettingsView.vue` | Gruppen, Bereiche und ihre Pfade (`/admin/settings/<group>/<section>`).                                                                                                                                                                  |
| Verwaltungsseiten eines Dienstes | `apps/web/src/app/service-admin.ts`                              | Konfigurations- und Systemseiten von Radarr, Sonarr, Prowlarr und Seerr, geöffnet über **Einstellungen → Dienste**.                                                                                                                      |

Prüfe Desktop (ausgeklapptes und eingeklapptes Menü) und Handy (Dock, **Mehr**, Zurück-Schaltfläche), bei 390 px, 1440 px und 1920 × 1080, in den Themes Hell und Dunkel, und decke den Pfad mit einem Vitest-Test (`apps/web/test/shell.test.ts` für die Shell) und einem gezielten E2E-Test ab.

## Eine Sprache hinzufügen

Die Oberfläche und die Dokumentation werden als Ganzes übersetzt: Es gibt keinen Fallback auf Englisch, ein fehlender Schlüssel lässt die Tests fehlschlagen.

1. **Liste**: Füge den BCP-47-Code zu `SUPPORTED_LOCALES` (`packages/shared/src/constants/i18n.ts`) hinzu, mit seinem Eintrag in `LOCALE_INFO`: nativer Name (Sprachauswahl), Größeneinheiten (`octet` oder `byte`) und Dokumentationsordner (`<code>/`, bei einem regionalen Code nur die Sprache: `pt/` für `pt-PT`). Der Code wird unverändert für `Intl` verwendet (Datumsangaben, Zahlen, Plurale): Schreibe `pt-PT`, nicht `pt`. Alles Weitere leitet sich aus dieser Liste ab: Anfrageschemas, die Präferenz `display_language`, die Sprachauswahl des Einrichtungsassistenten und von **Einstellungen → Sprachen**, die Erkennung der Browsersprache (`Accept-Language`, dann `navigator.languages`), der Link **Hilfe**.
2. **Katalog**: `packages/shared/src/i18n/<code>.json`, eine vollständige Übersetzung von `en.json`, und sein Loader in `catalogs.ts` (der Typ `Record<Locale, …>` lehnt eine Sprache ohne Loader ab). `packages/shared/test/i18n.test.ts` prüft strikte Parität mit Englisch: dieselben Schlüssel, keine fehlenden oder überzähligen, keine leere Nachricht, dieselben ICU-Argumente, für die Sprache gültige Pluralkategorien (`Intl.PluralRules`) und überall ein Fall `other`.
3. **Dokumentation**: `docs/.vitepress/locales/<code>.js` (Bezeichnung, Beschreibung, Menü, Seitenleiste und Theme-Bezeichnungen, Links relativ zum Sprachordner), zu `LOCALES` in `docs/.vitepress/config.js` hinzugefügt, und jede Seite unter `docs/<code>/` übersetzt, mit Seitennamen in der jeweiligen Sprache, wie in `docs/fr/`.
4. **Tests**: Tests von `packages/shared`, dann der gezielte Sprach-E2E (`make e2e GREP="nom natif"`); prüfe die Ansichten in der neuen Sprache (`?_locale=<code>` zeigt eine Seite als Vorschau, ohne etwas zu speichern).

## Tests

- **Vitest**: `apps/server/test` (Routen über `fastify.inject`, Clients gegen `MockAgent`, Cache, In-Memory-Datenbank) und `apps/web/test` (Komponenten mit `@vue/test-utils`). Um eine Teilmenge auszuführen: `docker compose -f compose.dev.yml run --rm server sh -c 'cd apps/server && pnpm exec vitest run test/modules/web'`.
- **Playwright**: das echte Produktions-Image (`e2e-app`, frische In-Memory-Datenbank), dasselbe Image unter einem Pfadpräfix (`e2e-app-prefix`) und die Fake-Dienste (`e2e-mocks`). Zwei Projekte, Desktop (1440 px) und Handy (Pixel 7), plus Barrierefreiheitsprüfungen. `specs/screens.spec.ts` schreibt Referenz-Screenshots der Hauptansichten (`e2e/playwright/screenshots/`, Desktop auch in 1920 × 1080) und `make screenshots VERSION=x.y.z` die der README und der Dokumentation (`specs/showcase.spec.ts`, 1920 × 1080 und 390 × 844).
- Der Git-Hook (`make hooks`) führt vor jedem Commit `make check-staged` aus: ESLint (Warnungen eingeschlossen) und Prettier, beide nach Dateiinhalt gecacht, nur auf den gestagten Dateien, und eine inkrementelle Typprüfung jedes Pakets. Umgehe ihn nicht. `core.hooksPath` wird von `git clone` nicht kopiert: Jeder `make`-Befehl aktiviert den Hook in einem Klon, in dem er fehlt, ebenso der Start einer Claude-Code-Sitzung (`.claude/settings.json`). Die Werkzeuge lesen die Arbeitskopie: Eine nach `git add` erneut geänderte Datei wird gemeldet, da ihre gestagte Version nicht die geprüfte ist. Die vollständige Typprüfung des Front-Ends (`vue-tsc`) benötigt etwa 3 GB: Ihre Skripte erhöhen den Node-Heap auf 4 GB (`NODE_OPTIONS`), da das Standardlimit (ein Viertel des Speichers) auf einer Maschine mit weniger als 16 GB zu niedrig ist; ESLint erhält dasselbe Limit, in `pnpm lint` und im Hook. Core Dumps sind in den Entwicklungs-Containern deaktiviert (`ulimits` in `compose.dev.yml`): Ein Node-Prozess, dem der Speicher ausgeht, würde sonst eine Datei `core.<pid>` von mehreren GB in das eingehängte Repository schreiben. `make check-fast` führt Lint über das gesamte Repository aus, für eine Änderung, die eine nicht berührte Datei beschädigen könnte. Die vollständige Suite (`pnpm check`) läuft in der CI bei jedem Pull Request.
- **Schwachstellen**: `make scan` führt Trivy auf `pnpm-lock.yaml` und auf dem Produktions-Image aus. Es schlägt bei einer HIGH- oder CRITICAL-Schwachstelle mit bekanntem Fix in einer Produktionsabhängigkeit oder im Image fehl (`trivy.yaml`); akzeptierte Ausnahmen kommen in `.trivyignore.yaml`, jeweils mit Begründung und Ablaufdatum.

## Release erstellen

```sh
make release VERSION=1.2.0
```

Das Target prüft, dass du auf `main` mit sauberem Arbeitsverzeichnis bist, führt `make e2e` aus (die CI führt die End-to-End-Tests nicht aus, dies ist also ihr vollständiger Lauf vor einem Release), verschiebt den Abschnitt „Unreleased“ von `CHANGELOG.md` unter die neue Version, erzeugt die Vergleichslinks am Ende von `CHANGELOG.md` neu (`tools/changelog-links.sh`: `[Unreleased]` gegen die neue Version, jede Version gegen die vorherige) und erstellt dann den Commit (der auch die Playwright-Referenz-Screenshots enthält, die `make e2e` gerade in `e2e/playwright/screenshots` neu erzeugt hat) und den Tag `v1.2.0`. Es führt weder `make check` aus, das die CI bereits auf dem in `main` gemergten Pull Request ausgeführt hat, noch baut es das Release-Image, das die CI selbst baut (`make prod` baut `hubarr:local`, um das Release lokal auszuprobieren).

Das Pushen des Tags (`git push origin main --follow-tags`) startet die Release-Pipeline der CI des Projekts, die alles veröffentlicht: das Docker-Hub-Image (`1.2.0`, und `latest`, außer die Version ist eine Vorabversion wie `1.2.0-rc.1`, für amd64 und arm64, nach einem Smoke-Test des arm64-Images unter Emulation), das öffentliche GitHub-Repository, das GitHub-Release und die Docker-Hub-Beschreibung. Zuerst wird geprüft, dass der Tag auf `main` liegt, dass `package.json` und `CHANGELOG.md` die Version tragen, dass der Release-Commit nur ändert, was `make release` ändert, und dass der Job `check` auf dem `main`-Commit, von dem er ausgeht, bestanden hat. Jeder Schritt kann gefahrlos erneut ausgeführt werden: Eine bereits auf GitHub vorhandene Version bleibt unverändert, und die Release-Seite wird aktualisiert. Ein Tag, der `dryrun` enthält (zum Beispiel `v0.0.0-dryrun.1`), auch auf einem `main`-Commit, führt dieselbe Pipeline aus, ohne etwas zu veröffentlichen: Er baut das Image für beide Architekturen, führt einen Smoke-Test des arm64-Images durch, prüft den Docker-Hub-Login und den Schreibzugriff auf GitHub und gibt die Release-Notes aus.

Dieselben Schritte lassen sich von Hand ausführen:

- `make publish VERSION=1.2.0`: Docker Hub, amd64 und arm64 in einem Multi-Architektur-Image (`DRY_RUN=1` baut ohne zu pushen). Auf einer amd64-Maschine benötigt arm64 QEMU-Emulation, die pro Maschine einmal registriert wird: `docker run --privileged --rm tonistiigi/binfmt --install arm64`;
- `make publish-github VERSION=1.2.0`: öffentliches GitHub-Repository, ein Commit pro Release (über SSH mit dem Remote `github` oder über HTTPS mit `GITHUB_PUSH_TOKEN`; `DRY_RUN=1` prüft den Zugriff ohne zu pushen);
- `GITHUB_TOKEN=… make github-release VERSION=1.2.0`: GitHub-Release-Seite aus dem Changelog (`DRY_RUN=1` zeigt eine Vorschau);
- `DOCKERHUB_TOKEN=… make dockerhub-description` (Token-Scope „Read, Write, Delete“): Docker-Hub-Beschreibung aus `docker/DOCKERHUB.md`.
