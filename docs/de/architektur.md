# Technische Architektur

Diese Seite beschreibt, **wie Hubarr aufgebaut ist**: Komponenten, Abläufe, Daten, Sicherheit und Betrieb. Sie richtet sich an alle, die Hubarr selbst hosten und verstehen möchten, was läuft, und an alle, die mitwirken möchten (siehe auch [Hubarr entwickeln](./entwicklung.md)).

## Überblick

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

Ein **einziger Node-Prozess** liefert das Frontend, die Dokumentation und die API aus. Es gibt keine externe Datenbank, kein Redis und keinen separaten Worker: Cache, Aktualisierungswarteschlange und Echtzeit laufen im Prozess. Der Browser kontaktiert nie direkt einen Dienst; nur TMDB-Bilder werden von `image.tmdb.org` geladen, alle anderen Bilder (Plex, Emby, Tracearr) laufen über einen Hubarr-Proxy.

## Software-Stack

| Schicht       | Auswahl                                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server        | Node.js 26, **Fastify 5**, **zod 4** (Validierung und Serialisierung), **Drizzle ORM** + **better-sqlite3**, **argon2id** (Passwörter), undici (ausgehendes HTTP) |
| Frontend      | **Vue 3.5** + Vite, **Vuetify 4** (Material), Vue Router, Pinia, **TanStack Query**, vue-i18n mit ICU-Nachrichten (`intl-messageformat`)                          |
| Dokumentation | VitePress, mehrsprachig, im Image enthalten                                                                                                                       |
| Sprache       | Überall striktes TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)                                                                  |
| Paketierung   | Ein einziges Docker-Image (`node:26-alpine`, `tini`, Server unter `PUID:PGID`, nie als root)                                                                      |

## Repository-Aufbau

Ein **pnpm**-Monorepo:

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

**`packages/shared` ist die einzige Quelle der Verträge**: Jeder Endpunkt deklariert seine zod-Schemas (Parameter, Body, Antwort) in `packages/shared/src/schemas`. Der Server nutzt sie, um Eingaben zu validieren und Ausgaben zu serialisieren (ein Schlüssel außerhalb des Schemas verlässt den Server nie), das Frontend, um seine Aufrufe zu typisieren und Antworten zu validieren. Eine Änderung am Vertrag lässt daher die Kompilierung auf beiden Seiten fehlschlagen.

## Server

### Lebenszyklus einer Anfrage

1. **`rewriteUrl`** entfernt das optionale Pfadpräfix (`HUBARR_BASE_PATH`).
2. **Sitzungen**: Das Cookie `hubarr_session` wird einer Sitzung und einem Benutzer zugeordnet.
3. **CSRF**: Jede Mutation erfordert den Header `x-csrf-token` der Sitzung; Anfragen mit seitenübergreifendem `Sec-Fetch-Site` oder fremdem `Origin`-Header werden abgelehnt.
4. **Setup-Schutz**: Solange der Assistent nicht abgeschlossen ist, antwortet die API mit `409 SETUP_REQUIRED`.
5. **Zugriffskontrolle**: Jede Route deklariert ihre Richtlinie, sonst startet der Server nicht: `config.access` ist `public` (keine Sitzung), `user` (jedes angemeldete Konto: persönliche Routen und Seiten, die mehrere Dienste zusammenfassen und nach `request.access` filtern), `admin` (für ein ganzes Modul durch `guardAdminModule()` gesetzt) oder `service` (durch `guardServiceModule()` gesetzt; eine Route ohne Dienstangabe bleibt Administratoren vorbehalten), oder die Route deklariert `config.service`. Der Zugriff wird in `onRequest` geprüft, vor der Validierung und vor dem Konfigurationszustand des Dienstes: Ein Konto ohne das Recht erhält 403 und erfährt nichts über das erwartete Format, darüber, ob der Dienst konfiguriert ist, oder ob ein Slug existiert. `test/plugins/route-policies.test.ts` ruft jede Route auf: 401 ohne Sitzung, 403 für ein Konto ohne Rechte, und die Liste der `user`-Routen ist festgeschrieben.
6. **Dienst-Schutz**: Eine Route eines nicht konfigurierten oder deaktivierten Dienstes antwortet mit einem eindeutigen Fehler. Danach wird das Recht des Kontos auf den Dienst (und auf die Radarr/Sonarr-Instanz) geprüft: Lesen für `GET`, sonst Schreiben, es sei denn, die Route deklariert `config.permission` (`read` für eine als `POST` gesendete Suche, `admin` für die Einstellungen eines Dienstes). Seiten, die mehrere Dienste zusammenfassen (Dashboard, Kalender, Suche, Entdecken, Live-Topics, Bootstrap), lesen nur, was das Konto lesen darf (`request.access`).
7. **Route**: zod-Validierung, Aufruf des Dienstes, Antwort durch ihr Schema serialisiert.
8. **Aktivitätsprotokoll**: Nachdem die Antwort gesendet wurde, wird jede Mutation (`POST`, `PUT`, `PATCH`, `DELETE`) eines angemeldeten Kontos sowie jeder Anmeldeversuch in `audit_log` aufgezeichnet (`plugins/audit.ts`). Eine Route benennt ihre Aktion mit `config.audit` (`{ action, fields?, target? }`: `fields` ist die Positivliste der übernommenen Body-Felder, nie der rohe Body) oder `config.audit: false`; `auditModule()` gibt den Routen eines Moduls eine Standardaktion, und ein Handler kann das Ziel mit `auditTarget()` verfeinern. Ohne Deklaration ist der Eintrag `other` mit der deklarierten Route. Automatische Aktionen verwenden `app.audit.recordSystem()`.

Fehler haben immer die Form `{ code, message?, service?, details? }`; das Frontend übersetzt den `code`.

### Module und API-Konventionen

Jede Domäne ist ein Fastify-Plugin in `src/modules/<domain>`. Der API-Pfad ist `/api` gefolgt vom Pfad der zugehörigen Seite (zum Beispiel `/api/medias/films/films/7` für die Seite unter `/medias/films/films/7`). Die Seitenadressen bleiben so lesbar und stabil.

### Integrationen

Jeder Dienst hat seinen Client in `src/integrations/<service>`, aufgebaut auf einer gemeinsamen Schicht (`integrations/http`):

- **Timeouts** für Verbindung und Antwort pro Aufruf;
- ein **Circuit Breaker pro Dienst und pro Instanz**: Ein Verbindungsfehler markiert den Dienst für 10 s als nicht erreichbar, weitere Aufrufe schlagen sofort fehl, statt auf den Timeout zu warten;
- **Authentifizierungsstrategien**: API-Schlüssel (Header oder Query), Basic Auth, Bearer-Token und clientspezifische Sitzungen (Cookies von qBittorrent und Deluge, Token von Transmission);
- ein **SSRF-Schutz**: Andere Schemata als `http(s)` und Link-Local-Adressen werden abgelehnt, auch nach der DNS-Auflösung, bei jeder Verbindung erneut geprüft (DNS-Rebinding);
- **typisierte Fehler** (`UpstreamError`), die auf API-Codes abgebildet werden (`SERVICE_UNREACHABLE`, `UPSTREAM_ERROR`…).

Die Clients von Radarr, Sonarr, Lidarr und Prowlarr sind anhand ihrer OpenAPI-Spezifikationen typisiert (`make openapi`); andere Antworten werden mit zod validiert. Die Clients von Radarr, Sonarr und Lidarr teilen sich `ArrClient` (`integrations/arr`), dessen gemeinsame Ressourcen (Befehle, Tags, Qualitätsprofile, Stammordner, System, Warteschlange) einmal für die API v3 geschrieben und für Lidarr und Chaptarr (Bücher und Hörbücher, ausschließlich native API v1) auf `/api/v1/…` umgeschrieben werden. Die Verwaltung von Radarr, Sonarr, Lidarr und Chaptarr teilt sich ein einziges Modul, parametrisiert nach Instanztyp (Lidarr und Chaptarr: nur Qualität, Metadatenprofile und Stammordner; ihr HTTP-Client schreibt die gemeinsamen Pfade `/api/v3/…` auf `/api/v1/…` um; Chaptarr, ein einzelner Server, unter `/api/livres` ohne `:slug`, mit Profilen pro Format und eigenen Metadatenprofilen), und die drei Torrent-Clients teilen sich eine Ansicht dank Adaptern, die ihre Fähigkeiten deklarieren.

TrueNAS ist die Ausnahme zu HTTP: `integrations/truenas` spricht seine WebSocket-API mit zwei Transporten hinter einer Schnittstelle an – JSON-RPC 2.0 auf `/api/current` (25.04+) und das ältere Protokoll auf `/websocket` (24.10) –, in dieser Reihenfolge versucht. `modules/truenas` hält eine offene Verbindung (mit wachsender Verzögerung neu geöffnet), abonniert `reporting.realtime` und bedient die Health-Probe und den Verbindungstest selbst.

### Cache und Aktualisierung

- **Stale-while-revalidate-Cache**: Aufwendige Daten (Bibliotheken, Bazarr-Index, Suchvokabular, Episodendatei-Sprachen jeder Sonarr-Instanz für den Filter **Fehlende Sprache**) werden aus dem Cache geliefert; veraltete Daten werden sofort geliefert und im Hintergrund aktualisiert.
- **Prozessinterne Aktualisierungswarteschlange** (2 parallele Jobs, nach Schlüssel dedupliziert): Eine Aktualisierung läuft nie innerhalb der Anfrage, die sie auslöst.
- **Invalidierung**: Eine Mutation (Hinzufügen, Löschen, Torrent-Aktion…) invalidiert die zugehörigen Einträge, sodass die nächste Abfrage ihre Wirkung zeigt.
- **Wiedergabeverläufe in der Datenbank** (`modules/activity/history-store.ts`): Die Verläufe von Plex, Tautulli und Tracearr (365 Tage) werden nach `activity_history` kopiert, eine Zeile pro Wiedergabe mit ihrer ID in der Quelle als Schlüssel, mit dem Zustand jeder Kopie in `activity_history_sync`. Der erste Lesevorgang kopiert den gesamten Zeitraum; danach fragt ein Aufruf der Aktivitätsseite, der Zusammenfassungen oder der Benutzerliste die Quelle nur nach den Wiedergaben seit der zuletzt kopierten ab, abzüglich 24 Stunden (später beendete oder gruppierte Wiedergaben), höchstens einmal pro Minute. Die Titellängen von Plex werden einmal beim Kopieren einer Wiedergabe gelesen und mit ihr gespeichert. Im Hintergrund wird jede aktivierte Quelle einmal täglich vollständig gelesen, wodurch auch die in der Quelle gelöschten Wiedergaben entfernt werden. Wiedergaben, die älter als 365 Tage sind, werden gelöscht; eine andere Serveradresse oder ein neues Zeilenformat leert die Kopie, die dann erneut gelesen wird. Eine Quelle, die nicht antwortet, behält ihre Kopie.

### Echtzeit

`GET /api/events?topics=…` öffnet einen **Server-Sent-Events**-Stream, pro Tab gebündelt. Jedes Topic (`downloads.qbittorrent`, `queue.radarr.films`…) hat einen **gemeinsamen Poller**, der nur läuft, solange ein Abonnent existiert, und jeden Lesevorgang an alle sendet. Fünf Tabs auf derselben Seite lösen daher pro Intervall nur einen einzigen Aufruf des Dienstes aus. Ein Fehler verdoppelt das Intervall (bis zu 2 Minuten). Ohne SSE greift das Frontend auf einfaches Polling zurück.

Die **Aktualisierungsrate** des Kontos (`eco`, `normal`, `fast`, eine Benutzereinstellung) wird mit dem Stream übertragen (`&rate=`): Jedes Topic gehört zu einer Familie (Downloads, System, Wiedergabe, Monitoring), und `refreshInterval()` in `@hubarr/shared` wandelt sein normales Intervall in das des Abonnenten um. Ein Poller folgt dem kürzesten Intervall unter seinen Abonnenten, nie unter einer Sekunde, und ein schnellerer Neuankömmling zieht den nächsten Lesevorgang vor. Der Browser wendet dieselbe Regel auf sein eigenes Polling an, öffnet den Stream neu, wenn sich die Rate ändert, und schließt ihn, sobald der Tab 15 Sekunden lang verborgen war. Gemeinsame Lesevorgänge der meistgenutzten Daten (Torrents, Usenet-Warteschlange, Warteschlangen von Radarr/Sonarr, TrueNAS-Übersicht) sind eine Sekunde lang frisch, sodass mehrere Tabs oder Konten im Modus „Fast“ höchstens einen Aufruf pro Sekunde an einen Dienst auslösen.

Das **Dienst-Monitoring** (`modules/monitoring`) ist die Ausnahme: Sein Poller läuft im Hintergrund, ob jemand abonniert hat oder nicht. Er nutzt den gemeinsamen Dienstzustand (`ServiceHealthMonitor`, 10-Sekunden-Cache, auch hinter dem Menüeintrag **Dienste**), speichert jede Prüfung in `service_sample`, fasst Prüfungen, die älter als 48 Stunden sind, stundenweise zusammen, liest Versionen und Updates (Dienst-API, sonst GitHub-Releases, 6 Stunden im Cache) und sendet die Benachrichtigungen `service_down`, `service_up` und `update_available`. Einmal pro Stunde erfasst er außerdem die Füllstände der Volumes (`modules/storage`: Datenträger der Stammordner von Radarr/Sonarr, TrueNAS-Pools) in `storage_sample`, woraus `GET /api/monitoring/storage` einen linearen 30-Tage-Trend und das geschätzte Datum der vollständigen Belegung berechnet, und sendet `storage_full` unterhalb der Alarmschwelle. Seine Update-Prüfung führt auch die von Hubarr selbst aus (`modules/app-update`: neuestes Release des öffentlichen Repositorys mit seinen Hinweisen, Benachrichtigung `hubarr_update`, `GET /api/a-propos/update` für Administratoren).

Der **Wochenbericht** (`modules/weekly-digest`) hat einen eigenen Timer, eingestellt auf den Tag und die Uhrzeit, die mit den Benachrichtigungseinstellungen gespeichert sind (Zeitzone des Servers): Zu dieser Zeit liest er, falls ein Kanal oder ein abonniertes Gerät `weekly_digest` angehakt hat, den Importverlauf der letzten sieben Tage (`/history/since` jeder Radarr-, Sonarr- und Lidarr-Instanz sowie von Chaptarr) und eine einzige Wiedergabezusammenfassung (Tracearr, sonst Tautulli, sonst Plex) und sendet dann `weekly_digest`, mit dem Tag des Termins als Schlüssel (der Benachrichtigungsbus verwirft Wiederholungen, auch über Neustarts hinweg). `GET /api/resume-semaine` erstellt denselben Bericht im Zugriffsbereich des Kontos, fünf Minuten lang zwischen Konten mit denselben Rechten geteilt.

### Datenbank

SQLite im WAL-Modus in `HUBARR_DATA_DIR` (`/data/hubarr.db`). Wichtigste Tabellen:

| Tabelle                 | Inhalt                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`                  | Konten: E-Mail, argon2id-Hash, Rolle, Name, Avatar, Anzeigeeinstellungen                                                                                            |
| `user_permission`       | Zugriff eines Nicht-Administrator-Kontos: Dienst, Radarr/Sonarr-Instanz, Stufe (`read`, `write`)                                                                    |
| `session`               | Sitzungen: SHA-256-Hash des Tokens, Daten, gleitender Ablauf                                                                                                        |
| `oidc_request`          | Single-Sign-on-Konten, die auf die Freigabe durch einen Administrator warten: Issuer, Subject, Name, E-Mail, letzter Versuch                                        |
| `setting`               | Schlüssel-Wert-Einstellungen als validiertes JSON (Einstellungen, Dashboard, Setup-Zustand)                                                                         |
| `service_instance`      | Eine Zeile pro Dienst oder Instanz: Typ, Slug, Name, URL, Zugangsdaten, Optionen, Standard, aktiviert, Reihenfolge                                                  |
| `watchlist_item`        | TMDB-Merkliste und ihre Notizen                                                                                                                                     |
| `anime_mapping`         | Im Tab Anime-Saison gespeicherte AniList → TVDB-Zuordnungen (global, alle Sonarr-Instanzen), mit Titeln und Saison                                                  |
| `notification_channel`  | Benachrichtigungskanäle (ntfy, Discord, Pushover, Webhook): Name, Einstellungen mit ihren Geheimnissen, Ereignisse und Prioritäten                                  |
| `notification_log`      | In den letzten 30 Tagen gesendete Benachrichtigungen, pro Kanal (Status, Fehlergrund)                                                                               |
| `push_subscription`     | Web-Push-Abonnements des Browsers: Konto, Push-Adresse, Browser-Schlüssel, angehakte Ereignisse, letzte Zustellung                                                  |
| `service_sample`        | Monitoring-Prüfungen der letzten 48 Stunden (Ziel, Zeit, Erfolg, Latenz)                                                                                            |
| `truenas_metric`        | TrueNAS-Messwerte (CPU, Speicher, Temperatur), einer pro Monitoring-Prüfung, 7 Tage aufbewahrt                                                                      |
| `host_metric`           | Messwerte des Rechners, auf dem Hubarr läuft (CPU, Last, Speicher, Temperatur, Netzwerk, Container von Hubarr), einer pro Monitoring-Prüfung, 48 Stunden aufbewahrt |
| `host_metric_hourly`    | Stundenmittel von `host_metric`, 30 Tage aufbewahrt                                                                                                                 |
| `glances_metric`        | Messwerte des über Glances gelesenen Rechners (CPU, Last, Speicher, Temperatur, Netzwerk, alle Container), einer pro Monitoring-Prüfung, 48 Stunden aufbewahrt      |
| `glances_metric_hourly` | Stundenmittel von `glances_metric`, 30 Tage aufbewahrt                                                                                                              |
| `gpu_metric`            | Messwerte jeder von gpu-dashboard gelesenen Grafikkarte (Auslastung, Video, Speicher, Temperatur, Leistung), einer pro Monitoring-Prüfung, 48 Stunden aufbewahrt    |
| `gpu_metric_hourly`     | Stundenmittel von `gpu_metric`, 30 Tage aufbewahrt                                                                                                                  |
| `audible_follow`        | Audible-Serien und -Bücher, denen jedes Konto folgt: Art, ASIN, Marktplatz, Titel, letzte Prüfung und ihr Fehler                                                    |
| `audible_book`          | Bekannte Bände jedes Abos: ASIN, Nummer, Erscheinungsdatum, Cover, Veröffentlichung bereits gemeldet                                                                |
| `stalled_download`      | Als blockiert erkannte Downloads: erstmals gesehen, benachrichtigt, ignoriert, automatische Aktion ausgeführt                                                       |
| `storage_sample`        | Volume-Belegung (Volume, Name, Quelle, belegte und gesamte Bytes), ein Messwert pro Stunde, 90 Tage aufbewahrt                                                      |
| `service_sample_hourly` | Monitoring-Prüfungen, die älter als 48 Stunden sind, stundenweise zusammengefasst, 90 Tage aufbewahrt                                                               |
| `audit_log`             | Aktivitätsprotokoll: Konto, Aktion, Ziel, Dienst, Ergebnis, IP-Adresse, Details auf der Positivliste (90 Tage)                                                      |

SQL-Migrationen (Drizzle) laufen **beim Start**, nach einer Kopie `hubarr.db.bak`. Der Server weigert sich zu starten, wenn die Datenbank neuer als er selbst ist (Downgrade) oder eine fremde Datenbank ist.

## Frontend

- **Boot**: `GET /api/bootstrap` liefert den Benutzer, das CSRF-Token, die Sprache und den Setup-Zustand. Das Theme ist fest (`packages/shared/src/theme/palette.ts`, eine dunkle und eine helle Variante): `public/theme-init.js` setzt die im Browser gespeicherte Variante und `GET /api/theme.css` den passenden Hintergrund vor dem ersten Rendern (kein Farbflackern).
- **Daten**: TanStack Query für jeden Lesevorgang (Cache, erneutes Abrufen, Invalidierung nach Mutationen); der API-Client fügt das CSRF-Token hinzu, wiederholt einmal eine Anfrage, die wegen eines abgelaufenen Tokens abgelehnt wurde, und bildet Fehler ab.
- **Navigation**: Die Seitenadressen sind die in der Browserleiste angezeigten; Router-Guards behandeln Setup, Anmeldung, Rolle und nicht verfügbare Dienste.
- **Oberfläche**: Vuetify 4, Mobile First. Dauerhaftes Seitenmenü am Computer, ohne obere Leiste (Einträge von `app/drawer.ts`: Startseite, Entdecken, Kalender, Anfragen, dann die Gruppen Bibliothek und Pipeline; jede Seite trägt ihren Titel mit `PageHeader`); auf dem Smartphone ein schwebendes Dock außerhalb des Vuetify-Layouts (`app/mobile-nav.ts`: Startseite, Filme und Serien auf der zuletzt geöffneten Instanz, Kalender, Mehr; der Inhalt hält unten `--hb-dock-space` frei, und eine Ansicht kann das Dock mit `useHideDock` ausblenden), eine Seite **Mehr** mit Navigationskarten (`app/more.ts`, `components/NavCardList.vue`, Zähler gemeinsam mit dem Seitenmenü in `app/nav-badges.ts`) und ein runder schwebender Aktionsbutton über dem Dock; eine Route deklariert ihre Seiten-Tabs (`meta.tabs`, gefiltert durch eine optionale Bedingung `visible`, `app/route-tabs.ts`), auf dem Smartphone unter dem Titel angezeigt; Farbmarkierungen von Instanzen verwenden standardmäßig die Dienstfarbe, danach `INSTANCE_COLORS`; ein einziges Theme (standardmäßig dunkel, helle Variante pro Browser wählbar) mit einer Akzentfarbe; Dienstfarben (`SERVICE_COLORS`) sind nur Markierungen neben einem Namen. Die Schriften Sora (Überschriften), DM Sans (Text und tabellarische Ziffern) und JetBrains Mono (nur Code: Protokolle, Pfade) sind gebündelt (`@fontsource`); die Theme-Rollen, die Typografieskala und die Abstandsvariablen liegen in `packages/shared/src/theme/palette.ts` und `app/theme/theme.css` (Klassen `.num` für Zahlen, `.code` für Code, `.micro-label`); Komponentenmaße liegen in `theme.css` (`--hb-radius-*`, `--hb-*-height`: Pill-Buttons mit 44 px am Computer und 48 px auf dem Smartphone, Formularfelder mit 14 px Radius und 48/52 px, Pill-Suchfelder mit 48 px, Filter-Chips mit 40 px, Badges mit 24 px, Schalter mit 46 × 28, Checkboxen mit 22 px, gezeichnet von `components/checkbox-icons.ts`, Tabs mit 48 px und 3 px Unterstreichung, Dialoge mit 28 px Radius über einem Scrim von 60 %), einmal für die ganze App angewendet über die Vuetify-Defaults (`app/plugins/vuetify.ts`) und die Ebene `vuetify-overrides` von `components/ds/design-system.css` (Buttons, Felder, Schalter, Checkbox, Fortschrittsbalken auf der Schiene `track`, Tabs, Tabellen, Dialoge, gemeinsamer Fokusring). Basiskomponenten liegen in `components/ds` (`PageHeader`, `StatTile`, `SegmentedControl` für Button-Gruppen mit Einfachauswahl mit `aria-pressed` und einer Größe `large`, `FilterChips` für Filter mit Einfachauswahl, `ToggleChips` für Chips mit Mehrfachauswahl, `StatusChip` für Status-Badges mit Punkt und Beschriftung, darunter ein helles Badge `overlay` auf Postern, `PosterCard`, `ServiceDot` für Farbmarkierungen, `StatusDot` für einen farbigen Punkt gefolgt von seiner Beschriftung, `progressColor()` für Fortschrittsfüllungen): Die Bildschirme verwenden sie statt lokaler Varianten. Die Icons sind **Material Symbols** (Stil Rounded, Apache-2.0): Nur die verwendeten Pfade werden in `apps/web/src/components/symbols.ts` behalten, gezeichnet von einem Vuetify-Icon-Set (`app/plugins/material-symbols.ts`), das auch die eigenen Icons von Vuetify abdeckt. Um ein Icon hinzuzufügen, kopiere den Pfad von `rounded/<name>.svg` (oder `<name>-fill.svg`) aus `@material-symbols/svg-400` in diese Datei.
- **Übersetzungen**: ein JSON-Katalog pro Sprache (EN, FR, ES, DE, IT, PT-PT) im ICU-Format in `packages/shared/src/i18n`, pro Sprache geladen. Eine ESLint-Regel verbietet fest eingebauten Text in Komponenten.
- **Persistenter Cache**: Eine Positivliste von TanStack-Query-Abfragen (Dashboard, Entdecken, Kalender, Bibliotheken und Seiten von Radarr/Sonarr) wird in IndexedDB gespeichert (`app/query-persist.ts`, `@tanstack/query-persist-client-core`) und vor dem Mounten wiederhergestellt, dann neu validiert; eine dünne Leiste oben zeigt die Aktualisierung an. Der Cache-Schlüssel kombiniert `HUBARR_VERSION` und die Benutzer-ID, mit einem Höchstalter von 24 Stunden; er wird aus Speicher und Ablage gelöscht, sobald die Sitzung endet oder der Benutzer wechselt. Protokolle, Einstellungen, Profil und Echtzeit-Feeds werden nie persistiert; Bilder werden nicht gespeichert (nur ihre URLs: öffentliche von TMDB oder der Bildproxy von Hubarr), und keine Adresse der Dienste des Benutzers wird behalten.
- **PWA**: Manifest, Icons und ein Service Worker (`public/sw.js`), der nur die Anwendungshülle cacht, nie Daten. Er zeigt auch Web-Push-Benachrichtigungen an (nach RFC 8291 verschlüsselt und vom Server mit VAPID signiert, ausschließlich mit `node:crypto`). In der Entwicklung (`make dev`) wird der Worker als Version `dev` registriert: Er cacht nichts und verarbeitet nur Benachrichtigungen.

## Sicherheit

- **Passwörter** mit argon2id gehasht; **Sitzungen** verwenden ein zufälliges 256-Bit-Token, von dem nur der Hash gespeichert wird; `HttpOnly`-Cookie mit `SameSite=Lax`, `Secure` über HTTPS, dessen Pfad auf das Pfadpräfix beschränkt ist. Die Rechte werden bei jeder Anfrage neu gelesen, und Live-Update-Streams werden bei der Abmeldung oder bei einer Änderung der Kontorechte geschlossen.
- **CSRF**: Synchronizer-Token bei jeder Mutation, einschließlich der Anmeldung, plus Prüfungen von `Sec-Fetch-Site` und `Origin`.
- **Anmeldedrosselung**: 5 Versuche in 15 Minuten pro Konto und IP, 25 pro IP und 50 pro Konto unabhängig von der IP (ein als Proxy vertrauenswürdiger Client kann seinen `X-Forwarded-For` beliebig ändern). Eine IP-Adresse, von der sich das Konto in den letzten 30 Tagen angemeldet hat, ist von dieser letzten Grenze ausgenommen, damit Versuche von anderswo das Konto nicht aussperren können. Die Prüfung des aktuellen Passworts im Profil unterliegt derselben Grenze von 5 Versuchen.
- **Anmeldung mit einem Medienserver** (Plex, Emby, Jellyfin): Nur Konten, die mit einem Benutzer des Servers verknüpft sind, können sich anmelden; das vom Server ausgestellte Token wird nie gespeichert (Emby- und Jellyfin-Sitzungen werden sofort geschlossen), das Passwort geht nur an den Medienserver, und jede Ablehnung eines Benutzernamens samt Passworts erhält nach demselben Aufruf des Servers dieselbe Antwort `INVALID_CREDENTIALS`, mit derselben Drosselung wie bei der Passwort-Anmeldung.
- **Header**: strikte CSP (`script-src 'self'`, kein Inline-Skript in der Anwendung), konfigurierbares `frame-ancestors` (`HUBARR_FRAME_ANCESTORS`), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy`.
- **Dienstgeheimnisse** werden serverseitig gespeichert und nie an den Browser zurückgesendet; ein Import, der den Ursprung (Schema, Host, Port) eines Dienstes ändert, löscht dessen gespeicherte Geheimnisse, und ein maskiertes Geheimnis eines Indexers, einer Anwendung oder eines Clients bleibt nur erhalten, wenn sich sein Ziel nicht ändert.
- **Kontoverknüpfung**: Single Sign-on, die Anmeldung mit einem Medienserver und Tracearr-Verknüpfungen übernehmen nie ein geschütztes Konto (Administrator oder Konto mit Passwort); solche Verknüpfungen werden im Profil eines angemeldeten Kontos oder durch einen Administrator hergestellt; ein Tracearr-Konto wird nur durch einen Administrator verknüpft.
- **Größen**: JSON-Request-Bodys sind auf 1 MiB begrenzt (Datei-Uploads ausgenommen), und Antworten der Dienste werden bis zu einem festen Limit gelesen.
- **Ausgehende Anfragen und Fehler**: Web-Push-Abonnements erreichen nur öffentliche Internetadressen; an den Browser gesendete Fehlermeldungen enthalten keine interne URL oder Adresse (Details gehen ins Serverprotokoll).
- **Datendateien**: Dateien in `/data` sind für andere Benutzer des Hosts nicht lesbar (die Datenbank und ihre Sicherungen sind privat für das Konto, das Hubarr ausführt).
- **Bildproxy** beschränkt auf die erwarteten Pfade jedes Dienstes.
- **Reverse Proxy**: `X-Forwarded-*` und `X-Forwarded-Prefix` wird nur von den Adressen in `HUBARR_TRUST_PROXY` vertraut.

## Docker-Image und Betrieb

Das mehrstufige `docker/Dockerfile` erzeugt das finale Image:

1. **build**: gesperrte Abhängigkeiten installieren, das Frontend (Vite), den Server (tsup) und die Dokumentation (VitePress) bauen;
2. **prune**: `pnpm deploy --prod` behält nur Laufzeitabhängigkeiten; native Binärdateien (SQLite, argon2) werden während des Builds geladen, der fehlschlägt, wenn sie fehlen;
3. **runtime**: `node:26-alpine`, `tini`, Volume `/data`, Port 7070, `HEALTHCHECK` auf `/api/health`. Der Entrypoint übergibt `/data` an `PUID:PGID` (standardmäßig 1000) und startet dann Hubarr mit `su-exec` unter dieser Identität: Der Server läuft nie als root, und der Anwendungscode gehört root, für den Server schreibgeschützt.

Das Image wird in der GitHub Container Registry (`ghcr.io/kilianmahe/hubarr`) als Multi-Architektur-Manifest für **amd64** und **arm64** veröffentlicht; `make build` baut es aus dem Quellcode für die Architektur des Rechners. Das JavaScript wird einmal auf der Plattform des Build-Rechners gebaut; better-sqlite3 und argon2 liefern vorkompilierte musl-Binärdateien für beide Architekturen, und das Image behält nur die des Ziels, sodass arm64 unter Emulation nie etwas kompiliert. Die gesamte Konfiguration läuft über Umgebungsvariablen (siehe [Installation](./installation.md#umgebungsvariablen)). Protokolle gehen auf die Standardausgabe (Level `HUBARR_LOG_LEVEL`), Geheimnisse maskiert; die letzten 1.000 Einträge werden außerdem für die Seite **Protokolle** im Speicher gehalten (`GET /api/admin/logs`, Level `HUBARR_LOG_BUFFER_LEVEL`).

**Sicherung**: Der gesamte Zustand von Hubarr liegt im Ordner, der auf `/data` eingebunden ist (Datenbank, automatische Sicherung, Avatare). Der JSON-Export der Einstellungen enthält außerdem die Dienstkonfiguration für eine andere Installation.

## Qualität

- **Vitest** für den Server (Dienste, HTTP-Clients gegen Mock-Agents, Cache, Routen über `fastify.inject`) und das Frontend (Komponenten, Composables).
- **Playwright** gegen das echte Produktions-Image und einen Server mit **Fake-Diensten** (`e2e/mocks`), auf Desktop und Smartphone, mit Barrierefreiheitsprüfungen.
- **ESLint** (typbewusste Regeln, SPDX-Lizenz-Header, kein fest eingebauter Text), **Prettier**, `vue-tsc` und Lizenzprüfungen der Abhängigkeiten.
- Diese Prüfungen laufen in Docker über `make check` und `make e2e`, und ein Git-Hook führt vor jedem Commit Lint und Typprüfungen aus.
