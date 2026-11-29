# Settings

The **Settings** page (`/admin/settings`, from the account menu or the bottom of the side menu) is for administrators only. It has eight tabs, each with its own address (`#section-services`, `#section-users`, `#section-display`…), handy as a bookmark. On mobile, the bottom bar has four tabs: **Services**, **Users**, **Interface** (display, languages) and **System** (scheduled tasks, backup, logs, about); a group tab lists its sections. The top bar names the open section ("Settings · Backup").

## External services

Services are grouped by category: media (TMDb, Radarr, Sonarr), indexers and requests (Prowlarr, Seerr), downloads (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun) and monitoring (Tautulli, Tracearr, Emby, Bazarr). Connected services come first, expanded.

The **External services** section shows how many services are connected next to its title, with a search field on the right. Services are grouped by family; each one shows its state as a dot (**Online**, **Unreachable**, **Not configured**…). For Radarr and Sonarr, each instance is a line: its colour mark, name and **Default** badge, URL, state (or the result of the last test), the enable switch, **Test**, **Edit** and a menu (set as default, delete); **+ Add a Radarr instance** sits below.

For each service:

- **URL** and **credentials** (API key, or username and password). A saved key or password is never shown again: leave the field empty to keep it, type a new value to replace it.
- **Test** checks the connection with the values you typed, even before saving. A failure tells you why: unreachable service, rejected credentials, access denied (403), wrong URL (404), service error, or host rejected by SABnzbd (`host_whitelist`).
- **Clear** (username and password of qBittorrent, Deluge, Transmission, NZBGet) explicitly empties the credential, useful when a proxy authenticates on the service's behalf.
- **Enabled** turns a service off without losing its configuration: Hubarr stops querying it and treats it as not configured.
- **Menu** shows or hides it in the side menu (for Radarr and Sonarr, it is set per instance: see below).
- **Remove** erases its whole configuration, secrets included.

`file://`, `gopher://`… URLs and link-local addresses (`169.254.x.x`, cloud metadata) are rejected. Addresses on your local network (`192.168.x.x`, `10.x.x.x`) are accepted.

### Service administration

The Prowlarr and Seerr cards have a **Settings** button next to **Save**; for Radarr and Sonarr, it is the cog icon next to each enabled instance's test button. It opens a page dedicated to the service's settings in Hubarr, with two rows of tabs: the **groups** (configuration, system…), then the group's **pages** (profiles, indexers, clients, notifications, general, status, tasks, logs, backups, updates…). Each page keeps its address and offers a **Back to settings** button. On mobile, the groups are in the bottom bar (a tap on a group lists its pages) and the top bar names the service and the page ("Sonarr · Tasks").

### Several Radarr or Sonarr instances

Radarr and Sonarr accept several instances (for example "Radarr" and "Radarr 4K"):

- the first instance becomes the **default instance**; you can pick another one;
- the **URL identifier** (slug), derived from the name, shows in addresses (`/medias/radarr-4k/films`): changing it breaks bookmarks;
- a **disabled** instance leaves the menu; disabling or deleting the last enabled instance hides the service;
- **In the menu** shows or hides one instance in the side menu (it replaces the service-wide **Menu** switch); the service leaves the menu when none of its instances is in it;
- each line shows the instance's state with its response time (**Online · 38 ms**), like the other services;
- the **default quality profile** is preselected for quick adds.
- the **colour mark** is picked from a palette of ten hues readable in both themes (or **Default**: the service colour for the first instance, then a rotating hue); it marks the instance in the side menu, instance pickers, the calendar and the add buttons, and is kept in backups.

## Service health

The **Services** card at the bottom of the side menu (the **More** page on mobile) sums up the configured services and lists every service and instance. An unreachable service or instance also gets a red dot in the side menu. Health is checked every minute; a service seen unreachable is not queried again for 10 seconds. The details of failed calls (status, network error code, duration) are on the [**Logs**](./troubleshooting.md#logs-page) page.

When a service does not answer, its page shows a banner with the reason; **Retry** checks again right away. The page of a service that is not configured leads to these settings, the page of a disabled service to the home page.

## Users

Accounts that can sign in to Hubarr, their role and their access to each service: see [Users and access](./users.md).

## Display

- **Home page**: dashboard, search (TMDb), movies, series, qBittorrent or last visited page. If the chosen page is unavailable, Hubarr opens the first configured service.
- **Toasts**: when disabled, only errors still show a toast; every message except save and launch confirmations is still recorded in the [notification center](./dashboard.md#notification-center).
- **Time zone**, **date and time formats**; the system time zone (`TZ`) by default.
- **Refresh rate** of qBittorrent, Deluge and Transmission, **live activity source** and **items per page**.
- **Side menu visibility** of each service and of the calendar; Discover (with Explorer and Watchlist) and the calendar are tabs of **Home**, hidden along with their entry.
- **Dashboard layout**: order (drag a section by its handle, or Move up/Move down buttons) and visible sections.

::: tip Refresh rate and real time
A torrent client's refresh rate drives the global watch on media pages: number of active downloads in the side menu and a notification in the [notification center](./dashboard.md#notification-center) when a download finishes (or fails), once across all tabs. `0` turns it off. Screens update through a real-time stream: Hubarr queries each service once per interval however many tabs are open, and falls back to periodic polling on its own when the stream is cut (proxy, network).
:::

**Reset** restores every preference and the dashboard layout to their defaults.

## Languages

Hubarr's interface language and TMDb metadata language, then the interface language of each connected service: Radarr (interface and movie info, per instance), Sonarr (interface, per instance), Prowlarr and Seerr. An unreachable service is flagged; the others are saved anyway.

## Scheduled tasks

Tasks that Hubarr runs on its own on the server, even when nobody has the app open. They are **disabled by default**. For each task, an administrator turns it on or off and picks its frequency (every 15 or 30 minutes, every hour, or every 2, 3, 6 or 12 hours); changes are saved at once. The card shows the last run and its outcome (with any unreachable instance), and the next planned run. **Run now** starts a run straight away, even while the task is disabled.

A task runs again one interval after its previous run, or after its settings are saved. When Hubarr restarts, the first run comes one full interval after startup.

| Task                                  | What it does                                                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sonarr imports blocked by a TBA title | Starts **Refresh & Scan** on the series of each download that Sonarr refuses to import because the episode title is still "TBA" (see [Sonarr](./sonarr.md#imports-blocked-by-a-tba-title)) |

## Backup

- **Export** downloads a JSON file with the preferences, the layout, side menu visibility, service URLs and usernames, and the Radarr/Sonarr instances. **No API key and no password** is included.
- **Import** reads such a file back (64 KB at most). Importing adds or updates, never deletes; an existing instance or service keeps its secrets, unless the file changes its scheme, host or port: its API key and password are then cleared, so that a tampered file cannot send them to another server. Type the keys and passwords again afterwards.

## Logs

The last log entries kept by Hubarr, to diagnose a service that does not answer: see [Logs page](./troubleshooting.md#logs-page). The former address `/admin/logs` leads to this section.

## About

Hubarr version, Node.js version, database location and size, server time, and links to the source code and to this documentation.
