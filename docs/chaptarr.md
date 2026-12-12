# Connect Chaptarr

Hubarr drives a [Chaptarr](https://github.com/Chaptarr/chaptarr) server (native API v1) in a **Books** page: books and audiobooks in one library, author and book pages, book search and addition, releases and download queue.

## Add the service

1. In Chaptarr, copy the **API key** (_Settings → General → Security_).
2. In Hubarr, open **Settings → Services → Chaptarr** and enter the **URL** as Hubarr reaches it (for example `http://chaptarr:8789` when both containers share a Docker network) and the API key.
3. **Test** checks the connection; save.

Chaptarr is a single service, not an instance-based one: the page lives at `/livres`, under **Books** in the side menu (on the **More** page on mobile). Access is granted in **Settings → Users** like the other services: read access to browse, write access to monitor, search, add or delete.

::: tip Network access
Hubarr calls Chaptarr from its own container: `localhost` means Hubarr itself. Use the Docker service name or the host machine address.
:::

## Library

Chaptarr keeps one entry per format: the same title can exist as a **book** (ebook) and as an **audiobook**, each with its own files and monitoring. The **Books** page shows both in a single list, with a badge on each cover.

- **Media type** segmented control (**All**, **Books**, **Audiobooks**), with counts.
- **Filters** (all, monitored, unmonitored, missing, present) as pill chips with counts.
- **Search** by title, author or series (accents ignored), and **sort** by title, author, date added, release date or size. The criteria are kept in the page address.
- **Covers**: under each cover, the state dot (present, missing, downloading, upcoming, unmonitored) and the author. The **bookmark** monitors or unmonitors the book without opening it.
- **Add a book** (button on a computer, floating **+** button on mobile): choose **Book** or **Audiobook**, then search Chaptarr's metadata server by title, author or ISBN (two letters at least). A copy of the chosen format already in the library opens its page; another result opens the form: root folder, quality profile and metadata profile of that format, **Monitor this book** and **Search for the book now**.

Chaptarr may answer an addition in several ways, which Hubarr shows as they are:

- **Added**: the new book's page opens.
- **Pending**: Chaptarr is still preparing the metadata. This is not a failure: the book appears in the library once ready.
- **Several possible editions**: the title matches several copies Chaptarr already knows; Hubarr lists them (format, narrator, files) and opens the one you pick.
- **Refused**: the metadata server refuses this title (an omnibus, for example). The reason is shown and the addition is not retried.
- **Metadata server unavailable**: Chaptarr's metadata server does not answer for the moment; try again a few minutes later.

## Book page

Clicking a book opens its page, at `/livres/<id>`: cover, state, format, author (link to its page, also in the breadcrumb), release date, series, page count or length, narrator, size and genres, then **Search this book**, **Monitor** and **Delete the book** (with or without its files, and optionally added to the import exclusion list). The summary follows, then the files present with their path, quality and size. On mobile, a bar fixed at the bottom carries the actions. On a book's page, **Follow on Audible** follows the book or its series on [Audible](./audible.md#follow-from-chaptarr) when that service is on.

## Authors

The **Authors** tab (`/livres/auteurs`) shows every author with their portrait, the books present out of the books known, and their number of books; a search box filters the list. An author's page (`/livres/auteurs/<id>`) shows the biography, genres and links, the monitoring of **each format** configured for the author (books, audiobooks), **Search monitored books**, **Refresh and scan** and **Delete the author** (all their books, in both formats), then their books from the most recent, each with its format, state, search and monitoring. On an author's page, **Follow on Audible** offers the author's series found on [Audible](./audible.md#follow-from-chaptarr).

## Releases and queue

- **Releases** (`/livres/sorties`): monitored books released in the last 14 days or expected in the next 90, in two blocks (**Upcoming**, then **Recent**) with their count, one book per line (cover, title and state, then format, author and date). A book opens its page.
- **Queue** (`/livres/file-attente`): books being downloaded or imported, with progress, time left, client, quality, format and Chaptarr's messages, read again every 10 seconds. A download whose import waits for a confirmation in Chaptarr says so. A book opens its page; the bin removes the download, optionally from the client and adding the release to the blocklist.

## Administration

Administrators manage part of Chaptarr's settings from Hubarr, with the same screens as [Lidarr](lidarr.md#administration) and [Radarr and Sonarr](arr-administration.md). They open from **Settings → Services → Chaptarr**, or from the cog at the top of the **Books** page, whose **Back to** button then leads back to the page.

- **Profiles → Quality**: quality profiles, each for one format (**Books** or **Audiobooks**, shown in the **Format** column), with their allowed qualities, cutoff and upgrades, and the quality definitions (size limits per quality). **Add** asks for the format and starts from the template Chaptarr provides for it; the format of an existing profile does not change.
- **Profiles → Metadata profiles**: what Chaptarr keeps for an author: the profile type (**General**, **Books** or **Audiobooks**), minimum popularity and number of pages, allowed languages (ISO codes separated by commas, empty for every language), ignored terms, and the editions to skip (without release date, ISBN or ASIN, omnibus editions, parts and sets, secondary series). Add a profile (from Chaptarr's template), edit or delete it; the type of an existing profile does not change.
- **General → Root folders**: the folders Chaptarr stores books in. A Chaptarr root folder has a **name** (the last folder of the path by default), a **type** (**Books**, **Audiobooks** or **Mixed**) and, for each format it receives, the **quality profile** and **metadata profile** given to the authors added there. Calibre libraries are shown with a **Calibre** badge and can be deleted, but they are created in Chaptarr.

The other Chaptarr settings (indexers, download clients, naming, Calibre, backups…) stay in Chaptarr's own interface.

## Elsewhere in Hubarr

- **[Calendar](./calendar.md)**: book and audiobook releases, monitored or not, with the **Books** filter; a book opens its page.
- **[Stalled downloads](./stalled-downloads.md)**: a Chaptarr queue item with a warning while it downloads shows up in **To do** (author · book), with **Remove, blocklist and search**.
- **[Orphan files](./orphan-files.md#books-chaptarr)**: the Chaptarr root folders (not the Calibre libraries) are walked for ebooks and audio files no author tracks; **Import…** hands the books Chaptarr identifies itself to its manual import.
- **[Automatic import](./auto-import.md#books-chaptarr)**: downloads stuck at import in the Chaptarr queue are imported when Chaptarr identifies the grabbed book itself.

## Troubleshooting

- **"Unable to reach Chaptarr"**: the URL cannot be reached from the Hubarr container, or Chaptarr is stopped. The page banner gives the cause.
- **No cover**: Hubarr shows the images Chaptarr keeps in its cache (_MediaCover_); a book just added gets its images once Chaptarr has refreshed it.
- **Large library**: the list is cached for a minute and refreshed in the background; a change made in Hubarr shows up immediately, a change made in Chaptarr within a minute.
