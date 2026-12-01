# Discover and watchlist

Discover (`/decouverte`, the **Discover** tab of [**Home**](./first-start.md#home)) browses the [TMDB](https://www.themoviedb.org/) catalog and shows, on every poster, whether the title is already in one of your libraries: a dot and a label at the bottom of the poster (in library, missing, announced, in theatres, partial, not monitored, or **Not in library**). Under the poster come the title, then the year and the TMDB rating.

## Configure TMDB

1. Create a free API key on [themoviedb.org](https://www.themoviedb.org/settings/api).
2. In Hubarr, open **Settings → Services → TMDb**, paste the key, **Test**, then save.
3. The language of titles and overviews is set in **Settings → Languages**.

## Home and search

Under the search field, four chips split the Discover home; only the rows of the chip shown are loaded. The chip is kept in the address (`/decouverte?onglet=tendances`), so it can be bookmarked and survives a reload. Without one, **For you** opens, or **Trending** when For you has nothing to show yet.

- **For you**:
  - **From your library**: recommendations based on your latest additions.
  - **Because you watched**: recommendations from the titles you watched last, when your account is linked to Tracearr (see [Tracearr](./tracearr.md#watched)). Titles you have already watched are left out; those in a library stay, marked, since owning a title does not mean having watched it.
  - **For “folder”**: one row per root folder of each Radarr and Sonarr instance, for example **For “Kids”**, subtitled with the instance (“Movies folder”). It gathers the TMDB recommendations of the titles last added to that folder (up to 20), ranks first those recommended by several of them, and leaves out titles already in a library. The rows are computed in the background and refreshed every 6 hours; a title you add disappears from them at once.
  - **Recently viewed** (kept in the browser).
- **Trending**: the **#1 trending this week** in a compact block (poster, title, type, year, rating, overview), with **Add to [instance]**: the arrow next to it lists your Radarr (or Sonarr) instances, the default one marked, and the add window opens on the instance picked; **Add to watchlist** sits next to it. Then trending this week, popular movies and TV shows, upcoming theatrical releases, TV shows currently airing.
- **Top rated**: top-rated movies and TV shows.
- **By year**: **Popular in [year]**, the most popular movies or TV shows of a year, chosen in the row's selector (current year by default), with titles already in a library marked.

Each poster shows its library state; a title requested in Seerr and not yet in a library reads **Requested** (Seerr requests are read at most once a minute, and at once after an action on Seerr from Hubarr). **See all**, at the end of a Trending or Top rated row, opens the whole TMDB list as a grid (`/decouverte/section/popular-movies`…), with **Load more**.

While you search, the results replace the chips.

Rows have no scroll bar: arrows at their edges move them, on a computer as on mobile, and each arrow disappears at the end of the row; on a touch screen, a row can also be swiped.

- **Search** (press `/`) ranks results by relevance: exact title, title starting with the query, popularity; a typed year ("dune 1984") picks the right version. It fixes typos ("interstelar" → _Interstellar_) and offers "Did you mean…" when little is found; **Search instead** goes back to the exact query. A well-known person comes first when you type their name.
- Filters: type (all, movies, TV shows or **Anime**), genre, minimum rating and sort, next to the search field; on mobile, the filter button opens them in a bottom sheet, with a badge counting the active ones. Without text, filters browse the catalog ("Load more").
- **Hide what I have** is not a search filter: it keeps the current view (home chip or results) and only removes the titles already in a library.

## Title page

A poster opens the title page: overview, cast, crew, seasons, streaming providers, rating, reviews, gallery and similar titles. Its address (`/decouverte?detail=movie/603`) can be shared. The trailer opens on YouTube.

## Quick add

Admins add a title to Radarr or Sonarr from a poster, a title page, a quick look or the global search: target instance (those that already have it are flagged), quality profile (the instance's one is preselected), root folder, then minimum availability and auto-search (movie), or series type, monitored episodes, season folders and missing search (TV show).

## Request with Seerr

When [Seerr](./seerr.md) is configured, an account with **Request** (or **Write**) on Seerr gets a **Request** button on the page of a title that is in no library. The window shows who the request is sent as in Seerr (see [Seerr user for requests](./users.md#seerr-user-for-requests)) and that user's quota, then:

- for a movie, sends the request;
- for a series, lists the seasons (specials excluded): those already available or requested are shown and cannot be ticked, the others are ticked by default.

**Options** then offer the Radarr or Sonarr server of Seerr (4K servers excluded; the default one is preselected, and the choice only appears when Seerr has several), then its quality profile, root folder and tags, prefilled with that server's defaults: picking another server loads its own. Seerr only keeps these choices when the Seerr user has the **Advanced requests** permission (or **Manage requests**): otherwise the window says that Seerr applies its defaults. A request sent with the Seerr API key (no linked user) can always choose.

Seerr decides the rest: the request is approved at once or waits for approval, depending on the Seerr user's permissions. A reached quota, a title already requested or a missing Seerr permission is explained in the window. The poster then reads **Requested**.

## Explorer

TMDB has no anime type: Hubarr treats as anime the titles of the Animation genre whose original language is Japanese, as when it sets a series' type to anime before adding it to Sonarr.

`/decouverte/explorer` (the **Explorer** tab of Home) filters TMDB by type (movies, TV shows, or **Anime** with a TV shows / movies choice), genres, decade or a precise **year** (picking one clears the other) and sort (popular, top rated, newest, box office); **Hide what I have** immediately removes from the results the titles already in a library. It also finds a **collection** or an **actor** to list all their titles.

## Collections

`/decouverte/collections` (the **Collections** tab of Home) lists the TMDB collections (sagas) of your movies: **Your collections**, those holding the most movies of your Radarr libraries, then **Trending collections**, those of this week's trending movies. Each tile shows how many of its movies you have (**2 / 3 movies**); a click opens the collection with the library state of each movie and quick add. The list is refreshed at most every hour.

## Watchlist

A poster's star (shown when the pointer is over the poster on a computer; on mobile, in the title's sheet) adds the title to the **watchlist**, shared by all users. The `/decouverte/watchlist` page (the **Watchlist** tab of Home) filters it (movies, TV shows, text), sorts it, lets you add a note and remove a title.

## Global search

For admins, **Search…** in the side menu (`Ctrl+K`; on mobile, the magnifier of the dashboard or the **More** page, full screen) searches all your libraries then online through Radarr and Sonarr, with the subtitle status when Bazarr is linked. A result opens its quick look; a missing title is added in two clicks. Recent searches are kept in the browser.
