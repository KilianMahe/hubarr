# Comparison with similar projects

Hubarr is not the only self-hosted interface for a media stack. This page compares it with two projects close to it: [Prismarr](https://github.com/Shoshuo/Prismarr), which Hubarr is inspired by (see `NOTICE.md`), and [StreamForge](https://github.com/ashveebee/streamforge). The goal is to help you pick the tool that fits your stack, not to rank them: all three are free software, built by individuals, and each makes different choices.

::: info Date and sources
Comparison made on **1 December 2026**, with the Hubarr version this documentation comes with, Prismarr 1.3.0 (October 2026) and StreamForge 2.3.3 (December 2026). It relies on each project's README and documentation at that date; these projects move fast, so check their pages before deciding. A dash (—) means the feature is not mentioned in the project's README, not that it is impossible.
:::

## At a glance

|                     | Hubarr                                                                           | Prismarr                                                  | StreamForge                                                                              |
| ------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Focus               | Driving the whole stack, from the library to the download, on desktop and mobile | One dashboard for the *arr stack, downloads and TMDB      | Control centre around one media server (streams, stats, requests) and the apps around it |
| Stack               | Node.js, Fastify, Vue 3, Vuetify, SQLite                                         | PHP 8.4, Symfony 8, FrankenPHP, Tabler, Alpine.js, SQLite | Node.js, Express, React, Tailwind CSS, SQLite                                            |
| License             | AGPL-3.0-or-later                                                                | AGPL-3.0                                                  | GPL-2.0                                                                                  |
| First release       | 1.0.0, November 2026                                                             | 1.0.0, April 2026                                         | 1.0.0, November 2026                                                                     |
| Docker image        | Docker Hub, amd64 and arm64                                                      | Docker Hub, amd64 and arm64                               | GitHub Container Registry, amd64 and arm64                                               |
| Interface languages | English, French                                                                  | English, French                                           | English, Spanish, French, German, Brazilian Portuguese                                   |
| Mobile              | Mobile-first, installable (PWA), bottom bar, long press, pull to refresh         | Responsive                                                | Responsive, installable (PWA)                                                            |
| Theme               | Dark and light                                                                   | Theme catalogue, accent colour, density                   | —                                                                                        |

## Supported services

|                     | Hubarr                                                    | Prismarr                                               | StreamForge                                            |
| ------------------- | --------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Media servers       | Plex, Emby and Jellyfin (all at once), Tautulli, Tracearr | Emby (widget), Tautulli and Tracearr (read-only pages) | **One** of Jellyfin, Plex, Emby or Silo per install    |
| Libraries           | Radarr, Sonarr (several instances each)                   | Radarr, Sonarr (several instances each)                | Radarr, Sonarr (several instances), Lidarr, Readarr    |
| Indexers, subtitles | Prowlarr, Bazarr                                          | Prowlarr, Bazarr                                       | Prowlarr, Bazarr                                       |
| Torrent clients     | qBittorrent, Transmission, Deluge                         | qBittorrent, Transmission, Deluge                      | qBittorrent, Transmission                              |
| Usenet clients      | SABnzbd, NZBGet                                           | SABnzbd, NZBGet                                        | SABnzbd, NZBGet                                        |
| VPN                 | Gluetun                                                   | Gluetun                                                | —                                                      |
| Requests            | Seerr                                                     | Seerr                                                  | Seerr, Silo, or its own request system                 |
| Discovery           | TMDB                                                      | TMDB                                                   | TMDB or Seerr                                          |
| Storage, host       | TrueNAS (CPU, memory, network, ZFS pools)                 | —                                                      | Infinidisk, CPU, memory, GPU and disks of its own host |
| Other               | —                                                         | —                                                      | Kometa (webhooks and collections), Moonfin             |

## Features

|                                  | Hubarr                                                                                                 | Prismarr                                  | StreamForge                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Library browsing                 | Grid, list, table, filters, bulk actions, interactive release search                                   | Five view modes, quick add per instance   | Stats, queues, missing items, title pages, adding titles                                                        |
| Administration of the apps       | Radarr, Sonarr and Prowlarr settings pages (profiles, custom formats, indexers, clients, tasks, logs…) | —                                         | **Configure apps**: preview of each change and undo (Sonarr, Radarr, Prowlarr, Bazarr, clients, media server)   |
| Calendar                         | All instances, iCal feed                                                                               | All instances, deduplicated, iCal export  | Airing and release dates                                                                                        |
| Global search                    | Libraries (movies, shows, music, books, typo-tolerant) then TMDB (`Ctrl+K`)                            | Libraries, TMDB and people, typo-tolerant | Media server, every *arr instance, Seerr (`Ctrl+K`)                                                             |
| Dashboard                        | Widgets per account, **To do** list                                                                    | Fixed sections, each loading on its own   | Widgets per user and device                                                                                     |
| Playback activity and statistics | Streams, watching summaries, continue watching (Plex, Emby, Jellyfin, Tautulli, Tracearr)              | Tautulli and Tracearr pages, Emby widget  | Streams with controls, stats, heatmap, history per user, buffering diagnosis, "will it play?" per device        |
| Service monitoring               | Status, latency, uptime over 24 h / 7 d / 30 d                                                         | Live service health                       | Status, response time, uptime, storage forecast                                                                 |
| Stalled downloads                | Detected, with retry, removal and blocklist                                                            | —                                         | Automatic cleanup                                                                                               |
| Automatic import                 | Yes (Radarr, Sonarr)                                                                                   | —                                         | Yes (Radarr, Sonarr), with preview                                                                              |
| Library cleanup                  | Not watched, watched by everyone, orphan files                                                         | —                                         | Not watched, watched by everyone (Jellyfin), library health                                                     |
| Plex audio and subtitle choices  | Follow each user from one episode to the next                                                          | —                                         | —                                                                                                               |
| Automations                      | Scheduled tasks                                                                                        | —                                         | **Rules** ("if this, then that"), transcode and bandwidth alerts                                                |
| Notifications                    | ntfy, Discord, Pushover, signed webhook, browser push                                                  | —                                         | Discord, Slack, Telegram, ntfy, Pushover, Gotify, Pushbullet, e-mail, webhook (optionally signed), browser push |
| Activity log                     | Yes                                                                                                    | —                                         | Yes (180 days)                                                                                                  |

## Accounts and security

|                    | Hubarr                                                                           | Prismarr                                    | StreamForge                                                       |
| ------------------ | -------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| Accounts           | Local accounts, administrators and users                                         | Local accounts, admin-only pages            | Media server accounts, plus invited request-only accounts         |
| Access control     | None, read, request (Seerr) or write, per service and per Radarr/Sonarr instance | —                                           | Pages chosen for members; actions are admin-only                  |
| External sign-in   | Sign in with Plex, import of Plex users                                          | —                                           | Media server sign-in (Plex, Jellyfin, Emby, Silo), OpenID Connect |
| Two-factor sign-in | —                                                                                | —                                           | Yes (authenticator app)                                           |
| Secrets            | Kept on the server, never sent back to the browser; images proxied               | Kept in the database, stripped from exports | Kept on the server; encrypted backups; images proxied             |

## In short

- **Hubarr** suits you if you want to **drive** the whole stack from one place, phone included: several Radarr and Sonarr instances with their administration, every download client (Deluge and Gluetun included), Plex and Emby side by side, TrueNAS, and access set per service for each account.
- **Prismarr** suits you if you want a **straightforward dashboard** for the *arr stack and downloads, with a polished search and theme catalogue.
- **StreamForge** suits you if your stack revolves around **one media server**, Jellyfin in particular: streams and their control, detailed statistics, its own request system, Lidarr and Readarr, single sign-on and two-factor sign-in.

Hubarr does not support Jellyfin, Lidarr or Readarr, and offers neither single sign-on nor two-factor sign-in. If one of these matters to you, the other two projects are worth a look.
