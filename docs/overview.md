# Functional overview

This page describes **what Hubarr does**: who it is for, the concepts it handles, what each module offers and the rules that govern its use. For installation, see [Installation](./installation.md); for the internals, see [Technical architecture](./architecture.md).

## In one sentence

Hubarr is a **self-hosted web application** that brings together, behind a single interface and a single login, the tools of a home media stack: movie and TV show libraries, indexers, subtitles, download clients, requests, playback statistics and discovery of new titles.

## The problem it solves

A typical media stack runs a dozen services (Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, SABnzbd, Seerr, Tautulli…), each with its own interface, password, port and navigation. Following a movie "from request to playback" means jumping from one to the next, and most of these interfaces are awkward on a phone.

Hubarr replaces none of these services: it **drives** them through their APIs. It brings:

- **a single entry point**, one session, the same navigation everywhere;
- **a cross-service view**: dashboard, calendar, global search and service health aggregate every source;
- **a mobile-first interface**, installable as an app (PWA);
- **safer exposure**: the browser only talks to Hubarr, never directly to the services, whose addresses and keys stay on the server.

## Features at a glance

<!-- Même liste que la section « Features » de README.md : garder les deux à jour ensemble. -->

- **Libraries**: several Radarr and Sonarr instances, grid, list or table with filters and bulk actions, detail pages with files, history and interactive release search, quick add from any screen; a **Music** page for Lidarr (artists, albums, tracks, releases); a **Books** page for Chaptarr (books and audiobooks, authors, releases); full Radarr, Sonarr and Prowlarr administration, Bazarr subtitles. → [Radarr/Sonarr administration](./arr-administration.md), [Lidarr](./lidarr.md), [Chaptarr](./chaptarr.md)
- **Discover and search**: TMDB trends, collections and people with each title's state in your libraries, shared watchlist, calendar of every instance with an iCal feed, global search (`Ctrl+K`). → [Discover](./discover.md), [Calendar](./calendar.md)
- **Requests**: approve or decline Seerr requests and manage its users; a **Request** access level lets an account request movies and shows from discover. → [Seerr](./seerr.md)
- **Downloads**: one list for every torrent and Usenet client, detail sheets, bulk actions, speed limits, VPN status; stalled downloads detected, and downloads Radarr or Sonarr could not import imported automatically. → [Stalled downloads](./stalled-downloads.md), [Automatic import](./auto-import.md)
- **Activity and statistics**: one Activity page merging live streams and history from Plex, Emby, Jellyfin, Tautulli and Tracearr (a play seen by several of them counts once), filter by server, watching summaries (top viewers, titles, clients), continue watching and up next; audio and subtitle choices follow each Plex user from one episode to the next; alerts when streams transcode too much or use too much bandwidth. → [Activity](./activity.md), [Plex](./plex.md), [Automatic languages](./plex-languages.md), [Playback alerts](./playback-alerts.md)
- **Library maintenance**: cleanup suggestions (titles nobody watches, or that everyone has watched, sorted by the space they would free) and orphan files on disk. → [Cleanup](./cleanup.md), [Orphan files](./orphan-files.md)
- **Monitoring and notifications**: status, latency and uptime of every service, TrueNAS widgets, alerts through ntfy, Discord, Pushover, a signed webhook or browser push. → [Monitoring](./monitoring.md), [Notifications](./notifications.md)
- **Home page**: each account arranges its own widgets (releases, queues, requests, activity, throughput, shortcuts…) on a grid, under a **To do** list of what needs attention. → [Dashboard](./dashboard.md)
- **Users and access**: administrators and users, read, request or write access per service and per instance, sign in with Plex and import of Plex users, activity log. → [Users and access](./users.md)
- **Mobile and PWA**: mobile-first interface installable as an app, floating dock, long press to select, pull to refresh; dark and light themes, English, French, Spanish, German, Italian and European Portuguese. → [Mobile app](./mobile-app.md)

## Users and roles

| Role              | Who                         | What they can do                                                                                                                           |
| ----------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Administrator** | Created by the setup wizard | Everything: service configuration, settings, Radarr/Sonarr/Prowlarr/Bazarr/Seerr administration, download clients, additions and deletions |
| **User**          | Created by an administrator | The services the administrator opens to them, read-only, request (Seerr) or read and write, per service and per Radarr/Sonarr instance     |

Accounts and their access are managed in **Settings → Users** ([Users and access](./users.md)). Each account manages its **profile** (display name, e-mail, password, avatar) and its **display preferences**: the view the Radarr and Sonarr libraries and the book pages (Chaptarr, BookOrbit, Audiobookshelf, Audible) open on, the view and filter of the torrent list, the sort of the Downloads page, the **refresh rate** and the entries of the mobile **dock**. These preferences follow the account on every device.

The **refresh rate** sets how often the live data of every page is read again:

| Rate       | Speeds and queues | System (TrueNAS) | Now playing | Monitoring and health |
| ---------- | ----------------- | ---------------- | ----------- | --------------------- |
| **Eco**    | every 9 s         | every 30 s       | every 30 s  | every 90 s            |
| **Normal** | every 3 s         | every 10 s       | every 10 s  | every 30 s            |
| **Fast**   | every second      | every 2 s        | every 5 s   | every 15 s            |

These are the values of the main pages (the torrent list, the TrueNAS page, the Activity page, the Monitoring page): every refresh of a family follows the same rule (Eco: three times less often; Fast: down to the family's floor). Several tabs or accounts in **Fast** never make Hubarr call a service more than once per second for the same data. A tab hidden for more than 15 seconds stops reading anything until it is shown again.

## Key concepts

| Concept             | Definition                                                                                                                                                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Service**         | A third-party application driven by Hubarr (17 in total, see below). A service is _configured_ (URL and credentials saved), _enabled_ or not, and _shown in the menu_ or not.                                                            |
| **Instance**        | One installation of a service. Radarr, Sonarr and Lidarr accept **several instances** (for example "Movies" and "Movies 4K"); one is the _default_ instance. Each instance has a **slug** used in addresses (`/medias/movies-4k/films`). |
| **Library**         | All movies (Radarr) or shows (Sonarr) of an instance, with their state: monitored, downloaded, missing, below the quality cutoff.                                                                                                        |
| **Queue**           | Downloads in progress as seen by Radarr or Sonarr, with their issues (import blocked, failure).                                                                                                                                          |
| **Release**         | A downloadable version of a movie or episode, found by the indexers, that can be grabbed manually.                                                                                                                                       |
| **Indexer**         | A source of releases, managed by Prowlarr and synced to Radarr and Sonarr.                                                                                                                                                               |
| **Download client** | qBittorrent, Transmission, Deluge (torrent) or SABnzbd, NZBGet (Usenet).                                                                                                                                                                 |
| **Request**         | A movie or show request made in Seerr by a media server user, to approve or decline.                                                                                                                                                     |
| **Watchlist**       | A list of TMDB titles to keep in mind, shared by the install, with notes.                                                                                                                                                                |
| **Health**          | Whether each service and instance is reachable, checked continuously.                                                                                                                                                                    |

## Supported services

| Family            | Services                                                              | Role in Hubarr                                                           |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Libraries         | **Radarr**, **Sonarr** (multi-instance)                               | Movies and shows: browse, add, monitor, search, manage files, administer |
| Indexers          | **Prowlarr**                                                          | Indexers, manual search, applications, system                            |
| Subtitles         | **Bazarr**                                                            | Missing subtitles, manual and automatic search, history                  |
| Torrent downloads | **qBittorrent**, **Transmission**, **Deluge**, plus **Gluetun** (VPN) | List, details, bulk actions, add, limits, VPN status                     |
| Usenet downloads  | **SABnzbd**, **NZBGet**                                               | Queue, history, pause and resume, speed limit, add NZB                   |
| Requests          | **Seerr** (Jellyseerr / Overseerr)                                    | Requests, users, settings                                                |
| Activity          | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex**   | Active streams, history, statistics, charts                              |
| Metadata          | **TMDB**                                                              | Discover, details, trends, recommendations, watchlist                    |
| Infrastructure    | **TrueNAS**                                                           | CPU, memory, network and ZFS pools, monitoring                           |

## Modules

### Dashboard

Default home page. A banner (greeting, a featured title), counters, then independent sections: releases over the next 7 days, queues, pending requests, service health, playback activity, transfers, watchlist, trends, recently added. Each section loads on its own: a failing service does not prevent the others from showing. Each account arranges its own home page in widgets (position, size, visibility). Details: [Dashboard](./dashboard.md).

### Movies and shows

For each Radarr or Sonarr instance: filterable, sortable library (grid, list, table), detailed page (files, history, cast, episodes by season for shows), interactive release search, bulk actions (monitoring, quality profile, tags, deletion), extra pages (queue, history, missing, cutoff unmet, blocklist, collections, calendar). An administrator can add a title from any screen (quick add). Full Radarr and Sonarr administration (profiles, custom formats, indexers, clients, lists, notifications, naming, tasks, logs, backups…) is built in: see [Radarr/Sonarr administration](./arr-administration.md). For administrators, the **Cleanup** page suggests titles to remove: not watched for months, or watched by every chosen account, according to Plex and Tracearr, sorted by the space they would free (see [Cleanup suggestions](./cleanup.md)). The **Orphan files** page lists the files of the root folders that no application uses (untracked videos, videos missing from Plex or Emby, stray extras, empty folders), with import and media server refresh (see [Orphan files](./orphan-files.md)).

### Downloads

The **Downloads** page (`/telechargements`) gathers every client in one list, laid out like a client page: a statistics card at the top with download and upload speed, free space (with a gauge of the disk's capacity when Radarr or Sonarr see the download folder's disk), ratio, VPN and **Speed limit**, then filters by client (with counts; hidden when only one client is set up), state (including **Active**: something being sent or received) and category, all with counts, in a left panel on screens 1600 px wide and more or as chips otherwise, and a sort (active first, recently added, name, progress, size, speeds, finishing soonest), then a table (one card per item on mobile) with release name, state, client, progress, size, speeds, time left and date added (torrents and SABnzbd; NZBGet does not give it), a pause or resume button per line and, for a download grabbed by Radarr or Sonarr (torrent, or SABnzbd item), a button that opens the release page on its indexer in a new tab (Radarr and Sonarr's _Info URL_, also with **Read** access). The state filter and the sort start from the choices of your **profile** (torrent state filter, downloads sort). Clicking a torrent opens its sheet (files, trackers, peers, actions, deletion); on mobile, it first opens a full-screen detail: name, progress in large type with the state, speeds and time left, the linked movie or show (Radarr or Sonarr category), size, seeds and peers, ratio, category, date added and folder, with a bar at the bottom to pause or resume, force start (qBittorrent), open the full sheet and delete; **Add** (a floating button above the dock on mobile, with a choice of client when there are several) and **Speed limit** open the same windows as on the client page, for the filtered client or one picked from a menu (**Add** also covers SABnzbd and NZBGet: NZB links and `.nzb` files, with a category); a Usenet item opens its sheet (status, sizes, progress, speed, time left, failure reason) with **Delete**; when adding, the destination folder is proposed as in the client's web interface (its default folder, or the folder of the chosen category). **Pause all** and **Resume all** act on the filtered client, or on every client. Each client keeps its page, with one view for the three torrent clients and one for the two Usenet clients: counters by state, speeds, server-side paginated and filtered list, multi-select, bulk actions, detail sheet (files, trackers, peers), add by link or file, speed limits. A torrent linked to a movie or show links to its page. The VPN card (Gluetun) shows the public IP and forwarded port. On every page, the **Downloads** entry of the side menu shows the total download speed of all clients in green while something is downloading, pushed by the live stream (no extra requests).

### Indexers and subtitles

Prowlarr: indexer list with statistics, tests, bulk actions, manual search and grab, applications and settings. Bazarr: missing subtitles, search by provider, download, history.

### Requests

Seerr: request list with approve, decline, retry and delete; user management (permissions, quotas, import); service settings.

### Activity

One page for Tautulli, Tracearr, Emby, Jellyfin and Plex: active streams (quality, transcoding, bandwidth), history and statistics recomputed from every source, a play seen by several sources counted once, filter by server; then each application's own tabs (your watch progress, users, comparison, Tautulli's detailed statistics). See [Activity](./activity.md).

### Discover, calendar and search

- **Discover** (TMDB): themed sections, filters, details, collections, people, and for each title its state in your libraries. Shared **watchlist** with notes.
- **Calendar**: movie releases and episode air dates from every instance, month, week and list views, and an iCal feed to import into a calendar.
- **Global search** (`Ctrl+K`): your movie, TV show, music and book libraries first, typo-tolerant, with type, state and year filters, then TMDB, with search history.

### Settings

Administrator only: service connection and testing, Radarr/Sonarr instances, display preferences (home page, formats, time zone), dashboard layout, service languages, configuration export and import. Details: [Settings](./settings.md).

## Typical journeys

**Adding a requested movie.** A request arrives in Seerr → it shows in the dashboard's _Pending requests_ → the administrator approves it → Seerr hands it to Radarr → the download appears in the _queue_ and in the client view → once imported, the movie joins _Recently added_ and the library.

**Replacing a bad release.** Movie page → _Interactive search_ → pick a release (quality, size, indexer, score) → _Grab_ → follow it in the queue; the old release can be blocklisted.

**Diagnosing an outage.** The health icon turns orange → the menu names the unreachable service → its page shows a banner with the cause (timeout, credentials refused…) and a _Retry_ button; the connection test in settings gives the full diagnosis.

## Business rules

- **Setup**: until the first administrator exists, every page leads to the wizard. Once the account is created, it guides the administrator through connecting services and the first preferences, then its first steps close for good.
- **Login**: 5 failures in 15 minutes block login for that account and IP address until the window ends; after 10 attempts on one account from anywhere, each attempt waits a doubling delay, except from the addresses it recently signed in from. A session lasts 7 days after the last visit.
- **Password**: at least 8 characters. No e-mail reset: a command-line tool handles it and closes all of the account's sessions.
- **Secrets**: a saved API key or password is never sent back to the browser; a field left empty keeps the existing value.
- **Service addresses**: schemes other than `http`/`https` and link-local addresses (cloud metadata) are refused; local network addresses are accepted.
- **Unavailable services**: an unconfigured or disabled service disappears from the menu and its page points to settings; an unreachable service shows a banner without blocking the rest of the app.
- **Mutations**: any action that changes state (add, delete, approve…) requires a valid session and an anti-CSRF token.
- **Data**: Hubarr only stores its own configuration, accounts and the watchlist, plus a copy of the Plex, Tautulli and Tracearr play histories (365 days) so that only recent plays are asked for again. Libraries, queues and other histories stay in the services and are read (with a short cache) on each visit.

## Languages, theme and accessibility

The interface is available in **English**, **French**, **Spanish**, **German**, **Italian** and **European Portuguese**. Hubarr has a single theme, dark by default, with a light variant: **Settings → Display** (administrators) offers **Light**, **Dark** or **Auto** (follows the system), the light/dark button at the bottom of the side menu (the **More** page on mobile) switches between them, and the choice is remembered by each browser. Each service is marked by a small colour square next to its name. The interface uses Sora for headings and DM Sans for text and figures, with JetBrains Mono only for code (logs, paths), all served by Hubarr itself. The interface can be used with the keyboard and follows recommended contrast ratios.

## Origin

Hubarr is inspired by [Prismarr](https://github.com/Shoshuo/Prismarr), from which it reuses and adapts some elements. It is released under the AGPL-3.0-or-later license; see the repository's `NOTICE.md`.

How Hubarr differs from Prismarr and from StreamForge, another project of the same kind: see the [comparison](./comparison.md).
