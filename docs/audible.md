# Follow Audible releases

The **Audible** page follows series and audiobooks on the public Audible catalog: Hubarr tells you when a new book of a series is announced, when a book comes out, and when its release date changes. Hubarr reads the public catalog, so you need neither an Audible account nor a key.

Every account has its own follows. The page is in the side menu under **Books**, next to [Chaptarr](./chaptarr.md) and [BookOrbit](./bookorbit.md), like the instances of a Radarr (in **More** on mobile), once Audible is turned on. With another book service shown, a selector next to **Books** in the header switches between them; on mobile, the title reads **Books** and the selector sits under it.

## Setup

In **Settings → External services → Audible**:

| Setting             | Value                                                                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Switch              | Turns the service on. Audible is off until an administrator turns it on.                                                                                                                                                                                   |
| Default marketplace | The Audible marketplace offered in the search: `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` or `audible.co.jp`. Each follow keeps the marketplace it was added on. |
| Check follows       | How often Hubarr checks the follows: every 1, 3, 6 (default), 12 or 24 hours.                                                                                                                                                                              |

**Test** asks the catalog of `audible.com` for one product. Hubarr does not check Audible in the background: the card shows **Enabled** or **Disabled**, and Audible is not counted on the [Monitoring](./monitoring.md) page. Hubarr needs to reach `api.audible.<marketplace>` and the covers on `m.media-amazon.com`; covers are always served through Hubarr, so the browser never contacts Amazon.

To give the page to an account that is not an administrator, tick **Audible** in its access (**Settings → Users**, **Read** is enough to follow and unfollow).

## Follow a series or a book

**Follow** (a floating button on mobile, like adding a book in Chaptarr) opens a search on the default marketplace (you can change it in the window). Type a title, an author, a series, an ASIN, or paste a link to an Audible page (`https://www.audible.fr/pd/…`): the ASIN in the link is used directly. While the search runs, **Cancel** replaces **Search**: it stops the search, here and on Hubarr's side, and keeps what you typed. Closing the window during a search cancels it too.

Each result can be followed as it is: a **series**, or a **book** on its own. A book that belongs to a series also offers **Follow the series**. Results you already follow say so. An account can follow up to 200 items.

Like adding a series in Sonarr, following takes two steps: the button opens a form for the chosen item, with:

- **Books to monitor**: **All books** (default), **Upcoming books only** (books not released yet, including those of unknown date) or **None** (see [Monitoring](#monitoring));
- **Monitor new books**, for a series: whether the books Audible announces later are monitored (on by default).

**Back** returns to the results, with the search kept; **Follow the series** or **Follow the book** adds the follow.

When you add a follow, Hubarr records the books already known **without notifying anything**: only what changes afterwards is sent.

## The page

The page has three tabs, kept in the address: **Following**, **Upcoming** and **Releases**, and a fourth one, **Queue**, for accounts that can read the [audiobooks chain](#queue).

**Following** is the library of your follows, like the Series library. A search box (in the top bar on mobile) looks through titles, authors and book titles. The filters above the list, each with its count, show **All**, **Series**, **Books** (books followed alone), **Monitored** or **Unmonitored**, **Complete** (at least one book present, none missing or downloading), **Missing books** (searching or without an acceptable version included) or **No version found** (see [Monitoring](#monitoring) and [Automatic search](#automatic-search)). The sort is by **Title** (default), **Author**, **Next release** (follows without an announced book last) or **Recently added**. The search, the filter and the sort are kept in the address. Four views are offered: **Grid**, **Wall** (smaller covers without captions), **Extended** and **Table**. The page opens on the view chosen in your **profile** (**Profile → Display preferences**; by default the grid on a computer and the extended list on mobile); a view picked on the page only lasts for the current visit.

On each cover, the badge gives the books available out of the books known for a series (with a progress bar), or the state of a book followed alone; under the cover, the title and the next announced book with its date (otherwise the author). If the last check failed, the badge says **Error** (the reason is on the follow's page); the follow is checked again at the next pass.

A follow opens its page (`/audible/<id>`), built like a series page: cover, state (books available out of books known, or the state of the book), title, type, author, marketplace, next announced book and time of the last check. The actions follow: **Check** checks this follow at once (and reads your BookOrbit library again), **Open on Audible** opens it on its marketplace, **Monitor** or **Unmonitor** (see [Monitoring](#monitoring)), **Search** and **Interactive search** for a book followed alone (see [Search a book](#search-a-book)), **Search missing** (see [Automatic search](#automatic-search)), **Unfollow** removes it (on mobile, these actions are in the bar at the bottom of the screen). Then come the books, sorted by number, like the episodes of a season: the bookmark that monitors the book, a **B3** badge in the color of its status, the cover, the title (a link to the book's page), the release date (or **Unknown date**) and the status. **Check all**, in the header of the library, checks all your follows.

A book opens its own page (`/audible/<id>/livres/<ASIN>`), built like a movie page: cover, state and release date, title, author, series (a link back to the follow) and book number, marketplace, status, then the key facts Audible gives: narrators, length, language, publisher and version (unabridged or abridged). The actions are **Search** and **Interactive search** (an available book, with the [audiobooks chain](#audiobooks-chain)), **Open on Audible**, and **In Chaptarr** or **Add to Chaptarr**; on mobile, they are in the bar at the bottom of the screen. The summary comes last. Hubarr reads these details from the catalog when the page opens and keeps them for 6 hours; if Audible does not answer, the page still shows the book and says the details are unavailable.

The **Upcoming** tab lists the next 15 books announced among your follows, soonest first; books whose release date Audible does not give yet come last, marked **Unknown date**. The **Releases** tab lists the last 15 books released among your follows, newest first. Both show the series, author and release date; in **Upcoming**, a book out within a month shows a countdown instead (**in 20 days**, **tomorrow**, **today**), its date appearing on hover. A click opens the book's page, the arrow opens the book on Audible.

### Monitoring

Like a series and its episodes in Sonarr, a follow and each of its books can be monitored. A monitored book is the one the [audiobooks chain](#audiobooks-chain) searches and downloads on its own ([Automatic search](#automatic-search)); an unmonitored book is only shown.

- **Monitor** / **Unmonitor**, in the follow's actions, monitors the whole follow; the follow's page says **Monitored** or **Unmonitored** next to the marketplace. An unmonitored follow keeps the choice made for each book, but none of them counts as monitored, and their bookmarks are greyed out.
- The bookmark at the start of each book monitors it or not. **Shift+click** applies the same choice to all the books between the last one clicked and this one.
- **Monitor new books**, above the books of a series, decides whether the books Audible announces later are monitored when the next check finds them (on by default).
- **Several follows at once**: in the library, **Select** (or a long press on mobile) turns on selection; click the follows to change (**Shift+click** selects all the follows between the last one clicked and this one), then **Edit monitoring** sets the monitoring of the follows and of their new books (**No change** by default, only the fields you choose are changed). The choice made for each book is kept.

New follows are monitored, with the books chosen in the [follow form](#follow-a-series-or-a-book); the follows that existed before are monitored with all their books. Each book has a status, in the color of its badge:

| Status                    | When                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Present**               | Hubarr imported the book into BookOrbit, or the book is in your BookOrbit library: same Audible ASIN, otherwise same series and book number, otherwise same title, with an author in common (a leading article and a subtitle after « : » or « - » are ignored; an author is also recognised in a name that groups several authors, such as « Shirtaloon, Travis Deverell »). A BookOrbit book marks a single book of the follow; when one is taken by mistake (titled « Book 6 » but numbered 9), it goes to the book it also matches if another BookOrbit book matches the first one. **In BookOrbit**, next to it, opens its BookOrbit page. A present book stays present even when it is not monitored. |
| **Downloading**           | Its last download from the audiobooks chain is in progress, finished or being imported.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Searching**             | Monitored, released, neither present nor downloading, and searched by the [automatic search](#automatic-search) at its next run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **No acceptable version** | Like **Searching**, but the last automatic try sent nothing: the reason and the next try are on hover and on the book's page.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Missing**               | Monitored, released, neither present nor downloading, and not searched on its own (task off, chain not set up, or your account cannot send to the download client).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Upcoming**              | Monitored, not released yet (announced or of unknown date).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Unmonitored**           | The book, or its follow, is not monitored, even with a download in progress or failed (its badge is then hidden).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

Presence in BookOrbit is read with the key of **Settings → Services → BookOrbit**, for accounts that can read BookOrbit: Hubarr lists the audiobooks present in BookOrbit and keeps the list for 15 minutes (**Check** reads it again at once). The Audible ASIN is only on a BookOrbit book's page, so Hubarr reads those pages a few at a time, books without a series first; until a book's page is read, it is recognized by its series and number or its title only. A BookOrbit book marks only one book of a follow, the one it matches best (same ASIN first, then same title, then same series and number), so a first book misnumbered in BookOrbit does not also mark the second one. If BookOrbit does not answer, the statuses are given without it.

New routes: `POST /api/audible/:id/suivi` (`monitored`, `monitorNew`), `POST /api/audible/suivi` (`ids`, `monitored`, `monitorNew`, for several follows of the account) and `POST /api/audible/:id/livres/suivi` (`asins`, `monitored`). `POST /api/audible/add` accepts `monitor` (`all`, `upcoming` or `none`) and `monitorNew`.

### Chaptarr

When [Chaptarr](./chaptarr.md) is configured and your account can read it, each book shows:

- **In Chaptarr** when Chaptarr has it (same ASIN, otherwise same title and author), with a link to its page;
- **Add to Chaptarr** otherwise, which opens the usual Chaptarr add window, already filled with the title and author, in audiobook mode.

For a book followed alone, this button is also in the actions of its page.

Nothing is added to Chaptarr automatically.

## Audiobooks chain

Alongside Chaptarr, which keeps working as before, Hubarr has its own audiobook chain: a book followed on Audible is searched by [Prowlarr](./prowlarr.md) on the indexers carrying a dedicated tag, Hubarr ranks the versions found, the version you pick goes to your download client, and once downloaded it is imported into [BookOrbit](./bookorbit.md), on its own or with a button.

### Setup

In **Settings → External services**, the **Audiobooks** card (after Audible, administrators only):

| Setting                    | Value                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Enabled                    | Turns the chain on, saved at once. It is off until an administrator turns it on.                                                        |
| Prowlarr tag               | Only the **enabled** Prowlarr indexers carrying this tag are searched. The list gives the number of enabled indexers of each tag.       |
| Download client            | qBittorrent, Transmission, Deluge, SABnzbd or NZBGet, among those configured and enabled in Hubarr. It will receive the chosen version. |
| Client category or label   | Suggested from the categories the client already knows; empty for none.                                                                 |
| Newznab/Torznab categories | `3030` (Audio/Audiobook) by default; type a number and press Enter to add one.                                                          |
| Accepted languages         | None selected: all languages. Otherwise, a version whose language is not accepted is rejected.                                          |

The card says **Ready** once the chain is enabled with a tag and a client, **Incomplete** otherwise. It warns when Prowlarr is not configured or does not answer, when no client is configured, and when the chosen tag has no enabled indexer. In Prowlarr, create the tag in **Settings → Tags** and add it to the indexers that carry audiobooks.

The chain is offered only when it is ready, Prowlarr and the chosen client are configured and enabled, and the account has **write** access to Prowlarr (the search queries each indexer live, like the Prowlarr search page).

### Search a book

As for a movie in Radarr or an episode in Sonarr, an **Available** book has two searches: on its row of a follow's page (two icons, next to the Chaptarr buttons), on its own page, and in the actions of a book followed alone. Hubarr sends the book title to Prowlarr, limited to the tagged indexers and the chosen categories; a search can take up to a minute and a half.

- **Search** (magnifier, for accounts allowed to download, see [Download a version](#download-a-version)) searches, then sends the best accepted version to the download client, picked as the [automatic search](#automatic-search) does. A notification follows the search, then gives the version sent, or the reason nothing was sent (no version found, or none good enough: then use the interactive search). It searches even a book that is already downloading or in BookOrbit.
- **Interactive search** opens the versions found in the same table as the Radarr and Sonarr interactive search: the text searched, the number of indexers and results, then each version with its indexer, format, language, **Unabridged** and **Author found**, ranking score, size, seeders (or Usenet) and age. Accepted versions come first, best first; a rejected one shows a red icon with its reasons on hover (written out on mobile, where versions are cards). Click a column header to sort, a third click goes back to relevance. Filters narrow the list: **All** or **Accepted**, and, when the versions differ, the indexer, the format and the language.

Ranking:

| Criterion   | Effect                                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Title       | Every word of the title in the release name: +40; three quarters of a title of several words: +25; otherwise rejected (**Title not found**). |
| Author      | Last name of one of the authors in the name: +20.                                                                                            |
| Book number | Same number (`Book 3`, `Tome 03`, `T3`, `#3`, `Vol. 3`): +10; another number: rejected (**Another book of the series**).                     |
| Format      | `m4b` +15, `m4a` or `aac` +10, `mp3`, `flac`, `opus` or `ogg` +5; an ebook only (`epub`, `pdf`, `mobi`…): rejected.                          |
| Unabridged  | `unabridged`, `intégrale`, `ungekürzt`: +5. `sample`, `abridged`, `excerpt`, `extrait`, `preview`: rejected (**Excluded word**).             |
| Size        | Under 20 MB or over 10 GB: rejected.                                                                                                         |
| Sources     | Torrent without seeders: rejected; otherwise up to +10 (50 seeders). Usenet: +5.                                                             |
| Language    | Read from the name (`FRENCH`, `German`, `VF`…), otherwise the indexer's language; rejected when not among the accepted languages.            |
| Protocol    | A torrent when the client is SABnzbd or NZBGet, or a Usenet release for a torrent client: rejected (**Not for the chosen client**).          |

### Download a version

With **write** access to the chain's download client, each version of the interactive search has **Download** (a rejected one too, unless the client cannot receive it). Hubarr asks Prowlarr for the version's `.torrent` or `.nzb` (or its magnet link) and sends it itself to the client, with the category of the **Audiobooks** card; the button then shows a tick, and the window stays open. Hubarr, not Prowlarr, sends it, so that it knows which download to follow: it keeps the torrent's hash, or the Usenet job number of SABnzbd or NZBGet. The download links of a search stay on the server for an hour, and are never sent to the browser: after an hour, search again.

The book's row and page then show the state of its last download: **Downloading** (with its progress, for accounts that can read the [queue](#queue)), **Importing** then **Imported** (see [Import into BookOrbit](#import-into-bookorbit)), or **Download failed**. Hover over it for the release, the client, the date and, after a failure, the reason (Prowlarr could not fetch the file, the file is not a valid torrent or NZB, the client refused it…). The last download is shared by everyone following the book, and the interactive search recalls it. Sending the same version again while it is downloading does nothing. Each download goes to the [activity log](./settings.md#activity-log).

### Automatic search

Hubarr also searches and downloads the monitored books on its own, as Sonarr does with monitored episodes. It is the **Audiobook search** task of **Settings → Automation → Tasks**, on by default, every hour; it also runs right after each Audible check, so a book is searched as soon as it is released. **Run now** runs it at once, even while it is off.

- Searched books: monitored (the book and its follow), released, not in BookOrbit (same matching as the **Present** status) and without a download of the chain, unless that download failed. The first time the chain is ready, every missing book is searched, not only the new releases. Only the follows of accounts allowed to download (write access to Prowlarr and to the chain's download client) count. If BookOrbit is configured but does not answer, nothing is searched, so that a book you already have is not downloaded again.
- At most 10 books per run, 2 seconds apart, to spare the indexers; the next ones wait for the next run.
- Hubarr picks the best version of the ranking that has no rejection and a score of at least 60 (full title and author at least), and sends it to the client as **Download** does. The book shows **Downloading**, then the [automatic import](#automatic-import) takes over.
- Without an acceptable version (no result, none good enough, or the client refused it), the book shows **No acceptable version**, with the reason and the next try on hover and on its page. Hubarr tries again 6 hours later, 24 hours later, then once a day, for 30 days after the first try; then it stops, and **Search** and **Interactive search** stay available.
- **Search missing**, in the actions of a follow (for accounts allowed to download), searches its monitored, released and missing books at once, even after the 30 days or while the task is off.
- Each version sent goes to the [activity log](./settings.md#activity-log) under the **Hubarr** account.

The [notification channels](./notifications.md#events) and the browsers of the accounts with access to Audible that tick these events receive **Audiobook download started** each time a version is sent, and **No audiobook version found** at the first unsuccessful try of a book (once per book).

### Import into BookOrbit

Once the download is finished, **Import into BookOrbit** sends its files to [BookOrbit](./bookorbit.md) through its upload API. Hubarr reads the files itself, from the download folder mounted **read-only** in the Hubarr container: nothing is moved, renamed or deleted at the client, which keeps seeding.

Setup, in the **Import into BookOrbit** part of the **Audiobooks** card:

| Setting           | Value                                                                                                                                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BookOrbit library | Receives the imported books; empty: no import. A library that keeps **one book per file** cannot receive an audiobook made of several files, which the card says.                                                                                  |
| Library folder    | Folder of the library where the books go; chosen for you when the library has only one.                                                                                                                                                            |
| Path mappings     | The download folder as the client sees it (`/downloads`) and the same folder as mounted in the Hubarr container (`/media/downloads`). Hubarr only reads files under these folders. **Test access** checks that Hubarr can read the mounted folder. |

Mount the folder in Hubarr's Compose file, read-only, for example `- /srv/downloads:/media/downloads:ro` (see [Installation](./installation.md#running-the-container)). The BookOrbit key needs **read and write** access and the **Upload** permission (`library_upload`); the card warns when it lacks them. With the **Edit metadata** permission too, Hubarr also gives the book its Audible ASIN and, for a book of a followed series, the series name and the book's number (BookOrbit creates the series if needed).

The button shows on the book's page while the download is in progress or finished, when the import is set up and the account has **write** access to BookOrbit and **read** access to the client. Hubarr then:

1. asks the client for the state and the folder of the download: an unfinished or failed download is refused with its reason;
2. picks the files: the audio files of the best format (`m4b`, then `m4a`, `mp3`, `flac`, `opus`, `ogg`), without the samples, otherwise a single ebook; archives (`.rar`, `.zip`…) are not extracted;
3. sends them to BookOrbit in chunks, the first file creating the book and the others joining it, in play order; an interrupted chunk is resumed;
4. checks that the book is in BookOrbit with all its files.

The book shows **Importing**, then **Imported** (hover: the number of files sent), or keeps **Downloaded** with the reason of the failure on hover (path outside the mappings, unreadable folder, key without **Upload**, book already in the library…): fix it and import again. One import per book runs at a time; an import interrupted by a restart of Hubarr is marked as failed. Each import goes to the [activity log](./settings.md#activity-log).

### Automatic import

Once the import is set up, Hubarr also imports each book on its own as soon as its download is finished: no need to click **Import into BookOrbit**. It is the **Audiobook import** task of **Settings → Automation → Tasks**, on by default: while it is on, the downloads in progress are checked every 2 minutes (nothing is asked to the client when none is in progress), and its scheduled run, every 15 minutes by default, catches up on the rest; **Run now** checks at once. Turned off, only the button imports. Until the import is set up, the task only follows the state of the downloads (finished, failed, gone), for the [queue](#queue), without importing or notifying anything.

- Only the last download of each book is followed. The [queue](#queue) also starts a check as soon as it sees a finished or failed download, so the import starts within seconds. A download that was already finished before (for example when the task was off) is imported at the next check.
- A download that fails in the client is shown as **Download failed**; a download deleted from the client outside Hubarr is shown as **Download failed** too, with the reason « Deleted from the download client », and the scheduled automatic search no longer looks for the book (**Search** and **Interactive search** stay available). Next to a failed download, the **×** button (**Clear the failure**, for accounts that can send to the download client) deletes the book's failed downloads: the book is missing again, and the automatic search looks for it again when it is monitored.
- A failed import keeps its reason on the book and is **not retried**: fix the cause (path mapping, key, library…), then use **Import into BookOrbit**.
- The automatic imports go to the [activity log](./settings.md#activity-log) under the **Hubarr** account.

The outcome of every import, automatic or started with the button, is sent as **Audiobook imported** or **Audiobook import failed** (with the reason) to the [notification channels](./notifications.md#events) and to the browsers of the accounts with access to Audible that tick these events; a failed download is sent as **Audiobook import failed** too.

### Queue

The **Queue** tab of the page lists the chain's downloads, like the Sonarr queue: the last download of each book while the client holds it (downloading, queued, paused or stalled), finished and waiting for the [import](#automatic-import) (when the import is set up), being imported, or finished with a failed import, which comes first and stays until it is removed or imported again. A download that failed in the client or that the client no longer knows leaves the queue: the book's state badge keeps its reason. Each line gives the cover, the title (a link to the book's page when you follow it), the series and number, the release, the client, the size, the progress, the speed and the time left, the state, and the reason of a failed import. When a client does not answer, the tab says so and the progress is unknown.

The queue shows the whole chain, as the queue of a download client does: it is open to accounts with **read** access to Prowlarr and to the chain's download client. It is read again at the pace of the **Downloads** refresh rate of your [profile](./settings.md) while something is in progress, every minute otherwise; with nothing in progress, Hubarr only reads its own database. The progress comes from the same reads as the pages of the download clients, without asking the client more often.

With **write** access to the download's client, **Remove from the queue** (bin) opens the choices under the line:

- **Also delete the downloaded files**;
- **Remove**: the download leaves the client and the queue; the book is no longer searched by the hourly [automatic search](#automatic-search), only by **Search missing**, **Search** or **Interactive search**;
- **Remove and search for another version** (accounts allowed to download): the version is set aside and the automatic search looks for another one at once, if the book is monitored and missing.

Each removal goes to the [activity log](./settings.md#activity-log). The [home page](./dashboard.md) **Queues** widget lists these downloads too.

New routes: `GET /api/admin/settings/audiobooks/options` and `POST /api/admin/settings/audiobooks/check-path` (administrators), `GET /api/audible/:id/livres/:asin/versions`, `POST /api/audible/:id/livres/:asin/telecharger`, `POST /api/audible/:id/livres/:asin/chercher` (automatic search of a book: `sent`, `no_result` or `no_acceptable`, with the download created), `POST /api/audible/:id/livres/:asin/importer`, `POST /api/audible/:id/chercher-manquants`, `GET /api/audible/file-d-attente` and `POST /api/audible/file-d-attente/:id/retirer` (`deleteFiles`, `search`).

### Follow from Chaptarr

On a book's page in [Chaptarr](./chaptarr.md), **Follow on Audible** (in **More** on mobile) looks the book up on the default marketplace (you can change it in the window): by the ASIN Chaptarr knows, otherwise by title and author. If several editions match, pick the right one. Follow the book itself, or its series. Once the book is followed, alone or through its series, the button becomes **Unfollow on Audible**, with a confirmation.

On an author's page, **Follow on Audible** lists the author's series found on the marketplace, with the number of books found: tick the ones to follow, then **Follow**. Series you already follow are ticked and greyed out.

The button only shows when Audible is on and your account can read both Audible and Chaptarr. New routes: `GET /api/audible/chaptarr/livres/:id` and `GET /api/audible/chaptarr/auteurs/:id` (optional `market`).

### Calendar

Books with a known release date also show up in the [Calendar](./calendar.md) and its iCal feed, for your own follows only: **Announced** before their date, **Available** after. A click in the calendar opens the book's page.

## Checks and notifications

At each pass (and with **Check**), Hubarr reads each followed item once, even when several accounts follow it, with a one-second pause between items. It compares the books with the ones it knows:

| Change                                                          | Notification                                              |
| --------------------------------------------------------------- | --------------------------------------------------------- |
| A new book appears in a series, or a followed book is announced | **Announced** (with its expected date, or "unknown date") |
| A book's release date is reached                                | **Available**, once                                       |
| The known date of an upcoming book changes                      | **Release date changed** (old date → new date)            |

Dates beyond 2100, used by Audible for books without a date, count as unknown. An undated duplicate of a book that already has a dated entry is ignored.

The notification event is **Audible release**:

- it goes to the **browser notifications** of the account that follows the item, on every device where **Audible release** is ticked (**Profile → Notifications**). New devices have it ticked; a device subscribed before must tick it. If nothing would receive the releases of your follows (no device with **Audible release** ticked and, for an administrator, no active channel with this event), the page reminds you where to turn them on;
- follows of **administrators** also go to the [channels](./notifications.md) (ntfy, Discord, Pushover, webhook) that ticked **Audible release** in **Settings → Notifications**.

Each notification carries the cover, opens the Audible page of Hubarr, and adds an **Open on Audible** button (ntfy action, link in Discord, Pushover URL, `link` field of the webhook).

Access is checked again at every send: an account that loses its access to Audible no longer receives anything.
