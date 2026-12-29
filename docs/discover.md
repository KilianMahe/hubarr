# Discover and watchlist

Discover (`/decouverte`, the **Discover** tab of [**Home**](./first-start.md#home)) browses the [TMDB](https://www.themoviedb.org/) catalog and shows, on every poster, whether the title is already in one of your libraries: a dot and a label at the bottom of the poster (in library, missing, announced, in theatres, partial, not monitored, or **Not in library**). Under the poster come the title, then the year and the TMDB rating.

## Configure TMDB

1. Create a free API key on [themoviedb.org](https://www.themoviedb.org/settings/api).
2. In Hubarr, open **Settings → Services → TMDb**, paste the key, **Test**, then save.
3. The language of titles and overviews is set in **Settings → Languages**.

## Home and search

Under the search field, four chips split the Discover home; only the rows of the chip shown are loaded. The chip is kept in the address (`/decouverte?onglet=tendances`), so it can be bookmarked and survives a reload. Without one, **For you** opens, or **Trending** when For you has nothing to show yet.

- **For you**:
  - **Recommended for you**, first: TMDB recommendations of the last 20 titles you watched, on every source linked to your account: Tracearr (see [Tracearr](./tracearr.md#watched)), and Plex, Emby or Jellyfin when you can open your **My Plex / My Emby / My Jellyfin** tab. A series counts once, however many episodes you watched. Titles recommended by several of them come first, then the most popular ones; titles you have already watched are left out, those in a library stay, marked, since owning a title does not mean having watched it. Hovering a poster says why it is offered (**Because you watched …**). The row shows the first 20; **View all** opens the [Recommended for you](#recommended-for-you) page. The list is computed when you open it and kept 3 hours for your account; the library state of each title is always current. The same list is the **Recommended for you** widget of the [dashboard](./dashboard.md#extra-widgets).
  - **From your library**: recommendations based on your latest additions.
  - **For “folder”**: one row per root folder of your Radarr and Sonarr instances, for example **For “Kids”**, subtitled with the instance (“Movies folder”). Folders with the same name in Radarr, or in Sonarr, share one row, subtitled with every instance concerned. It gathers the TMDB recommendations of the titles last added to that folder (up to 20), ranks first those recommended by several of them, and leaves out titles already in a library. The rows are computed in the background and refreshed every 6 hours; a title you add disappears from them at once.
  - **Recently viewed** (kept in the browser).
- **Trending**: the **#1 trending this week** in a compact block (poster, title, type, year, rating, overview), with **Add to [instance]**: the arrow next to it lists your Radarr (or Sonarr) instances, the default one marked, and the add window opens on the instance picked; **Add to watchlist** sits next to it. Then trending this week, popular movies and TV shows, upcoming theatrical releases, TV shows currently airing.
- **Top rated**: top-rated movies and TV shows.
- **By year**: **Popular in [year]**, the most popular movies or TV shows of a year, chosen in the row's selector (current year by default), with titles already in a library marked.

Each poster shows its library state; a title requested in Seerr and not yet in a library reads **Requested** (Seerr requests are read at most once a minute, and at once after an action on Seerr from Hubarr). **See all**, at the end of a Trending or Top rated row, opens the whole TMDB list as a grid (`/decouverte/section/popular-movies`…), with **Load more**.

While you search, the results replace the chips.

On a computer, posters line up on the same grid everywhere in Discover (eight per row on a 1920 px screen, six at 1440 px); a row that has **See all →** stops at one line, the rest being on its page. On mobile, rows scroll sideways to the edges of the screen. Rows have no scroll bar: arrows at their edges move them, on a computer as on mobile, and each arrow disappears at the end of the row; on a touch screen, a row can also be swiped.

- **Search** (press `/`) ranks results by relevance: exact title, title starting with the query, popularity; a typed year ("dune 1984") picks the right version. It fixes typos ("interstelar" → _Interstellar_) and offers "Did you mean…" when little is found; **Search instead** goes back to the exact query. A well-known person comes first when you type their name.
- Filters: type (all, movies, TV shows or **Anime**), genre, minimum rating and sort, next to the search field; on mobile, the filter button opens them in a bottom sheet, with a badge counting the active ones. Without text, filters browse the catalog ("Load more").
- **Hide what I have** is not a search filter: it keeps the current view (home chip or results) and only removes the titles already in a library.

## Title page

A poster opens the title page: overview, cast, crew, seasons, streaming providers, rating, reviews, gallery and similar titles. Its address (`/decouverte?detail=movie/603`) can be shared. The trailer opens on YouTube. Like a movie page, it shows the library state as a badge on its banner, the type, rating, certification and genres on one line, the main action (**Add to Radarr**, **Request** or **View in Movies**) as a filled button and the others outlined, its sections as rounded cards, and similar titles as a row of posters.

## Recommended for you

`/decouverte/recommandations` (**View all** on the Discover row or on the dashboard widget) shows all your personal recommendations, up to 100, in a grid, with the number of titles kept. Filters, in a line above the grid (on mobile, in the **Filters** sheet, with the number of active filters on its button):

- **Type**: all, movies or TV shows;
- **Genre**: only the genres of the titles recommended;
- **Year**: a decade (“2020s”) or a single year, among those of the recommendations;
- **Based on**: one of the titles you watched, to keep only what it recommends;
- **Rating**: minimum TMDB rating;
- **Sort**: **Most relevant** (titles recommended by the most watched titles first, then the most popular: the order of the row), **Most popular**, **Top rated** or **Newest**;
- **Hide what I have**: leaves out titles already in a library.

**Reset** clears the filters. Without a source linked to your account, the page says how to get recommendations.

## Quick add

Admins add a title to Radarr or Sonarr from a poster, a title page, a quick look or the global search: target instance (those that already have it are flagged), quality profile (the instance's one is preselected), root folder, then minimum availability and auto-search (movie), or series type, monitored episodes, season folders and missing search (TV show).

## Request with Seerr

When [Seerr](./seerr.md) is configured, an account with **Request** (or **Write**) on Seerr gets a **Request** button on the page of a title that is in no library. The window shows who the request is sent as in Seerr (see [Seerr user for requests](./users.md#seerr-user-for-requests)) and that user's quota, then:

- for a movie, sends the request;
- for a series, lists the seasons (specials excluded): those already available or requested are shown and cannot be ticked, the others are ticked by default.

On a computer, the poster of such a title also offers **Request** on hover when the account cannot add it to Radarr or Sonarr itself.

**Options** then offer the Radarr or Sonarr server of Seerr (4K servers excluded; the default one is preselected, and the choice only appears when Seerr has several), then its quality profile, root folder and tags, prefilled with that server's defaults: picking another server loads its own. Seerr only keeps these choices when the Seerr user has the **Advanced requests** permission (or **Manage requests**): otherwise the window says that Seerr applies its defaults. A request sent with the Seerr API key (no linked user) can always choose. A permission changed in Seerr applies the next time the window opens.

Seerr decides the rest: the request is approved at once or waits for approval, depending on the Seerr user's permissions. A reached quota, a title already requested or a missing Seerr permission is explained in the window. The poster then reads **Requested**.

## Explorer

TMDB has no anime type: Hubarr treats as anime the titles of the Animation genre whose original language is Japanese, as when it sets a series' type to anime before adding it to Sonarr.

`/decouverte/explorer` (the **Explorer** tab of Home) filters TMDB, from a card of filters (on the left on a computer), by type (movies, TV shows, or **Anime** with a TV shows / movies choice), genres, decade or a precise **year** (picking one clears the other) and sort (popular, top rated, newest, box office), as chips that show a tick when selected; **Hide what I have** immediately removes from the results the titles already in a library. It also finds a **collection** or an **actor** to list all their titles.

## Collections

`/decouverte/collections` (the **Collections** tab of Home) lists the TMDB collections (sagas) of your movies: **Your collections**, those holding the most movies of your Radarr libraries, then **Trending collections**, those of this week's trending movies. Each poster shows how many of its movies you have as a badge (**2/3**, green when complete) and under its title (**2 / 3 movies**); a click opens the collection with the library state of each movie and quick add. The list is refreshed at most every hour.

## Anime season

`/decouverte/animes` (the **Anime season** tab of Home, shown when your account can read a Sonarr instance) imports a whole season of anime from [AniList](https://anilist.co) into Sonarr. Pick the season (**Winter**: January to March, **Spring**: April to June, **Summer**: July to September, **Fall**: October to December, the period shown under the seasons), the year and, with several instances, the Sonarr instance, then press **Search**: nothing is loaded before, neither when the tab opens (on the current season) nor when you change a choice. While the season loads, the page shows the step in progress (reading AniList, the Sonarr library and the mapping table, then looking up the series in Sonarr) and how many anime are done. The season searched stays in the address: reloading the page or opening a bookmark searches it again. Only TV series are listed, in four groups:

- **New series**: matched to a TVDB series and missing from the instance, checked by default. The TVDB, IMDb and TMDB ids of the [anime-lists](https://github.com/Fribb/anime-lists) mapping table are only hints: one is kept when the instance's library holds that series, or when the TVDB series it names has a close title or a first air date within 7 days of AniList's. Otherwise a Sonarr search by title (English first, then without season number or subtitle, and finally every other AniList synonym in Latin letters when nothing was kept) keeps a result with an identical or close title and a first air date within 7 days.
- **To review**: no reliable match. The row says how many series Sonarr suggests (or that the Sonarr search found none or failed: try again later) and stays unchecked until you choose one. **Manual match**, under the row, opens the choice window: **Suggested by Sonarr** lists the Sonarr candidates with their poster, year, TVDB id and whether they are already in Sonarr; below, **Find another series** searches **Sonarr** or **TMDB** (when TMDB is configured and your account can read it), by title (the AniList title, searched in Sonarr as soon as the window opens when Sonarr suggested nothing) or by **TVDB** or **TMDB identifier**, and shows the original title too. **Choose** makes a series the row's pick (a series found by a search joins the suggestions), checks the row and keeps the window open; the chosen series is marked **Chosen**, and **Remove** cancels the choice. A TMDB series is imported through its TVDB id: one without a TVDB id is shown but cannot be chosen. **Save**, at the bottom of the window, remembers the match: on later previews the anime is matched to that series directly (a **New series** or **Already in Sonarr** row with a **Saved** badge and **Forget**). **Saved matches**, next to the filters, lists them for every season and every Sonarr instance, and forgets any of them.
- **Already in Sonarr** and **Sequels** (a new season of a series you may already follow): shown; the first are never imported. A sequel whose original series is not in Sonarr can be checked (unchecked by default) to add that whole series, every season monitored; when its original series is unknown, choose it among the Sonarr candidates, as for a row to review. **Hide what's already in Sonarr**, next to the year, removes the first group, and the sequels of a series you already follow, from the list (kept in the address). Each sequel shows whether its original series is in Sonarr (**Series followed** or **Series not in Sonarr**), when its ids are known. Each row has a button to copy the anime's title and a link to its AniList page. A series counts as already in Sonarr through its TVDB, IMDb or TMDB id, so it is recognized even when the mapping table gives an outdated TVDB id.

The **Add options** card (on the right on a computer) sets the quality profile, the root folder and **Search for episodes right away**; series are added with the anime type. **Import** (in the floating bar on mobile) adds the checked rows in one go, then a report lists each imported series with its outcome (added, already present, or failed with the reason) and a notification sums it up. With **Read** access to Sonarr, the page only shows the preview.

## Watchlist

A poster's star (shown when the pointer is over the poster on a computer; on mobile, in the title's sheet) adds the title to the **watchlist**, shared by all users. The `/decouverte/watchlist` page (the **Watchlist** tab of Home) filters it (movies, TV shows, text), sorts it, lets you add a note and remove a title. Its posters follow Discover: library state as a badge, type, year and rating under the title, then the note and the **Note** and **Remove** buttons.

## Global search

For admins, the magnifier at the top of the side menu, next to the bell (`Ctrl+K`; on mobile, the magnifier of the dashboard or the **More** page, full screen) searches all your libraries then online through Radarr and Sonarr, with the subtitle status when Bazarr is linked. A result opens its quick look; a missing title is added in two clicks. Recent searches are kept in the browser.

The library search covers movies (Radarr), TV shows (Sonarr), artists (Lidarr) and books (Chaptarr, also found by author or series). It ignores accents and case and tolerates typos ("interstelar", "daft punck"), words in any order and a word still being typed. A title that matches well (same title, or starting with your query) is shown first in a **Top result** card. Chips under the field narrow the results by **type** (All, Movies, TV shows, Music, Books: only the services you can read) and by **state** (**Available**: files present; **Missing**). A year at the end of the query ("dune 2021") filters on that year and shows a **Year** chip that removes it; when no title of that year matches, the year counts as part of the title ("blade runner 2049"). When nothing matches, **Did you mean…** suggests the closest title of your libraries. An artist or a book opens its page.
