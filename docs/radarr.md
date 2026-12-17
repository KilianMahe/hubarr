# Connect Radarr

Hubarr drives one or more [Radarr](https://radarr.video) instances (v4 or v5, API v3): movie library, movie pages, searches, download queue and tracking pages. These screens are for administrators only.

## Add the instance

1. In Radarr, copy the **API key** (_Settings → General → Security_).
2. In Hubarr, open **Settings → Services → Radarr** and click **Add an instance**.
3. Fill in a **name** ("Radarr", "Radarr 4K"…), the **URL** as Hubarr reaches it (for example `http://radarr:7878` when both containers share a Docker network) and the API key.
4. **Test** checks the connection; save.
5. Optional: choose the **default quality profile**, offered whenever you add a movie.

The instance URL identifier (slug) appears in addresses: `/medias/<slug>/films`. With several instances, each one has its own line under **Films** in the side menu, with its colour square. The side menu also shows how many movies each instance holds, refreshed every five minutes from the library cache (no extra call while the list is fresh).

::: tip Network access
Hubarr queries Radarr from its own container: `localhost` means Hubarr itself. Use the Docker service name or the host address. Addresses on your local network are accepted.
:::

## Library

On a computer, the **Movies** page header shows the Radarr logo, **Films** above the instance name, then the movie count, the library size, the Radarr version, the root folder (**+N** when there are several), its free space and **Up** (or **Unreachable**, in red); **Add**, a **⋮** menu (refresh all, RSS sync) and the instance settings sit on the right. On mobile, the title **Films** carries the movie count, with round buttons to search, change the view, open the **⋮** menu (which also holds **Selection mode**) and the settings. With several instances, the selector next to **Films** (a segmented control on mobile) switches instance on the same page. The page then shows the **download queue** (collapsible, refreshed every two seconds) and Radarr warnings (no active indexer, health issues, blocked imports). Each warning can be closed with its cross: it stays hidden on this device as long as its text does not change. The warnings are only shown with **Write** access to the instance.

- **Status chips** (all, monitored, downloaded, missing, unmonitored), with the counts Radarr provides; the missing count is orange, the selected chip is inverted. **Quality cutoff** and **Collections** close the row and open those pages of the instance. They follow the search field and **Filters** on a wide screen, and sit on their own row on smaller screens and on mobile, where you can scroll them.
- **Search and filters**: quality, genre, language and sort sit in a panel opened by **Filters** (its badge counts the active filters; it opens by itself when a filter is active). On mobile, the search field opens from the round search button next to the title, and the floating **Filter · Sort** button above the dock opens the filters (with the number of active filters). Each active filter shows as a chip under the toolbar (**Quality: Bluray-1080p**…), removed by its cross; **Clear all** removes them together. Criteria are kept in the page address: a bookmark brings back the same selection.
- **Missing language**: pick a language (your interface language comes first) to list the movies whose file lacks it; **Missing in** chooses **Neither audio nor subtitles** (the default: movies to replace or to subtitle), **Audio** or **Subtitles**. Hubarr reads the tracks Radarr found in each file: audio languages and embedded subtitles, plus the external subtitles (`.srt`) Bazarr knows about when it covers your only Radarr instance. Otherwise a note under the filters says external subtitles are not taken into account. Movies without a file, files Radarr has not analysed yet and, for an audio criterion, files whose audio language is not set are left out. The active filter shows as a chip (**Missing language: French (neither audio nor subtitles)**) and the filter actions apply to it. This filter is separate from **Language**, which is the release language announced by Radarr.
- **Views**: grid, poster wall, detailed list, table or shelves by status, picked from the icon buttons before **Selection mode** on a computer, or the **Display** button next to the title on mobile. The page opens on the view chosen in your **profile** (by default, grid on a computer and detailed list on mobile); a view picked from the menu only lasts for the current visit.
- **Posters**: large rounded posters (seven per row on a 1920 px screen, two on mobile), with the status badge in the top-left corner and the monitoring button in the top-right corner, then the title and the year; on mobile, the year is followed by the quality, or by **Missing** when there is no file. The quality also shows in the tooltip.
- **Bookmark** on a poster: monitor or unmonitor the movie without opening it.
- **Add**: search a movie by title. Each result offers **View** (its TMDB page, or its Hubarr page when the movie is already in Radarr) and **Add**, which opens the form: the movie at the top, then its settings in two groups, **Library** (root folder, quality profile) and **Monitoring** (automatic search). The result of the addition stays in view, with **View** to open the movie's page. **Back** returns to the results with your search kept; the cross closes the window. After adding, Hubarr follows Radarr's search for a minute. Before you type, the window suggests this week's trending movies (when TMDB is configured): a click searches the title and opens its form. The **Add** button of a TMDB page opened with **View** also leads to the form.
- **Selection mode**: edit (monitoring, profile, availability, root folder), tag, rename files or delete several movies at once. On desktop, Shift+click selects a range.
- **Filter actions**: refresh the filtered movies, or search the missing movies of the filter.
- **Refresh all** and **RSS sync**, followed until they finish.

### Download queue

The queue has its own tab, **Queue** (`/medias/<slug>/films/file-attente`); it also stays at the top of the library, collapsed. In the tab, a movie title opens its page, and **Refresh the list** asks Radarr to check its download clients again, then reloads the queue.

Each download shows its progress, its state (downloading, import pending, import blocked…) and Radarr's messages. Each line offers:

- **Release page** (arrow icon, also with **Read** access): opens the page of the release on its indexer, in a new tab, as Radarr shows it under _Info URL_; also on a blocked download. Absent when Radarr does not know it (manual release, indexer without a page, history cleared);
- **Refresh & scan**: Radarr reloads the movie's information and scans its files on disk;
- **Manage import** (wrench icon, in orange on a blocked import, warning or error): the same window as the dashboard, to fix the movie, quality and languages of each file before a manual import, or to remove the download (see [Blocked imports](./dashboard#blocked-imports));
- **force the download** of a delayed item, and **remove** it (also removing it from the download client, or adding it to the blocklist).

There is no action on the whole queue: each download is handled on its own line. When a movie leaves the queue, the library is updated.

## Movie page

Clicking a movie opens its **page**. A dark banner with a warm glow (the same in the light and dark themes, over the movie backdrop when there is one; a rounded card on a computer) holds the back button, the breadcrumb (**Films / ● instance / title**, on a computer), the poster (click it to see it full size, close it with the cross, a click or Escape), the status pill (downloaded, missing, not yet available, with monitoring, quality and size), the title, a line with runtime, certification, genres and links (IMDb, TMDB, Plex), the key figures (release date, ratings, quality, size): **Released** gives the theatrical release, or failing that the first digital or physical release; a movie not out yet shows **Expected** with the next announced date and its type (cinema, digital, physical), then the actions on a computer: **Search**, **Interactive search**, **Monitor**, and refresh as an icon. Tabs follow, under the banner, kept in the address (`?onglet=historique`…) and scrollable on mobile:

- **Overview**: overview and subtitles, the file (or, without one, why and what Radarr will do; its **Release** line links to the release page on the indexer, read from the movie's history), the last history events, the cast as avatar chips (photo or initials, character; **See all** beyond 12) and the suggestions;
- **Files**: technical details, extras, naming and file management;
- **History**: every event as a timeline (a dot coloured by event type, how long ago, then quality, indexer and download client in monospace, and the release), and the movie's blocklist;
- **Cast**: cast and crew;
- **Settings**: the edit form, alternative titles and deletion; hidden with **Read** access only.

On mobile, the poster and title share the banner, and a floating bar replaces the dock: **Search**, then interactive search and monitoring (filled when the movie is monitored) as rounded buttons, and refresh and edit (the **Settings** tab) in its **⋮** menu. In the **Overview** tab, the synopsis spans the page, then **File** and **History** side by side on a computer, then the cast as person cards. Its address, `/medias/<slug>/films/<id>`, can be shared or bookmarked; older `?open=<id>` addresses still lead there. Releases open in a panel, from the bottom on mobile.

- **Search**: Radarr queries its indexers; when nothing is grabbed, Hubarr queries the indexers directly and downloads the best release accepted by the profile.
- **Interactive search**: every release found (up to 90 seconds), most relevant first (accepted releases, then the ranking of Radarr itself: quality, custom format score, protocol, indexer priority, seeders), sortable by column (a third click on a header goes back to relevance), with the custom format score breakdown and rejection reasons; download the one you want.
- **Refresh and scan**, **monitor**, **remove from Radarr**, **delete the file** or **delete everything**.
- **Naming**: current name and the name Radarr expects, renamed in one click.
- **Edit**: monitoring, minimum availability, profile, path (with a browser of the Radarr server folders) and tags.
- **Manage files**: quality, languages and release group of each file.
- Cast and crew (bookmarking a person creates a Radarr import list that adds their movies), alternative titles, history and blocklist of the movie.
- **Recommendations** and **Similar** (when TMDB is configured): two rows of TMDB titles, with those already in a library marked. A movie you own opens its Hubarr page; another one opens its TMDB page, from which you can add it.

## Instance pages

On a computer, the tabs at the top of each page lead to the other pages. On mobile, a segmented control under the title gives access to **Movies**, **Missing**, **Queue** and **Server**; the latter gathers the history, the other pages and the instance commands (refresh all, RSS sync, search all missing). The floating **+** button adds a movie from any page of the instance.

| Page        | Content                                                                  |
| ----------- | ------------------------------------------------------------------------ |
| History     | Radarr events, filterable (grabbed, imported, failed, deleted, renamed)  |
| Blocklist   | Blocked releases, single or bulk removal                                 |
| Missing     | Monitored movies without a file; search one by one or all missing movies |
| Cutoff      | Movies below their profile cutoff; "Upgrade" starts a new search         |
| Collections | TMDb collections, monitoring, missing movies to add                      |
| System      | Version, health, disk space, download clients, indexers, recent logs     |

History and blocklist show the most recent entries first; clicking a header (date, movie, and for the blocklist source and indexer) sorts by that column, a second click reverses it, and the search field filters by movie title. Missing movies can be filtered by title, quality profile and state (released, in theatres, announced; a movie counts as released once out digitally or on disc, a movie only out in theatres stays in theatres), and sorted by release date, date added, title or year (newest release first by default); **Search all missing** always covers every missing movie of the instance. Cutoff can be filtered by title and quality profile, collections by title and state (monitored, unmonitored, with missing movies). These criteria stay in the page address.

Each page has its title and count on the left and its search field and actions on the right. History and blocklist are tables on a computer; on mobile they list one entry per line (movie and event or quality, then date and indexer, then the release), without scrolling sideways.

## Troubleshooting

- **"Unable to reach Radarr"**: the URL cannot be reached from the Hubarr container, or Radarr is stopped. The page banner gives the cause; **Retry** checks again.
- **Key rejected**: the connection test says so; copy the API key again.
- **Interactive search takes too long**: some indexers are slow; Hubarr gives up after 90 seconds and says so.
- **Large library**: the list is cached and refreshed in the background; a change made in Hubarr shows up at once, a change made in Radarr within a minute.

## Administration

The instance settings (quality, indexers, clients, naming, backups…) open from **Settings → Services → Radarr**, instance **Settings** icon: see [Radarr and Sonarr administration](./arr-administration.md).
