# Technical architecture

This page describes **how Hubarr is built**: components, flows, data, security and operations. It is meant for people who host Hubarr and want to understand what runs, and for those who want to contribute (see also [Developing Hubarr](./development.md)).

## Overview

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

A **single Node process** serves the front end, the documentation and the API. There is no external database, no Redis and no separate worker: the cache, the refresh queue and real time live in the process. The browser never contacts a service directly; only TMDB images load from `image.tmdb.org`, other images (Plex, Emby, Tracearr) go through a Hubarr proxy.

## Software stack

| Layer         | Choice                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server        | Node.js 26, **Fastify 5**, **zod 4** (validation and serialization), **Drizzle ORM** + **better-sqlite3**, **argon2id** (passwords), undici (outgoing HTTP) |
| Front end     | **Vue 3.5** + Vite, **Vuetify 4** (Material), Vue Router, Pinia, **TanStack Query**, vue-i18n with ICU messages (`intl-messageformat`)                      |
| Documentation | VitePress, multilingual, embedded in the image                                                                                                              |
| Language      | Strict TypeScript everywhere (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)                                                           |
| Packaging     | Single Docker image (`node:26-alpine`, `tini`, server under `PUID:PGID`, never root)                                                                        |

## Repository layout

A **pnpm** monorepo:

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

**`packages/shared` is the single source of contracts**: every endpoint declares its zod schemas (parameters, body, response) in `packages/shared/src/schemas`. The server uses them to validate input and serialize output (a key outside the schema never leaves), the front end to type its calls and validate responses. A contract change therefore breaks compilation on both sides.

## Server

### Request lifecycle

1. **`rewriteUrl`** strips the optional path prefix (`HUBARR_BASE_PATH`).
2. **Sessions**: the `hubarr_session` cookie resolves to a session and a user.
3. **CSRF**: every mutation requires the session's `x-csrf-token` header; cross-site `Sec-Fetch-Site` requests or foreign `Origin` headers are refused.
4. **Setup guard**: until the wizard is complete, the API answers `409 SETUP_REQUIRED`.
5. **Access control**: every route declares its policy, otherwise the server refuses to start: `config.access` is `public` (no session), `user` (any signed-in account: personal routes, and pages that aggregate several services and filter by `request.access`), `admin` (set on a whole module by `guardAdminModule()`) or `service` (set by `guardServiceModule()`; a route that declares no service stays administrator-only), or the route declares `config.service`. Access is checked in `onRequest`, before validation and before the service configuration state: an account without the right gets 403 and learns nothing about the expected format, whether the service is configured or whether a slug exists. `test/plugins/route-policies.test.ts` calls every route: 401 without a session, 403 for an account without rights, and the list of `user` routes is pinned.
6. **Service guard**: a route of an unconfigured or disabled service answers with an explicit error. It then checks the account's right on the service (and on the Radarr/Sonarr instance): read for `GET`, write otherwise, unless the route declares `config.permission` (`read` for a search sent as `POST`, `admin` for a service's settings). Pages that aggregate several services (dashboard, calendar, search, discover, live topics, bootstrap) read only what the account can read (`request.access`).
7. **Route**: zod validation, call to the service, response serialized by its schema.
8. **Activity log**: once the response is sent, every mutation (`POST`, `PUT`, `PATCH`, `DELETE`) of a signed-in account, and every sign-in attempt, is recorded in `audit_log` (`plugins/audit.ts`). A route names its action with `config.audit` (`{ action, fields?, target? }`: `fields` is the allowlist of body fields kept, never the raw body) or `config.audit: false`; `auditModule()` gives the routes of a module a default action, and a handler can refine the target with `auditTarget()`. Without a declaration, the entry is `other` with the declared route. Automatic actions use `app.audit.recordSystem()`.

Errors always look like `{ code, message?, service?, details? }`; the front end translates the `code`.

### Modules and API conventions

Each domain is a Fastify plugin in `src/modules/<domain>`. The API path is `/api` followed by the path of the matching page (for example `/api/medias/films/films/7` for the page shown at `/medias/films/films/7`). Page addresses thus stay readable and stable.

### Integrations

Each service has its client in `src/integrations/<service>`, built on a shared layer (`integrations/http`):

- per-call connection and response **timeouts**;
- a **circuit breaker per service and per instance**: a connection failure marks the service unreachable for 10 s, and further calls fail immediately instead of waiting for the timeout;
- **authentication strategies**: API key (header or query), Basic auth, Bearer token, and client-specific sessions (qBittorrent and Deluge cookies, Transmission token);
- an **SSRF guard**: schemes other than `http(s)` and link-local addresses are refused, including after DNS resolution, checked again on every connection (DNS rebinding);
- **typed errors** (`UpstreamError`) mapped to API codes (`SERVICE_UNREACHABLE`, `UPSTREAM_ERROR`…).

Radarr, Sonarr, Lidarr and Prowlarr clients are typed from their OpenAPI specifications (`make openapi`); other responses are validated with zod. Radarr, Sonarr and Lidarr clients share `ArrClient` (`integrations/arr`), whose common resources (commands, tags, quality profiles, root folders, system, queue) are written once for API v3 and rewritten to `/api/v1/…` for Lidarr and Chaptarr (books and audiobooks, native API v1 only). Radarr, Sonarr, Lidarr and Chaptarr administration share a single module parameterized by instance kind (Lidarr and Chaptarr: quality, metadata profiles and root folders only; their HTTP client rewrites the common `/api/v3/…` paths to `/api/v1/…`; Chaptarr, a single server, under `/api/livres` without `:slug`, with profiles per format and its own metadata profiles), and the three torrent clients share one view thanks to adapters that declare their capabilities.

TrueNAS is the exception to HTTP: `integrations/truenas` talks to its WebSocket API with two transports behind one interface — JSON-RPC 2.0 on `/api/current` (25.04+) and the legacy protocol on `/websocket` (24.10) — tried in that order. `modules/truenas` keeps one open connection (reopened with a growing delay), subscribes to `reporting.realtime`, and serves the health probe and the connection test itself.

### Cache and refresh

- **Stale-while-revalidate cache**: expensive data (libraries, Bazarr index, search vocabulary, episode file languages of each Sonarr instance for the **Missing language** filter) is served from cache; stale data is served at once and refreshed in the background.
- **In-process refresh queue** (2 concurrent jobs, de-duplicated by key): a refresh never runs inside the request that asks for it.
- **Invalidation**: a mutation (add, delete, torrent action…) invalidates the related entries so the next read shows its effect.
- **Play histories kept in the database** (`modules/activity/history-store.ts`): the histories of Plex, Tautulli and Tracearr (365 days) are copied to `activity_history`, one row per play keyed by its id in the source, with the state of each copy in `activity_history_sync`. The first read copies the whole period; then a read of the Activity page, the watch summaries or the users list asks the source only for the plays since the most recent one copied, minus 24 hours (plays that ended or were grouped later), at most once a minute. Plex title lengths are read once, when a play is copied, and kept with it. In the background, each enabled source is read in full once a day, which also removes the plays deleted in the source. Plays older than 365 days are purged; another server address or a new row format empties the copy, which is read again. A source that does not answer keeps its copy.

### Real time

`GET /api/events?topics=…` opens a **Server-Sent Events** stream multiplexed per tab. Each topic (`downloads.qbittorrent`, `queue.radarr.films`…) has a **shared poller** that only runs while a subscriber exists and broadcasts each read to all of them. Five tabs open on the same page therefore trigger a single call to the service per interval. A failure doubles the interval (up to 2 minutes). Without SSE, the front end falls back to plain polling.

The account's **refresh rate** (`eco`, `normal`, `fast`, a user preference) travels with the stream (`&rate=`): each topic belongs to a family (downloads, system, playback, monitoring), and `refreshInterval()` in `@hubarr/shared` turns its normal interval into the subscriber's one. A poller follows the shortest interval among its subscribers, never under one second, and a faster newcomer brings the next read forward. The browser applies the same rule to its own polling, reopens the stream when the rate changes, and closes it once the tab has been hidden for 15 seconds. Shared reads of the busiest data (torrents, Usenet queue, Radarr/Sonarr queues, TrueNAS overview) are fresh for one second, so several tabs or accounts in Fast still make at most one call per second to a service.

The **service monitoring** (`modules/monitoring`) is the exception: its poller runs in the background whether or not anyone is subscribed. It reuses the shared service health (`ServiceHealthMonitor`, 10-second cache, also behind the **Services** menu entry), stores each check in `service_sample`, sums up checks older than 48 hours by hour, reads versions and updates (service API, else GitHub releases, cached 6 hours) and emits the `service_down`, `service_up` and `update_available` notifications. Once an hour it also records how full the volumes are (`modules/storage`: Radarr/Sonarr root folder disks, TrueNAS pools) in `storage_sample`, from which `GET /api/monitoring/storage` computes a 30-day linear trend and the estimated full date, and sends `storage_full` under the alert threshold. Its update check also runs Hubarr's own (`modules/app-update`: latest release of the public repository with its notes, `hubarr_update` notification, `GET /api/a-propos/update` for administrators).

The **weekly digest** (`modules/weekly-digest`) has its own timer, set on the day and hour stored with the notification settings (server time zone): at that time, if a channel or a subscribed device ticked `weekly_digest`, it reads the import history of the last seven days (`/history/since` of each Radarr, Sonarr and Lidarr instance and of Chaptarr) and a single watch summary (Tracearr, else Tautulli, else Plex), then emits `weekly_digest` keyed by the day of the occurrence (the notification bus drops repeats, even across restarts). `GET /api/resume-semaine` builds the same digest within the account's access scope, shared five minutes between accounts with the same rights.

### Database

SQLite in WAL mode in `HUBARR_DATA_DIR` (`/data/hubarr.db`). Main tables:

| Table                   | Content                                                                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`                  | Accounts: e-mail, argon2id hash, role, name, avatar, display preferences                                                                                                                        |
| `user_permission`       | Access of a non-administrator account: service, Radarr/Sonarr instance, level (`read`, `write`)                                                                                                 |
| `session`               | Sessions: SHA-256 hash of the token, data, sliding expiry                                                                                                                                       |
| `oidc_request`          | Single sign-on accounts awaiting an administrator's approval: issuer, subject, name, e-mail, last attempt                                                                                       |
| `setting`               | Key-value settings as validated JSON (preferences, dashboard, setup state)                                                                                                                      |
| `service_instance`      | One row per service or instance: type, slug, name, URL, credentials, options, default, enabled, order                                                                                           |
| `watchlist_item`        | TMDB watchlist and its notes                                                                                                                                                                    |
| `anime_mapping`         | AniList → TVDB matches saved from the Anime season tab (global, every Sonarr instance), with titles and season                                                                                  |
| `notification_channel`  | Notification channels (ntfy, Discord, Pushover, webhook): name, settings with their secrets, events and priorities                                                                              |
| `notification_log`      | Notifications sent over the last 30 days, per channel (status, reason of a failure)                                                                                                             |
| `push_subscription`     | Browser web push subscriptions: account, push address, browser keys, ticked events, last delivery                                                                                               |
| `service_sample`        | Monitoring checks of the last 48 hours (target, time, success, latency)                                                                                                                         |
| `truenas_metric`        | TrueNAS measures (CPU, memory, temperature), one per monitoring check, kept 7 days                                                                                                              |
| `host_metric`           | Measures of the machine running Hubarr (CPU, load, memory, temperature, network, Hubarr's container), one per monitoring check, kept 48 hours                                                   |
| `host_metric_hourly`    | Hourly averages of `host_metric`, kept 30 days                                                                                                                                                  |
| `glances_metric`        | Measures of the machine read by Glances (CPU, load, memory, temperature, network, all containers), one per monitoring check, kept 48 hours                                                      |
| `glances_metric_hourly` | Hourly averages of `glances_metric`, kept 30 days                                                                                                                                               |
| `gpu_metric`            | Measures of each graphics card read by gpu-dashboard (usage, video, memory, temperature, power), one per monitoring check, kept 48 hours                                                        |
| `gpu_metric_hourly`     | Hourly averages of `gpu_metric`, kept 30 days                                                                                                                                                   |
| `audible_follow`        | Audible series and books followed by each account: kind, ASIN, marketplace, title, last check and its error, monitored, monitor new books                                                       |
| `audible_book`          | Books known for each follow: ASIN, number, release date, cover, release already notified, monitored                                                                                             |
| `audiobook_download`    | Audiobooks chain: version of an Audible book sent to a download client, download id at the client (torrent hash, SABnzbd or NZBGet job), state and error, BookOrbit import (book, files, error) |
| `audiobook_search`      | Audiobooks chain, automatic search: book (ASIN, marketplace) searched without anything sent, number of tries, last reason, next try (none after 30 days)                                        |
| `stalled_download`      | Downloads seen stalled: first seen, notified, ignored, automatic action done                                                                                                                    |
| `storage_sample`        | Volume usage (volume, name, source, used and total bytes), one reading per hour, kept 90 days                                                                                                   |
| `service_sample_hourly` | Monitoring checks older than 48 hours, summed up by hour, kept 90 days                                                                                                                          |
| `audit_log`             | Activity log: account, action, target, service, result, IP address, allowlisted details (90 days)                                                                                               |

SQL migrations (Drizzle) run **at startup**, after a `hubarr.db.bak` copy. The server refuses to start on a database newer than itself (downgrade) or on a foreign database.

## Front end

- **Boot**: `GET /api/bootstrap` returns the user, the CSRF token, the language and the setup state. The theme is fixed (`packages/shared/src/theme/palette.ts`, a dark and a light variant): `public/theme-init.js` sets the variant saved by the browser and `GET /api/theme.css` the matching background before the first render (no color flash).
- **Data**: TanStack Query for every read (cache, refetches, invalidation after mutations); the API client adds the CSRF token, replays once a request refused for an expired token and maps errors.
- **Navigation**: page addresses are those shown in the browser bar; router guards handle setup, login, role and unavailable services.
- **Interface**: Vuetify 4, mobile first. Permanent side menu on a computer, without a top bar (entries built by `app/drawer.ts`: Home, Discover, Calendar, Requests, then Library and Pipeline groups; each page carries its title with `PageHeader`); on mobile, a floating dock outside the Vuetify layout (`app/mobile-nav.ts`: Home, Films and Series on the last instance opened, Calendar, More; the content keeps `--hb-dock-space` free at the bottom, and a view can hide the dock with `useHideDock`), a **More** page of navigation cards (`app/more.ts`, `components/NavCardList.vue`, counters shared with the side menu in `app/nav-badges.ts`) and a round floating action button above the dock; a route declares its page tabs (`meta.tabs`, filtered by an optional `visible` condition, `app/route-tabs.ts`), shown under the title on mobile; instance colour markers default to the service colour, then `INSTANCE_COLORS`; single theme (dark by default, light variant chosen per browser) with one accent colour; service colours (`SERVICE_COLORS`) are only markers next to a name. Sora (headings), DM Sans (text and tabular figures) and JetBrains Mono (code only: logs, paths) fonts are bundled (`@fontsource`); the theme roles, type scale and spacing variables live in `packages/shared/src/theme/palette.ts` and `app/theme/theme.css` (classes `.num` for figures, `.code` for code, `.micro-label`); component measurements live in `theme.css` (`--hb-radius-*`, `--hb-*-height`: pill buttons of 44 px on a computer and 48 px on mobile, 14 px-radius form fields of 48/52 px, 48 px pill search fields, 40 px filter chips, 24 px badges, 46 × 28 switches, 22 px checkboxes drawn by `components/checkbox-icons.ts`, 48 px tabs with a 3 px underline, 28 px-radius dialogs over a 60 % scrim), applied once for the whole app through the Vuetify defaults (`app/plugins/vuetify.ts`) and the `vuetify-overrides` layer of `components/ds/design-system.css` (buttons, fields, switch, checkbox, progress bars on the `track` rail, tabs, tables, dialogs, common focus ring). A dialog opened through `v-model`, without a Vuetify activator, gives the keyboard focus back to the element that opened it when it closes (`useReturnFocus`, `app/return-focus.ts`, built into `ResponsiveDialog`). Base components live in `components/ds` (`PageHeader`, `StatTile`, `SegmentedControl` for single-choice button groups with `aria-pressed` and a `large` size, `FilterChips` for single-choice filters, `ToggleChips` for multiple-choice chips, `StatusChip` for status badges with a dot and a label, including a light `overlay` badge on posters, `PosterCard`, `ServiceDot` for colour markers, `StatusDot` for a coloured dot followed by its label, `progressColor()` for progress fills): screens use them instead of local variants. Icons are **Material Symbols** (Rounded style, Apache-2.0): only the paths in use are kept in `apps/web/src/components/symbols.ts`, drawn by a Vuetify icon set (`app/plugins/material-symbols.ts`) that also covers Vuetify's own icons. To add an icon, copy the path of `rounded/<name>.svg` (or `<name>-fill.svg`) from `@material-symbols/svg-400` into that file.
- **Translations**: one JSON catalog per language (EN, FR, ES, DE, IT, PT-PT) in ICU format in `packages/shared/src/i18n`, loaded per language. An ESLint rule forbids hard-coded text in components.
- **Persistent cache**: an allowlist of TanStack Query queries (dashboard, Discover, calendar, Radarr/Sonarr libraries and pages) is saved to IndexedDB (`app/query-persist.ts`, `@tanstack/query-persist-client-core`) and restored before mounting, then revalidated; a thin bar at the top shows the refresh. The cache key combines `HUBARR_VERSION` and the user id, with a 24-hour maximum age; it is cleared from memory and storage as soon as the session ends or changes user. Logs, settings, profile and real-time feeds are never persisted; images are not stored (only their URLs: public TMDB ones, or Hubarr's image proxy), and no address of the user's services is kept.
- **PWA**: manifest, icons and a service worker (`public/sw.js`) that only caches the application shell, never data. It also shows web push notifications (encrypted per RFC 8291 and signed with VAPID by the server, with `node:crypto` only). In development (`make dev`), the worker is registered as version `dev`: it caches nothing and only handles notifications.

## Security

- **Passwords** hashed with argon2id; **sessions** use a random 256-bit token of which only the hash is stored; `HttpOnly`, `SameSite=Lax` cookie, `Secure` over HTTPS, whose path is limited to the path prefix. Rights are read again on every request, and live update streams close at sign-out or when the account's rights change.
- **CSRF**: synchronizer token on every mutation, login included, plus `Sec-Fetch-Site` and `Origin` checks.
- **Login throttling**: 5 attempts in 15 minutes per account and IP, 25 per IP, and 50 per account whatever the IP (a client trusted as a proxy can change its `X-Forwarded-For` at will). An IP address from which the account has signed in within the last 30 days is exempt from this last limit, so that attempts from elsewhere cannot lock the account out. Checking the current password from the profile has the same 5-attempt limit.
- **Sign-in with a media server** (Plex, Emby, Jellyfin): only accounts linked to a user of the server can sign in; the token the server issues is never stored (Emby and Jellyfin sessions are closed right away), the password goes to the media server only, and every refusal of a username and password gets the same `INVALID_CREDENTIALS` answer after the same call to the server, with the same throttling as password sign-in.
- **Headers**: strict CSP (`script-src 'self'`, no inline script in the application), configurable `frame-ancestors` (`HUBARR_FRAME_ANCESTORS`), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy`.
- **Service secrets** stored server side and never sent back to the browser; an import that changes the origin (scheme, host, port) of a service clears its stored secrets, and a masked secret of an indexer, application or client is only kept when its destination is unchanged.
- **Account linking**: single sign-on, sign-in with a media server and Tracearr links never take over a protected account (administrator, or account with a password); such links are made from the profile of a signed-in account, or by an administrator; a Tracearr account is linked by an administrator only.
- **Sizes**: JSON request bodies are limited to 1 MiB (file uploads excepted), and responses from the services are read up to a fixed limit.
- **Outgoing requests and errors**: web push subscriptions only reach public Internet addresses; error messages sent to the browser carry no internal URL or address (details go to the server log).
- **Data files**: files in `/data` are not readable by other users of the host (the database and its backups are private to the account that runs Hubarr).
- **Image proxy** restricted to the expected paths of each service.
- **Reverse proxy**: `X-Forwarded-*` and `X-Forwarded-Prefix` are only trusted from the addresses in `HUBARR_TRUST_PROXY`.

## Docker image and operations

The multi-stage `docker/Dockerfile` produces the final image:

1. **build**: install locked dependencies, build the front end (Vite), the server (tsup) and the documentation (VitePress);
2. **prune**: `pnpm deploy --prod` keeps runtime dependencies only; native binaries (SQLite, argon2) are loaded during the build, which fails if they are missing;
3. **runtime**: `node:26-alpine`, `tini`, `/data` volume, port 7070, `HEALTHCHECK` on `/api/health`. The entrypoint hands `/data` to `PUID:PGID` (1000 by default) then starts Hubarr under that identity with `su-exec`: the server never runs as root, and the application code belongs to root, read-only for the server.

The image is published on GitHub Container Registry (`ghcr.io/kilianmahe/hubarr`) as a multi-architecture manifest, **amd64** and **arm64**; `make build` builds it from source for the machine's architecture. The JavaScript is built once on the build machine's platform; better-sqlite3 and argon2 ship precompiled musl binaries for both architectures, and the image keeps only the target's, so arm64 never compiles anything under emulation. All configuration goes through environment variables (see [Installation](./installation.md#environment-variables)). Logs go to standard output (level `HUBARR_LOG_LEVEL`), secrets masked; the last 1,000 entries are also kept in memory for the **Logs** page (`GET /api/admin/logs`, level `HUBARR_LOG_BUFFER_LEVEL`).

**Backup**: Hubarr's whole state lives in the folder mounted on `/data` (database, automatic backup, avatars). The settings JSON export also carries the service configuration to another install.

## Quality

- **Vitest** for the server (services, HTTP clients against mock agents, cache, routes via `fastify.inject`) and the front end (components, composables).
- **Playwright** against the real production image and a **fake services** server (`e2e/mocks`), on desktop and mobile, with accessibility checks.
- **ESLint** (type-aware rules, SPDX license header, no hard-coded text), **Prettier**, `vue-tsc`, and dependency license checks.
- These checks run in Docker through `make check` and `make e2e`, and a git hook runs lint and type checks before every commit.
