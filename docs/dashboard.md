# Dashboard

The dashboard gathers signals from all your services on one screen. It lives at `/tableau-de-bord`, in the first tab of [**Home**](./first-start.md#home), and is the default home page (change it in **Settings → Display**).

## Header and indicators

The page title is the greeting, under the day and time (display time zone); administrators find **Edit the layout** next to it. On mobile, the bell and a global search field sit there too. Four indicators follow, each shown when its service is usable:

- **Current speed**: download and upload speed summed over the torrent clients, with the number of active torrents (administrators, read every 10 seconds) and, with Gluetun, the VPN state (**VPN · France**, or **VPN down**) pushed by the live stream every minute;
- **Queues**: Radarr and Sonarr downloads, and how many need attention (in orange);
- **Releases within 7 days**, with the day of the next one;
- **Now playing**, with transcodes and the activity source (Tautulli or Tracearr).

## To do

The **To do** block comes before everything else: one line per problem that needs you, with an icon in the colour of its state and a button to deal with it — imports blocked or in error in the queues (**Open the queue**), pending Seerr requests (**Review**), unreachable services (**Check**, administrators), monitored movies and episodes missing on each instance (**See missing**) and failing Prowlarr indexers (**Review**, enabled indexers only); these last two are refreshed every five minutes, and indexers right after an action in Prowlarr (disabling an indexer, a test…). When there is nothing to do, it says so. On mobile, the whole line leads to the action.

## Sections

| Section                                                                                                                                                                                                                                                 | Content                                                                                                                                                                                                                                                                                         | Requires             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| This week                                                                                                                                                                                                                                               | 7-day grid (movies and episodes), 3 titles per day then a link to the calendar                                                                                                                                                                                                                  | Radarr or Sonarr     |
| Queues                                                                                                                                                                                                                                                  | Radarr and Sonarr downloads of every instance, problems first, refreshed every 10 s (**Refresh the list** on demand); the title of a download in progress or waiting for import opens the instance's queue, any other title its page; each line offers **Refresh & scan** and **Manage import** | Radarr or Sonarr     |
| Downloaded per day                                                                                                                                                                                                                                      | Data downloaded per day over the last 30 days, with total and daily average (administrators)                                                                                                                                                                                                    | A download client    |
| Disk space                                                                                                                                                                                                                                              | Usage of the disks holding the Radarr and Sonarr root folders, alert above 90 % (administrators)                                                                                                                                                                                                | Radarr or Sonarr     |
| Pending requests                                                                                                                                                                                                                                        | The last 5 pending Seerr requests                                                                                                                                                                                                                                                               | Seerr                |
| Services health                                                                                                                                                                                                                                         | One chip per Radarr/Sonarr instance and per configured service, refreshed every 30 s                                                                                                                                                                                                            | —                    |
| Current activity                                                                                                                                                                                                                                        | Now playing and recently watched, refreshed every 10 s; a playback opens the same window as the Tracearr page (stream details, with **Stop playback** for administrators) or the Tautulli page (Plex metadata); **Open** leads to the page of that service                                      | Tautulli or Tracearr |
| Emby activity                                                                                                                                                                                                                                           | Current Emby playback                                                                                                                                                                                                                                                                           | Emby                 |
| Transmission                                                                                                                                                                                                                                            | Speeds, counters and active downloads                                                                                                                                                                                                                                                           | Transmission         |
| My watchlist                                                                                                                                                                                                                                            | The last 16 watchlist titles                                                                                                                                                                                                                                                                    | TMDB                 |
| Trending                                                                                                                                                                                                                                                | Trending titles of the week                                                                                                                                                                                                                                                                     | TMDB                 |
| Recently added                                                                                                                                                                                                                                          | The last 16 titles added to your libraries                                                                                                                                                                                                                                                      | Radarr or Sonarr     |
| Spotlight                                                                                                                                                                                                                                               | A random movie from your Radarr library (with a backdrop) or, failing that, a trending TMDB title, and the movie and TV show counters                                                                                                                                                           | —                    |
| Each section loads on its own: a slow or broken service never blocks the others, and a section whose service is not configured is not shown. Libraries are shared with the Movies and TV Shows pages, and expensive aggregates are kept for 45 seconds. |

## Statistics

Two sections for administrators sum up downloads and storage. Their figures are read again at most every 5 minutes.

- **Downloaded per day** adds up the size of the downloads finished each day (display time zone) over the last 30 days, from every configured client: qBittorrent, Transmission and Deluge (finished torrents), SABnzbd and NZBGet (successful history entries). Hover a day (or tap it on mobile) to see its date, the amount downloaded, the number of finished downloads and the split per client; on a computer, the arrow keys move from day to day. Hubarr stores nothing: the chart is built from what the clients still list, so a torrent or history entry removed from its client no longer counts. A client that does not answer is named and left out of the total.
- **Disk space** shows one bar per disk holding a Radarr or Sonarr root folder, with free and total space and the folders it holds. A disk seen by several instances is shown once, even when mounted at different paths in their containers (recognized by the same size and free space). A disk used at more than 90 % is flagged **Almost full**.

## Blocked imports

In the **Queues** section, each line has two buttons, for users with write access to the instance:

- **Refresh & scan** (circular arrow): Radarr or Sonarr reloads the movie or series information and scans its files on disk.
- **Manage import** (wrench icon, in orange on a line with a problem): opens the management window described below.

A download whose import is blocked, or that Radarr or Sonarr flag with a warning or an error, also shows the reason under its title. The management window offers:

- **Reason**: the messages given by Radarr or Sonarr.
- **Downloaded files**: the files of the download, as Radarr or Sonarr read them, with the reasons they refuse to import each one. For each file you can fix the **movie** (Radarr) or the **series, season and episodes** (Sonarr), searched in the instance's library, as well as the **quality**, the **languages** and the **release group**. Files that were recognized and not refused are ticked; tick the others yourself to import them anyway.
- **Import** sends the ticked files to Radarr or Sonarr (manual import, in the instance's import mode: a torrent still seeding is copied or hard-linked, not moved). The window follows the import to its end, then the download leaves the queue.
- **Remove from queue** takes the download out of the queue, optionally removing it from the download client too and adding the release to the blocklist.

The same buttons are on the lines of the **Queue** pages of [Radarr](./radarr#download-queue) and [Sonarr](./sonarr#download-queue).

The **Refresh the list** button (circular arrow) in the section header asks each instance to check its download clients again, then reloads the queues.

## Quick look

Clicking a poster opens a **quick look**: overview, genres, rating, library status, release dates, streaming providers and cast. The main button opens the title in Radarr or Sonarr when it is already there (exact instance), otherwise its Discover page; admins can also **add** it right away.

## Layout

Admins can **edit the layout**: drag a section by its handle (with the mouse or a finger) or use the Move up/down buttons to reorder, a switch to hide a section, then **Save**. The same setting is in **Settings → Display**. The header, the indicators and **To do** always stay on top. By default, the queues come first, next to **To do**, then this week, trending and downloaded per day; the spotlight is at the end.

## Notification center

The bell at the top of the side menu (on mobile, on the dashboard and the **More** page) keeps the latest 50 notifications, most recent first, with the number of unread ones on its badge. Torrent completions and errors only go there; other action results and errors also show a brief toast. Save confirmations ("Saved", "Profile updated"…) and launch confirmations ("Command started", "Recheck started", "Run finished" of a task…) are only a toast and are not kept in the center; a failed command is. Unread notifications are highlighted while the menu is open and marked as read when it closes. Each one can be removed, or the whole list cleared. The history is kept in the browser, per account, and shared between open tabs.

## Services card

The **Services** card at the bottom of the side menu sums up the services' state: how many respond, one segment per service (green: responds, red: unreachable) and the first incident. A click lists configured services only, one line per Radarr and Sonarr instance, with a link to **Settings → Services** for administrators. On mobile, the same card is on the **More** page.
