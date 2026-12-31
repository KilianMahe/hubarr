# Settings

The **Settings** page (`/admin/settings`, from the account menu or the bottom of the side menu) is for administrators only. Its sections are sorted into six groups, and each section has its own address, handy as a bookmark:

| Group             | Sections                                                                                                                                                                                                                                                                 | Address                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Services**      | [External services](#external-services)                                                                                                                                                                                                                                  | `/admin/settings/services`                                                                                                                              |
| **Users**         | [Users](#users)                                                                                                                                                                                                                                                          | `/admin/settings/users`                                                                                                                                 |
| **Interface**     | [Display](#display), [Languages](#languages)                                                                                                                                                                                                                             | `/admin/settings/interface/display`, `…/interface/languages`                                                                                            |
| **Automation**    | [Tasks](#scheduled-tasks), [Stalled downloads](#stalled-downloads), [Playback alerts](#playback-alerts), [Cleanup](#cleanup), [Orphan files](#orphan-files), [Automatic languages](#automatic-languages), [Monitoring](#monitoring), [GitHub releases](#github-releases) | `/admin/settings/automation/tasks`, `…/stalled`, `…/playback-alerts`, `…/cleanup`, `…/orphans`, `…/plex-languages`, `…/monitoring`, `…/github-releases` |
| **Notifications** | [Notifications](#notifications)                                                                                                                                                                                                                                          | `/admin/settings/notifications`                                                                                                                         |
| **System**        | [Backup](#backup), [Activity log](#activity-log), [Logs](#logs)                                                                                                                                                                                                          | `/admin/settings/system/backup`, `…/audit`, `…/logs`                                                                                                    |

On a computer, the six groups are tabs under the page title, and a group with several sections shows them as chips under the tabs; `/admin/settings` opens **External services**. Content is at most 1000 px wide, settings show as rows (title and help on the left, control on the right). On mobile, `/admin/settings` lists the sections in cards grouped by family; each one opens as a page whose title names it and whose subtitle names its group, with a back button to the list. Former addresses (`/admin/settings#section-users`…) still lead to their section.

**Search settings** finds a setting by its name or its help text, in the interface language, ignoring case and accents: the field sits on the right of the title on a computer, and above the list of sections on mobile. Results are grouped by section, the best matches first, and include sections and services by name; settings of a service that is not configured are left out. Use the arrow keys and **Enter**, or click a result: its section opens, the page scrolls to the setting, outlines it for a moment and puts the cursor on it. **Escape** closes the list, then clears the field.

## External services

Services are grouped by category: media (TMDb, Radarr, Sonarr, Lidarr, Chaptarr, Audible, BookOrbit, Audiobookshelf), indexers and requests (Prowlarr, Seerr), downloads (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun), monitoring (Tautulli, Tracearr, Emby, Jellyfin, Plex, Bazarr) and infrastructure (TrueNAS, Glances, gpu-dashboard). Connected services come first, expanded.

The **External services** section shows how many services are connected next to its title, with a search field on the right. Services are grouped by family, one card per family, each service a line you can expand (chevron); each one shows its state as a dot (**Online**, **Unreachable**, **Not configured**…). For Radarr and Sonarr, each instance is a line: its colour mark, name and **Default** badge, URL, state (or the result of the last test), **In the menu**, the enable switch, **Test**, **Edit** and a menu (set as default, delete); on mobile, **In the menu** is a switch next to **Edit**, and enabling the instance moves to its menu. **+ Add a Radarr instance** sits below.

For each service:

- **URL** and **credentials** (API key, or username and password). A saved key or password is never shown again: leave the field empty to keep it, type a new value to replace it.
- **Test** checks the connection with the values you typed, even before saving. A failure tells you why: unreachable service, rejected credentials, access denied (403), wrong URL (404), service error, or host rejected by SABnzbd (`host_whitelist`).
- **Clear** (username and password of qBittorrent, Deluge, Transmission, NZBGet) explicitly empties the credential, useful when a proxy authenticates on the service's behalf.
- **Enabled** turns a service off without losing its configuration: Hubarr stops querying it and treats it as not configured.
- **Menu** shows or hides it in the side menu (for Radarr and Sonarr, it is set per instance: see below).
- **Remove** erases its whole configuration, secrets included.

The **Audiobooks** card, right after Audible, is not a service: it sets up Hubarr's own audiobook chain (Prowlarr tag, download client, categories, languages), described in [Audible](./audible.md#audiobooks-chain).

`file://`, `gopher://`… URLs and link-local addresses (`169.254.x.x`, cloud metadata) are rejected. Addresses on your local network (`192.168.x.x`, `10.x.x.x`) are accepted.

### Service administration

The Prowlarr and Seerr cards have a **Settings** button next to **Save**; for Radarr and Sonarr, it is the cog icon next to each enabled instance's test button. It opens a page dedicated to the service's settings in Hubarr, with two rows of tabs: the **groups** (configuration, system…), then the group's **pages** (profiles, indexers, clients, notifications, general, status, tasks, logs, backups, updates…). Each page keeps its address and offers a **Back to settings** button. On mobile, the groups are the tabs under the title (a tap on a group lists its pages) and the title names the service and the page ("Sonarr · Tasks").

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

For administrators, the **Services** entry of the side menu (the **More** page on mobile) counts the configured services that respond and opens the [**Monitoring**](./monitoring.md) page. An unreachable service or instance also gets a red dot in the side menu. Health is checked every minute; a service seen unreachable is not queried again for 10 seconds. The details of failed calls (status, network error code, duration) are on the [**Logs**](./troubleshooting.md#logs-page) page.

When a service does not answer, its page shows a banner with the reason; **Retry** checks again right away. The page of a service that is not configured leads to these settings, the page of a disabled service to the home page.

## Users

Accounts that can sign in to Hubarr, their role and their access to each service: see [Users and access](./users.md).

## Display

On a computer, preferences are grouped in cards (**General**, **Date and time**, **Live data**), with short choices as segmented controls, long lists as drop-downs and on/off settings as switches; date and time formats show a preview (**Preview: 21/04/2026**). On mobile, they are fields in a **Preferences** card. Every change on this page is saved and applied right away, without a save button (**Saved** shows next to the title); if saving fails, the previous value comes back.

- **Theme**: **Light**, **Dark** or **Auto**, specific to this browser. **Auto** follows your system's light or dark setting, and switches when it changes. The light/dark button of the side menu forces the opposite of the theme shown.
- **Home page**: dashboard, search (TMDb), movies, series, qBittorrent or last visited page. If the chosen page is unavailable, Hubarr opens the first configured service.
- **Toasts**: when disabled, only errors still show a toast; confirmations of your actions then go to the [notification center](./dashboard.md#notification-center).
- **Time zone**, **date and time formats**; the system time zone (`TZ`) by default.
- **Refresh rate** of qBittorrent, Transmission and Deluge (shown only for the configured clients), **live activity source** and **items per page**.
- **Subtitle badges in libraries**: the Bazarr badge ("Missing n", "Subtitles") on Radarr and Sonarr posters; detail pages always show the languages ([Bazarr](./bazarr.md#subtitles-on-detail-pages)).
- **Side menu**: on a computer, one ticked chip per service and for the calendar, grouped by family, with the number of visible entries, **Hide all** and **Show all**, and a **Menu preview** that strikes through the entries you untick; on mobile, one line per service named after its menu entry (**Films** · Radarr), a service that is not enabled greyed out; Discover (with Explorer and Watchlist) and the calendar are tabs of **Home**, hidden along with their entry. Below it, **In the dock** sets the entries of your own mobile dock (a preference of your account, also in your profile: see [First start](./first-start.md#on-mobile)).
- **Default home layout**: order (drag a section by its handle, or Move up/Move down buttons) and visible sections, for accounts that have not arranged their own home page ([layout](./dashboard.md#layout-widgets)).

::: tip Refresh rate and real time
A torrent client's refresh rate drives the global watch on media pages: number of active downloads in the side menu and a notification in the [notification center](./dashboard.md#notification-center) when a download finishes (or fails), once across all tabs. `0` turns it off. Screens update through a real-time stream: Hubarr queries each service once per interval however many tabs are open, and falls back to periodic polling on its own when the stream is cut (proxy, network).
:::

**Reset** restores every preference and the dashboard layout to their defaults.

## Languages

Hubarr's interface language and TMDb metadata language, then the interface language of each connected service: Radarr (interface and movie info, per instance), Sonarr (interface, per instance), Prowlarr and Seerr. Hubarr's own languages are listed by their native name; the services' languages are named in the interface language, whatever the service. An unreachable service is flagged; the others are saved anyway.

## Scheduled tasks

Tasks that Hubarr runs on its own on the server, even when nobody has the app open. They are **disabled by default**, except **Audiobook import**, **Audiobook search** and **GitHub releases**. For each task, an administrator turns it on or off and picks its **schedule**: **At a regular interval** (every 15 or 30 minutes, every hour, or every 2, 3, 6, 12 or 24 hours) **Every day at a set time** (hour and minute) or **Every week** (day of the week, hour and minute); changes are saved at once. The card shows the last run and its outcome (with any unreachable instance), and the next planned run. **Run now** starts a run straight away, even while the task is disabled.

A task at a regular interval runs again one interval after its previous run, or after its settings are saved; when Hubarr restarts, its first run comes one full interval after startup. A daily task runs every day at the chosen time, in the server's local time (the container's `TZ`), daylight saving changes included (a time skipped when clocks go forward runs one hour later); when Hubarr restarts, it waits for the next occurrence of that time, without catching up on a missed run. A weekly task follows the same rules, once a week on the chosen day. Every task runs at a regular interval by default, except **Metadata of recent Plex additions**, every day at midnight, and **Plex episodes still TBA**, every Monday at 03:00. **Audiobook import** runs every 15 minutes by default, **Audiobook search** every hour, and **GitHub releases** every day at 09:00.

| Task                                  | What it does                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sonarr imports blocked by a TBA title | Starts **Refresh & Scan** on the series of each download that Sonarr refuses to import because the episode title is still "TBA" (see [Sonarr](./sonarr.md#imports-blocked-by-a-tba-title))                                                                                                                                                      |
| Radarr and Sonarr automatic import    | Imports completed downloads that Radarr or Sonarr could not import, when the match is certain, on the instances ticked in the task (see [Automatic import](./auto-import.md))                                                                                                                                                                   |
| Cleanup suggestions                   | Lists the titles not watched for a long time, or watched by every chosen account, on the Cleanup page; deletes nothing (see [Cleanup suggestions](./cleanup.md))                                                                                                                                                                                |
| Orphan files                          | Lists the files of the Radarr and Sonarr root folders that no application uses, on the Orphan files page; deletes nothing (see [Orphan files](./orphan-files.md))                                                                                                                                                                               |
| Metadata of recent Plex additions     | Refreshes the metadata of every movie and episode added to Plex since the last successful run, to fix items added with a "TBA" title or a missing summary (see [Plex](./plex.md#metadata-of-recent-additions))                                                                                                                                  |
| Plex episodes still TBA               | Refreshes the metadata of every episode of the Plex TV libraries whose title is still "TBA" or "TBD", whatever its air date (see [Plex](./plex.md#episodes-still-tba))                                                                                                                                                                          |
| Audiobook import                      | Imports into BookOrbit the books downloaded by the Audiobooks chain once their download is finished; while it is on, the downloads in progress are also checked every 2 minutes; a failed import is not retried (see [Audible](./audible.md#automatic-import))                                                                                  |
| Audiobook search                      | Searches the monitored Audible books that are released and missing, and sends the best version to the download client (no rejection, score of at least 60); without one, tries again after 6 hours, 24 hours, then daily for 30 days; also runs after each Audible check, up to 10 books per run (see [Audible](./audible.md#automatic-search)) |
| GitHub releases                       | Reads the latest release of each followed GitHub repository and sends the **New GitHub release** notification for each new one (see [GitHub releases](#github-releases))                                                                                                                                                                        |

## Notifications

Sending Hubarr events to channels (ntfy, Discord, Pushover, signed webhook): each channel with its settings, events and their priority, a test message per channel, the public address used for links, and the history. See [Notifications](./notifications.md).

## Stalled downloads

Delay before a download that no longer progresses is reported in **To do**, and optional automatic replacement (remove, blocklist and search again). See [Stalled downloads](./stalled-downloads.md).

## Playback alerts

Rules on the streams in progress (too many simultaneous transcodes, total bandwidth exceeded, 4K file transcoded), their limits and the latest reading, with **Check now**. See [Playback alerts](./playback-alerts.md).

## Cleanup

Rules of the cleanup suggestions (not watched for N months, watched by every chosen account), protected tags, spared Seerr requests and excluded titles, used by the Cleanup page. See [Cleanup suggestions](./cleanup.md).

## Orphan files

Path mappings between the media servers (Plex, Emby, Jellyfin) and Radarr/Sonarr, detected when none is set, and ignored paths, used by the Orphan files page. See [Orphan files](./orphan-files.md).

## Automatic languages

Carries the audio track and subtitles a Plex user picks on an episode over to the other episodes of the series: range, subtitles, new episodes, notification, users included, and the latest changes. See [Automatic languages](./plex-languages.md).

## Monitoring

Check interval, delay before the **Service unreachable** notification and update checks on GitHub, used by the [Monitoring](./monitoring.md) page; its tune button leads here. See [Monitoring settings](./monitoring.md#settings).

## GitHub releases

Follows public GitHub repositories and sends a notification when one of them publishes a new release. Only administrators see this section.

- **Followed repositories**: type `owner/repo` or the address of the repository on GitHub, then **Follow** (50 repositories at most). Hubarr checks that the repository exists and records its current latest release without sending anything: only the releases published after it are notified. Each row shows the latest release (link to its page on GitHub) with its publication date, the date of the last check and, in red, the error of a failed check (repository not found, request limit reached, token refused, GitHub unreachable); the release already known is kept until the next check. The switch pauses a repository, the bin button stops following it.
- **Check**: the **GitHub releases** [scheduled task](#scheduled-tasks) reads the latest release of every active repository, every day at 09:00 by default. **Check now** runs it at once. Only published releases count (GitHub `releases/latest`): pre-releases and drafts are ignored, and a release that goes back to an older one (latest release deleted) is not notified.
- **Notification**: each new release sends the **New GitHub release** event to the [notification channels](./notifications.md) that tick it (ntfy, Discord, Pushover, webhook) and to the browsers of administrators subscribed to it. The title gives the repository and the tag, and a click opens the release on GitHub. A banner warns while no channel receives the event; **Send a test** sends an example.
- **GitHub token**: optional. Without a token, GitHub allows 60 requests per hour and per address, enough for a few dozen repositories; a fine-grained personal access token with no permission (public repositories only) raises the limit to 5,000. The token is never shown again; **Remove the token** deletes it.

## Backup

- **Export** downloads a JSON file with the preferences, the layout, side menu visibility, service URLs and usernames, and the Radarr/Sonarr instances. **No API key and no password** is included.
- **Import** reads such a file back (64 KB at most). Importing adds or updates, never deletes; an existing instance or service keeps its secrets, unless the file changes its scheme, host or port: its API key and password are then cleared, so that a tampered file cannot send them to another server. Type the keys and passwords again afterwards.

## Activity log

Who did what in Hubarr, for administrators. Every change made through Hubarr is recorded once it is done or refused: sign-ins (including failed attempts, with the e-mail address typed), sign-outs, movies and series added, edited or deleted, deleted files, manual searches, grabbed releases, manual imports, queue removals, actions on torrents and Usenet downloads, Seerr requests, approvals and refusals, stalled download actions, and changes to settings, instances and accounts. Hubarr's own automatic actions (a stalled download replaced automatically) appear under **Hubarr (automatic)**. Any other change shows as **Other action**, with the request it came from. Viewing pages, testing a connection and arranging the home page are not recorded.

Each entry shows the date, the account and its role, the action, its target (movie or series title, account, instance), the service and instance, the result (**Succeeded** or **Failed**, with the error code), the IP address and a few details. Only fields known to be harmless are kept (for example, which fields of an account were changed, never their values): passwords, API keys and request bodies are never recorded.

- **Filters**: account (or Hubarr, or anonymous attempts), action, service, result, period (24 hours, 7 or 30 days) and a search in the target, account, instance and IP address. **Download (.csv)** exports the filtered entries (up to 50,000).
- **Keep for**: 7, 30, 90 (default), 180 or 365 days. Older entries are deleted every day, and right away when the duration is shortened.

Every account sees its own recent actions in its **profile** (**My recent actions**).

## Logs

The last log entries kept by Hubarr, to diagnose a service that does not answer: see [Logs page](./troubleshooting.md#logs-page). The former address `/admin/logs` leads to this section.
