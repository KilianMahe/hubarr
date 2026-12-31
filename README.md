<p align="center">
  <img src="docs/public/icons/hubarr.svg" width="96" height="96" alt="" />
</p>

<h1 align="center">Hubarr</h1>

<p align="center">
  <strong>Your media stack, in one place.</strong><br />
  Radarr, Sonarr, Prowlarr, Bazarr, Seerr, download clients, Tautulli, Emby… driven from a single interface, on your phone as on your desktop.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue" alt="AGPL-3.0-or-later license" /></a>
  <a href="https://github.com/KilianMahe/hubarr/pkgs/container/hubarr"><img src="https://img.shields.io/github/v/release/KilianMahe/hubarr?label=ghcr.io&sort=semver" alt="Image on ghcr.io" /></a>
  <a href="https://github.com/KilianMahe/hubarr/commits/main"><img src="https://img.shields.io/github/last-commit/KilianMahe/hubarr?label=last%20commit" alt="Last commit" /></a>
  <img src="https://img.shields.io/badge/languages-EN%20%7C%20FR%20%7C%20ES%20%7C%20DE%20%7C%20IT%20%7C%20PT-6366f1" alt="English, French, Spanish, German, Italian and Portuguese" />
</p>

<p align="center"><a href="README.fr.md">Version française</a></p>

![Hubarr dashboard](docs/public/screenshots/desktop-dashboard.png)

## Why Hubarr?

A media stack quickly grows to a dozen services, each with its own interface, password and logic, and most are awkward on a phone. Hubarr replaces none of them: it **drives them through their APIs** and brings them together behind **one interface and one login**.

- **Everything in one place**: 22 services, the same navigation everywhere, a global search (`Ctrl+K`) across your libraries and TMDB.
- **Built for mobile**: floating dock, long press to select, pull to refresh, installable as an app (PWA).
- **The big picture**: customizable dashboard, calendar of all your instances (with an iCal feed), continuous service health.
- **Full administration**: quality profiles, custom formats, indexers, clients, notifications, tasks and logs of Radarr, Sonarr, Prowlarr, Lidarr and Chaptarr, without switching tabs.
- **Real time**: downloads, queues and active streams update live, without hammering your services.
- **Safe to expose**: the browser only talks to Hubarr; service addresses and keys stay on the server.
- **Lightweight**: one Docker image, one SQLite database, no external dependency.

## Supported services

| Family | Services |
| --- | --- |
| Libraries | **Radarr**, **Sonarr**, **Lidarr** (several instances each), **Chaptarr** (books and audiobooks), **Audible** (announced and released audiobooks of followed series), **BookOrbit** (library, reading in progress, series and authors), **Audiobookshelf** (audiobooks, listening in progress, series and authors) |
| Indexers and subtitles | **Prowlarr**, **Bazarr** |
| Downloads | **qBittorrent**, **Transmission**, **Deluge**, **SABnzbd**, **NZBGet**, **Gluetun** (VPN) |
| Requests | **Seerr** (Jellyseerr, Overseerr) |
| Activity | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex** |
| Discover | **TMDB** (trends, details, collections, watchlist) |
| Infrastructure | **TrueNAS** (CPU, memory, network, ZFS pools), **Glances** (resources and containers of a machine), [**gpu-dashboard**](https://github.com/KilianMahe/gpu-dashboard) (graphics cards of a server) |

## Features

- **Libraries**: several Radarr and Sonarr instances, grid, list or table with filters and bulk actions, detail pages with files, history and interactive release search, quick add from any screen; a **Music** page for Lidarr (artists, albums, tracks, releases, album releases in the calendar); a **Books** page for Chaptarr (books and audiobooks, authors, releases); full Radarr, Sonarr and Prowlarr administration, Bazarr subtitles. → [Radarr/Sonarr administration](docs/arr-administration.md), [Lidarr](docs/lidarr.md), [Chaptarr](docs/chaptarr.md)
- **Discover and search**: TMDB trends, collections and people with each title's state in your libraries, shared watchlist, recommendations from what you watched, calendar of every instance with an iCal feed, a weekly digest of what was imported, global search (`Ctrl+K`). → [Discover](docs/discover.md), [Calendar](docs/calendar.md), [Weekly digest](docs/weekly-digest.md)
- **Requests**: approve or decline Seerr requests and manage its users; a **Request** access level lets an account request movies and shows from discover. → [Seerr](docs/seerr.md)
- **Downloads**: one list for every torrent and Usenet client, detail sheets, bulk actions, speed limits, VPN status; stalled downloads detected, and downloads Radarr, Sonarr, Lidarr or Chaptarr could not import imported automatically. → [Stalled downloads](docs/stalled-downloads.md), [Automatic import](docs/auto-import.md)
- **Activity and statistics**: live streams from Plex, Emby, Jellyfin, Tautulli and Tracearr, watching summaries (top viewers, titles, clients), continue watching and up next; audio and subtitle choices follow each Plex user from one episode to the next. → [Plex](docs/plex.md), [Automatic languages](docs/plex-languages.md)
- **Library maintenance**: cleanup suggestions (titles nobody watches, or that everyone has watched, sorted by the space they would free) and orphan files on disk. → [Cleanup](docs/cleanup.md), [Orphan files](docs/orphan-files.md)
- **Monitoring and notifications**: status, latency and uptime of every service, storage forecast, TrueNAS widgets, playback alerts, scheduled tasks (at an interval or daily), alerts through ntfy, Discord, Pushover, a signed webhook or browser push. → [Monitoring](docs/monitoring.md), [Playback alerts](docs/playback-alerts.md), [Notifications](docs/notifications.md)
- **Home page**: each account arranges its own widgets (releases, queues, requests, activity, throughput, shortcuts…) on a 12-column grid (2 columns on mobile), under a **To do** list of what needs attention; an edit mode moves, resizes and adds widgets, then **Cancel** or **Save**. → [Dashboard](docs/dashboard.md)
- **Users and access**: administrators and users, personal, read, request or write access per service and per instance, single sign-on (OpenID Connect), sign in with Plex, Emby or Jellyfin and import of their users, activity log. → [Users and access](docs/users.md)
- **Mobile and PWA**: mobile-first interface installable as an app, floating dock, long press to select, pull to refresh; dark, light or automatic theme, English, French, Spanish, German, Italian and European Portuguese. → [Mobile app](docs/mobile-app.md)

How does it compare with similar projects? See the [comparison with Prismarr and StreamForge](docs/comparison.md).

## Preview

| | |
| --- | --- |
| ![Home, dark theme](docs/public/screenshots/desktop-dashboard.png) | ![Home, light theme](docs/public/screenshots/desktop-dashboard-light.png) |
| **Home**: widgets you arrange yourself, dark theme… | …or light, chosen in each browser |
| ![Movie library](docs/public/screenshots/desktop-movies.png) | ![Movie page](docs/public/screenshots/desktop-movie.png) |
| **Libraries**: grid, list or table, filters, bulk actions | **Detail pages**: files, history, interactive release search |
| ![Show page](docs/public/screenshots/desktop-series.png) | ![Downloads](docs/public/screenshots/desktop-downloads.png) |
| **Shows**: seasons, episodes, monitoring | **Downloads**: one view for every torrent and Usenet client |
| ![Calendar](docs/public/screenshots/desktop-calendar.png) | ![Discover](docs/public/screenshots/desktop-discover.png) |
| **Calendar**: releases and air dates from every instance | **Discover**: TMDB trends, state in your libraries |
| ![Seerr requests](docs/public/screenshots/desktop-requests.png) | ![Tautulli activity](docs/public/screenshots/desktop-activity.png) |
| **Requests**: approve, decline, manage users | **Activity**: active streams, statistics, charts |
| ![Prowlarr indexers](docs/public/screenshots/desktop-indexers.png) | ![Settings](docs/public/screenshots/desktop-settings.png) |
| **Indexers**: health, statistics, search | **Settings**: services, display, menu |

### On mobile

<p align="center">
  <img src="docs/public/screenshots/mobile-dashboard.png" width="18%" alt="Home on mobile, dark theme" />
  <img src="docs/public/screenshots/mobile-dashboard-light.png" width="18%" alt="Home on mobile, light theme" />
  <img src="docs/public/screenshots/mobile-movies.png" width="18%" alt="Library on mobile" />
  <img src="docs/public/screenshots/mobile-movie.png" width="18%" alt="Movie page on mobile" />
  <img src="docs/public/screenshots/mobile-more.png" width="18%" alt="More page (full menu) on mobile" />
</p>

## Installation

The image is published on GitHub Container Registry: [`ghcr.io/kilianmahe/hubarr`](https://github.com/KilianMahe/hubarr/pkgs/container/hubarr), for amd64 and arm64 (Raspberry Pi 4/5 with a 64-bit system, Apple Silicon, arm64 NAS). With Docker Compose (see [`docker-compose.example.yml`](docker-compose.example.yml)):

> **Moving from Docker Hub:** the `naroner/hubarr` image on Docker Hub stops at 2.8.1. Replace it with `ghcr.io/kilianmahe/hubarr` in your Compose file, then `docker compose pull && docker compose up -d`; your data volume stays as it is.

```yaml
name: hubarr

services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    container_name: hubarr
    restart: unless-stopped
    environment:
      TZ: Europe/Paris
      PUID: 1000
      PGID: 1000
    volumes:
      - hubarr_data:/data       # database, backup and avatars
      # - /srv/downloads:/media/downloads:ro   # optional: audiobook import into BookOrbit
    ports:
      - '7070:7070'

volumes:
  hubarr_data:
```

```sh
docker compose up -d
```

Open `http://<your-server>:7070`: the wizard creates the administrator account, then you connect your services from **Settings**. For remote HTTPS access (subdomain or `/hubarr` path), see [Reverse proxy](docs/reverse-proxy.md).

**Updating**: `docker compose pull && docker compose up -d`. Migrations run at startup, after a backup copy of the database; the app installed on mobile follows the image version. To run a modified version, [build the image from source](docs/installation.md#building-the-image-from-source) (`make build`).

## Documentation

The documentation is embedded in the image and served by Hubarr at **`/docs`** (**Help** link in the app). Sources live in [`docs/`](docs/) (French under [`docs/fr/`](docs/fr/), Spanish under [`docs/es/`](docs/es/), German under [`docs/de/`](docs/de/), Italian under [`docs/it/`](docs/it/), Portuguese under [`docs/pt/`](docs/pt/)):

- [Functional overview](docs/overview.md): roles, concepts, modules, business rules;
- [Comparison](docs/comparison.md) with Prismarr and StreamForge, to see which one fits your stack;
- [Installation](docs/installation.md), [First start](docs/first-start.md), [Settings](docs/settings.md);
- [Reverse proxy and remote access](docs/reverse-proxy.md), [Mobile app](docs/mobile-app.md), [Troubleshooting](docs/troubleshooting.md);
- one page per service (where to find the URL and key, common pitfalls);
- [Technical architecture](docs/architecture.md) and [Developing Hubarr](docs/development.md).

## Under the hood

Node.js 26, Fastify 5, zod, Drizzle ORM and SQLite on the server; Vue 3, Vuetify 4, TanStack Query and vue-i18n in the interface; strict TypeScript end to end, with contracts shared between server and interface. Vitest and Playwright tests (desktop and mobile) against the production image. Details in the [technical architecture](docs/architecture.md).

## A personal project

Hubarr is first and foremost a project I build for my own use: it follows my needs and my own media stack. I share it in case it is useful to others, and I am open to feedback and improvements: bug reports, suggestions and ideas are welcome in the [issues](https://github.com/KilianMahe/hubarr/issues).

Hubarr is developed with the help of AI ([Claude Code](https://claude.com/claude-code)), under my direction: I decide what to build, test each change by hand, and every change goes through the same checks (strict typing, linting, Vitest and Playwright tests).

## Contributing

All tooling runs in Docker: `make hooks` then `make dev`. The guide is in [Developing Hubarr](docs/development.md); releases are listed in the [CHANGELOG](CHANGELOG.md).

## License and credits

Hubarr is free software under the [GNU AGPL v3.0 or later](LICENSE). It is inspired by [Prismarr](https://github.com/Shoshuo/Prismarr), from which it reuses and adapts some elements: see [`NOTICE.md`](NOTICE.md).

The service names mentioned are trademarks of their respective owners; Hubarr is not affiliated with any of these projects.
