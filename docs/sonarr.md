# Connect Sonarr

Hubarr drives one or more [Sonarr](https://sonarr.tv) instances (v4, API v3): series library, series pages with seasons and episodes, searches, download queue and tracking pages. These screens are reserved for administrators.

## Add the instance

1. In Sonarr, copy the **API key** (_Settings → General → Security_).
2. In Hubarr, open **Settings → Services → Sonarr** and click **Add an instance**.
3. Enter a **name** ("Sonarr", "Anime"…), the **URL** as Hubarr reaches it (for example `http://sonarr:8989` when both containers share a Docker network) and the API key.
4. **Test** checks the connection; save.
5. Optional: pick the **default quality profile**, offered whenever you add a series.

The instance URL identifier (slug) appears in addresses: `/medias/<slug>/series`. With several instances, each one gets its own line under **Series** in the side menu, with its colour square. The side menu also shows how many series each instance holds, refreshed every five minutes from the library cache.

::: tip Network access
Hubarr calls Sonarr from its own container: `localhost` means Hubarr itself. Use the Docker service name or the host machine address.
:::

## Library

On a computer, the **Series** page header shows the Sonarr logo, **Series** above the instance name, then the series count, the library size, the Sonarr version, the root folder (**+N** when there are several), its free space and **Up** (or **Unreachable**, in red); **Add**, a **⋮** menu and the instance settings sit on the right. On mobile, the title **Series** carries the series count, with round buttons to search, change the view, open the **⋮** menu (which also holds **Selection mode**) and the settings; with several instances, the selector next to **Series** (a segmented control on mobile) switches instance on the same page. The page then shows the **download queue**, the **upcoming episodes** of the next 14 days (collapsible card) and Sonarr warnings (health issues, blocked imports). Each warning can be closed with its cross: it stays hidden on this device as long as its text does not change. The warnings are only shown with **Write** access to the instance.

- **Status chips** (all, monitored, continuing, ended, anime, unmonitored, missing episodes), with the counts Sonarr provides, the selected chip inverted; **Quality cutoff** closes the row and opens that page of the instance. They follow the search field and **Filters** on a wide screen, and sit on their own row on smaller screens and on mobile, where you can scroll them. On mobile, the search field opens from the round search button next to the title, and the floating **Filter · Sort** button above the dock opens the filters.
- **Search and filters**: genre, network and sort (including progress) sit in a panel opened by **Filters** (its badge counts the active filters). Each active filter shows as a removable chip under the toolbar, with **Clear all**. The criteria are kept in the page address.
- **Missing language**: pick a language (your interface language comes first) and **Missing in** (**Neither audio nor subtitles** by default, **Audio** or **Subtitles**) to list the series with at least one episode file lacking it; each series shows how many episodes are affected (**4 episodes affected**). Sonarr only gives episode files series by series, so Hubarr analyses them in the background, four series at a time, and keeps the result for an hour: the first time, a message says the analysis is running and the list fills in by itself. Embedded tracks come from Sonarr; external subtitles (`.srt`) come from Bazarr when it covers your only Sonarr instance, otherwise a note says they are not taken into account. Files Sonarr has not analysed yet and, for an audio criterion, files whose audio language is not set are left out.
- **Views**: grid, poster wall, detailed list, table or shelves (continuing, anime, ended, upcoming, unmonitored). A poster's dot shows its state: complete, up to date, missing episodes, upcoming or unmonitored; the bar shows episode progress. Posters are large and rounded (seven per row on a 1920 px screen, two on mobile), the progress bar on a soft rail. The icon buttons before **Selection mode** (the **Display** button next to the title on mobile) switch views. The page opens on the view chosen in your **profile** (by default, grid on a computer and detailed list on mobile); a view picked from the menu only lasts for the current visit.
- **Bookmark** on a poster: monitor or unmonitor the series without opening it.
- **Add**: search a series by title. Each result offers **View** (its TMDB page, or its Hubarr page when the series is already in Sonarr) and **Add**, which opens the form, in two groups: **Library** (root folder, quality profile, type: standard, daily, anime) and **Monitoring** (episodes to monitor, season folders, search for missing episodes, tags). The result of the addition stays in view, with **View** to open the series page. **Back** returns to the results with your search kept; the cross closes the window. Before you type, the window suggests this week's trending series (when TMDB is configured): a click searches the title and opens its form. The **Add** button of a TMDB page opened with **View** also leads to the form.
- **Selection mode**: edit (monitoring, profile, type, root folder, season folders), tag, rename files or delete several series at once. On desktop, Shift+click selects a range.
- **Filter actions**: refresh the filtered series, or search the missing episodes of the filtered series.
- **Refresh all** and **RSS sync**, tracked until they finish.

### Upcoming episodes

The **Upcoming** tab (`/medias/<slug>/series/prochains`) lists the episodes of the next 14 days, one block per day (today, tomorrow, then the date): series, episode, air time and state (available, missing if already aired, upcoming). An episode opens its series page.

### Download queue

The queue has its own tab, **Queue** (`/medias/<slug>/series/file-attente`); it also stays at the top of the library, collapsed. In the tab, a series name opens its page, and **Refresh the list** asks Sonarr to check its download clients again, then reloads the queue.

Each download shows the series and episode, its progress, its state and Sonarr's messages. Each line offers:

- **Release page** (arrow icon, also with **Read** access): opens the page of the release on its indexer, in a new tab, as Sonarr shows it under _Info URL_; also on a blocked download. Absent when Sonarr does not know it (manual release, indexer without a page, history cleared);
- **Refresh & scan**: Sonarr reloads the series information and scans its files on disk;
- **Manage import** (wrench icon, in orange on a blocked import, warning or error): the same window as the dashboard, to fix the series, season, episodes, quality and languages of each file before a manual import, or to remove the download with the options of your choice (see [Blocked imports](./dashboard#blocked-imports));
- **force the download** of a delayed item, and **remove** it (it is also removed from the download client).

There is no action on the whole queue: each download is handled on its own line.

### Imports blocked by a TBA title

Sonarr does not import a recently aired episode whose title is still "TBA" (or empty): the download stays in the queue until Sonarr's own _Refresh Series_ task, every 12 hours, fetches the real title. The scheduled task **Sonarr imports blocked by a TBA title** works around this wait: at each run, Hubarr looks through the queue of each enabled Sonarr instance and starts **Refresh & Scan** on the series of each download blocked for that reason; Sonarr then retries the import on its own. The task is **disabled by default**: an administrator turns it on and picks its frequency (every hour by default) under **Settings › Scheduled tasks** (see [Settings](./settings.md#scheduled-tasks)). It only acts when such a download exists, and records the refreshed series in the logs.

## Series page

Clicking a series opens its **page**, at `/medias/<slug>/series/<id>` (older `?open=<id>` addresses still lead there). A dark banner with a warm glow (the same in the light and dark themes, over the series backdrop when there is one; a rounded card on a computer) holds the back button, the breadcrumb (**Series / ● instance / title**, on a computer), the poster (click it to see it full size, close it with the cross, a click or Escape), the status pill (episodes present, monitoring), the title, a line with network, runtime, certification, genres and the Plex link, a line with airing status, anime and season count, the key figures (rating, seasons, size), then the actions on a computer: **Search missing**, **Monitor**, renaming, and refresh as an icon. Tabs follow, under the banner, kept in the address (`?onglet=historique`…) and scrollable on mobile: **Seasons** (overview, a summary card with downloaded episodes, size, missing count and a progress bar, then one card per season — **S1** badge, episode count, monitoring — with its episodes on 56 px rows whose **E12** badge takes the episode state colour, then suggestions), **Files** (file management for the whole series), **History** (a timeline: dot coloured by event type, episode, how long ago, quality and indexer in monospace, release), **Cast** (read from TMDB, shown only when TMDB is configured) and **Settings** (the edit form and deletion). With **Read** access only, the **Files** tab lists the files as text, without selection, saving or deletion, and the **Settings** tab is hidden. On mobile, a floating bar replaces the dock: **Search missing**, monitoring as a rounded button (filled when monitored), and refresh, renaming, files and edit in its **⋮** menu. Interactive search, renaming and a season's files or history open in a panel, from the bottom on mobile.

- **Search missing**: monitored episodes already aired without a file; a season missing entirely is searched as a pack.
- **Seasons and episodes**: the latest season is open, and within each season the latest episode comes first. Each season shows its episodes present and progress, with monitoring and search at hand; interactive search, file management, renaming and history are in its **⋮** menu. Each episode's number takes the colour of its status: downloaded (green), downloading or waiting for import, with its progress (in the Sonarr queue, accent colour), missing (orange), upcoming (blue), not monitored (grey). For each episode: monitoring (Shift+click for a range), quality, score, search, interactive search and file deletion. Clicking an episode's title opens its **details**: air date, status, overview and, when downloaded, the file's full path (with a copy button), quality, video, audio, languages, subtitles, size, release group, custom formats, date added and **Release**, a link to the release page on the indexer (read from the episode's history).
- **Interactive search** for an episode or a season: releases most relevant first (accepted ones, then the ranking of Sonarr itself), sortable by column, with the season or episodes they cover and the TVDB numbering when it differs.
- **Rename files**: current and new names, to tick.
- **Manage files**: season and episode (reassign a file), quality, languages, group, release type and indexer flags, editable row by row or for a selection; on mobile, each file is a card with its fields under their column names.
- **Edit**: monitoring, new seasons, season folders, profile, type, path (with a browser of the Sonarr server folders) and tags.
- **Change series match** (**Settings** tab): when Sonarr matched the series to the wrong TheTVDB entry, see [Series matched to the wrong entry](#series-matched-to-the-wrong-entry).
- **History**, **refresh and scan**, **delete** (with or without files).
- **Recommendations** and **Similar** (when TMDB is configured): two rows of TMDB series, with those already in a library marked. A series you own opens its Hubarr page; another one opens its TMDB page, from which you can add it.

### Series matched to the wrong entry

Sonarr cannot change the TheTVDB entry of a series once it is added. **Change series match**, in the **Settings** tab of the series page, does it for you: find the right series by title, or with `tvdb:` followed by its TheTVDB number, click **Choose**, then confirm after comparing the current and new entries.

- Hubarr removes the current entry from Sonarr **without its files**, adds the new one on the same folder, then has Sonarr scan the files. The quality profile, series type, season monitoring, season folders and tags are kept, and no episode search is started.
- Sonarr loses the history of the previous entry and the monitoring set episode by episode.
- The new entry is checked before anything is removed: an entry that cannot be found, or that is already in Sonarr, changes nothing. If Sonarr then refuses to add it, Hubarr puts the previous entry back; if that fails too, the message gives the folder and the TheTVDB number to add the series again by hand.
- Files are matched to episodes by their season and episode numbers. If the numbering of the two entries differs, check the episodes before renaming files or searching for missing ones.

If the entry is right in Sonarr but wrong in Plex, Emby or Jellyfin, correct it in that server instead.

## Instance pages

On the Missing page, **Episodes** lists one episode per line, the latest aired first, and **By series** groups them by series, with the number of missing episodes and the seasons concerned. This view has the display modes of the Series page (grid, poster wall, detailed list, table; it opens on the one chosen in your **profile**, the grid in place of shelves) and its pagination, above and below the list. Click a series to see its missing episodes: under its line in the detailed list, in a window in the other modes. The search field filters both views by series title. In **By series**, the chips under the search field keep only the series missing **1 episode**, **2 to 5**, **6 to 20** or **21 or more**, and **Sort** orders them by latest missing episode aired (default), newest or oldest series (date of the first episode), most recently added to Sonarr, or title. The magnifier of a series searches everything it is missing (a season missing entirely is searched as a pack), the one of an episode searches that episode alone. The choice between **Episodes** and **By series** is remembered on the device.

On a computer, the tabs at the top of each page lead to the other pages. On mobile, a segmented control under the title gives access to **Series**, **Upcoming**, **Queue** and **Server** (missing, history, other pages and instance commands), and the floating **+** button adds a series.

| Page      | Content                                                                                       |
| --------- | --------------------------------------------------------------------------------------------- |
| History   | Sonarr events (grabbed, imported, deleted, renamed, failed)                                   |
| Blocklist | Blocked releases, single or bulk removal                                                      |
| Missing   | Monitored episodes without a file, by episode or by series; search one, a whole series or all |
| Cutoff    | Episodes below their profile's quality cutoff, with the series poster and the current quality |
| System    | Version, health, disk space, download clients, indexers, recent logs                          |

History and blocklist show the most recent entries first; clicking a header (date, series, and for the blocklist source) sorts by that column, a second click reverses it, and the search field filters by series title. Cutoff can be filtered by series title and quality profile. These criteria stay in the page address.

Each page has its title and count on the left and its search field and actions on the right. Missing and cutoff list one episode per line in a rounded card (poster, series, then episode code, title, air date and quality). History and blocklist are tables on a computer and one entry per line on mobile, without scrolling sideways.

## Troubleshooting

- **"Unable to reach Sonarr"**: the URL cannot be reached from the Hubarr container, or Sonarr is stopped. The page banner gives the cause; **Retry** runs the check again.
- **Add refused**: Sonarr's message is shown as is (series already added, folder not found…).
- **Import impossible**: **Manage import** lists Sonarr's reasons for each file (episode not recognised, file already present…); fix the series, season or episodes of the file, or rename it, and import again.
- **Large library**: the list is cached and refreshed in the background; a change made in Hubarr shows up immediately, a change made in Sonarr within a minute.

## Administration

The instance settings (quality, indexers, clients, naming, backups…) open from **Settings → Services → Sonarr**, instance **Settings** icon: see [Radarr and Sonarr administration](./arr-administration.md).
