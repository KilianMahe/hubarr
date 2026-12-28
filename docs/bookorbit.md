# Connect BookOrbit

[BookOrbit](https://github.com/bookorbit/bookorbit) is a self-hosted reading server for ebooks and audiobooks. Hubarr reads it to browse your libraries in its pages of **Books**, to show your latest books and your reading in progress on the [home page](./dashboard.md), and follows its state and updates on the [Monitoring](./monitoring.md) page. Its page in **Requests** lists the book requests of your BookOrbit users and lets you approve or reject them: that is the only change Hubarr ever makes in BookOrbit. BookOrbit **3.13 and later** is supported. With their own personal API key, each account sees its reading statistics, its books in progress and its reading history in the **My BookOrbit** tab of the [Activity](./activity.md#one-page-merged-data) page.

## Configure the service

1. In BookOrbit, create an **API key** (it starts with `bok_`). A **read-only** key is enough, and it can be limited to some libraries: Hubarr then only sees those. For the [book requests](#book-requests), give the key the **Manage book requests** permission; to approve and reject requests from Hubarr, the key must also be **read and write**. To [import audiobooks](./audible.md#import-into-bookorbit), the key must be **read and write** with the **Upload** permission (and **Edit metadata** to receive the Audible ASIN, series and book number).
2. In Hubarr, open **Settings → Services → BookOrbit** and enter the **URL** as Hubarr reaches it (for example `http://bookorbit:3000` when both containers share a Docker network) and the API key.
3. **Test** checks the key, then save.

The test warns, without refusing the key, when it grants more than Hubarr needs:

- **write access**: the key can change your reading progress and your books, but neither manages book requests nor uploads audiobooks, the only things Hubarr writes; a read-only key is enough;
- **administrator key**: the key opens BookOrbit's administration.

Access is granted in **Settings → Users** like the other services: **Read** shows the BookOrbit pages, widgets and tile, and the book requests; **Write** also lets the account approve and reject requests, and import audiobooks.

## Home page

Two widgets, in the **Books** group of **Add a widget** (they are not in the default layout):

- **Recent books**: the last 20 books added to BookOrbit, most recent first, as a row of covers with the author and the format (ebook or audiobook);
- **Reading in progress**: the ebooks you are reading and the audiobooks you are listening to, last read first, with a progress bar under each cover.

The **Indicators** widget also gets a **Books** tile: the number of books in your libraries, split between ebooks and audiobooks. A book counts as an audiobook when its main file is an audio file (M4B, MP3, M4A, Opus, Ogg, FLAC).

Some details:

- the widgets and the tile follow the BookOrbit user that owns the API key: its libraries and its reading;
- a book whose files are missing from the disk is left out;
- covers are served by Hubarr, never by BookOrbit directly; a book without a cover shows a book or headphones icon;
- a cover opens the book's BookOrbit page;
- BookOrbit is read at most once a minute; **Reading in progress** is refreshed every minute while the page is open;
- a widget with nothing to show (no book, no reading in progress) hides itself.

## BookOrbit pages

In the menu, **Books** works like the Radarr instances: with [Chaptarr](./chaptarr.md) also shown, it is a group with one row for **Chaptarr**, one for **BookOrbit** and one for [Audible](./audible.md); with only one of them, **Books** opens it directly. On the BookOrbit pages (`/livres/bookorbit`), a selector next to **Books** in the header switches to Chaptarr or Audible; on mobile, the title reads **Books** and the selector sits under it.

BookOrbit has five tabs (on mobile, in the row of tabs under the title):

- **Books** (`/livres/bookorbit`): your BookOrbit libraries, 48 books per page, with a search box (title or author; at the top of the screen on mobile), the **reading status** (**All**, **Unread**, **Reading**, **Want to read**, **Finished**), the **media type** (**All**, **Books** for ebooks, **Audiobooks**), the **library** when BookOrbit has several, and the **sort** (**Recently added**, **Title**, **Author**, **Last read**). Four views: **Grid**, **Wall** (smaller covers without captions), **Extended** (one row per book with its authors, year, series and book number, media type, reading status and progress) or **Table**; the tab opens on the view chosen in your **profile** (**Profile → Display preferences**; by default the grid, on mobile too), and a view picked on the page only lasts for the current visit;
- **Reading** (`/livres/bookorbit/lecture`): three shelves, **Reading now** (with the progress under each cover), **Next in series** and **Want to read**;
- **Authors** (`/livres/bookorbit/auteurs`): every author, with their portrait when BookOrbit has one (else the cover of one of their books) and their number of books;
- **Series** (`/livres/bookorbit/series`): every series, with its authors, its number of books and how many you have read. The **media type** (**All**, **Books**, **Audiobooks**) keeps the series that contain at least one book of that type, and then only counts those books: a series that mixes books and audiobooks shows up under both;
- **Discover** (`/livres/bookorbit/decouvrir`): books you do not have yet, suggested from your own reading (see [Discover](#discover)).

**Authors** and **Series** have a search box and three sorts: **Name**, **Most books**, **Recently added**. The criteria of every tab are kept in the address, so a filtered list can be bookmarked or shared. Both tabs offer the same views as the **Books** tab (**Grid**, **Wall**, **Extended**, **Table**) and open on the view chosen for BookOrbit in your **profile**.

A book opens its page (`/livres/bookorbit/<id>`): cover, authors, series and book number, year, duration (audiobooks) or pages, narrators, then its description, a **Reading** card (progress, start and finish dates) and a **Details** card (library, formats, files, size, publisher, language, ISBN, genres, tags, date added). The series opens its own page (`/livres/bookorbit/series/<id>`) with its books in series order and how many you have read; a series that mixes books and audiobooks shows them in two cards, **Books** and **Audiobooks**, each in series order with how many of them you have read; an author opens theirs (`/livres/bookorbit/auteurs/<id>`) with the author's portrait, description and books (up to 100 books on each page).

Apart from the requests, Hubarr only reads BookOrbit: reading, changing your progress or a status stays in BookOrbit. File paths on the BookOrbit server are never shown.

On a [Chaptarr](./chaptarr.md#book-page) book's page, **In BookOrbit** shows when the book is also in BookOrbit, with your progress, and opens its BookOrbit page.

### Discover

The **Discover** tab shows the suggestions of BookOrbit's Discover feature: books missing from your library, found on Audible and, if the BookOrbit administrator turned it on, Goodreads. **For you** starts from the books you rated, finished or own; **Releases** lists the upcoming and recent audiobooks of your authors (Audible only). A suggestion opens its description, narrators, rating, all the books it comes from and a link to the book on each site.

The tab works like **Books**: the same views (**Grid**, **Wall**, **Extended**, **Table**), opening on the view chosen for BookOrbit in your profile, a search box (title, author, series, narrator), filters and a sort (relevance, release date, rating, title, author, duration), all kept in the address:

- **All / Books / Audiobooks**, in **For you** when BookOrbit queries both sites: Audible only suggests audiobooks and Goodreads only books;
- **Release date**: upcoming, last 3 or 12 months, over a year ago. A book without a date is left out as soon as a period is chosen, and Goodreads gives none;
- **Minimum rating**.

They apply to the suggestions already loaded: **More suggestions** adds to them. There is no reading status or library filter, as these books are not in your library yet.

The tab opens on the suggestions BookOrbit has already saved. BookOrbit only contacts the sites when you click **Search** or **More suggestions**, which can take several seconds. The page of a BookOrbit book also has a **Similar books** card, which searches from that book when you click **Search**.

Suggestions are personal, so this tab needs:

- **BookOrbit 3.14 or later**, with Discover turned on by its administrator and no content filter on your BookOrbit account;
- **your personal API key** in your profile (see [Reading statistics](#reading-statistics)), with the **Discover** permission; a read-only key is enough to browse, the actions below need more;
- BookOrbit's own notice accepted once, in its Discover page: BookOrbit sends the titles and authors of your books to the sites it queries.

When one of these is missing, the tab says which.

Click a suggestion to open its details and act on it. Everything is done in your own BookOrbit account, and shows in BookOrbit too:

- **Request**: choose **Book** or **Audiobook**, then confirm. BookOrbit receives the request in your name and uses its default library for that format. If your account approves its own requests, BookOrbit can start searching and downloading right away. A book already requested has a **Requested** badge, with the status of the request in its details; if another reader requested it first, you follow their request;
- **Save**: keeps the book in the **Saved** list, next to **For you** and **Releases**. A saved book leaves the list once it reaches your library;
- **Hide**: **Not interested**, **Already read**, or every book by an author or in a series. The message that follows offers **Undo**, and the **Hidden books** button (crossed-out eye) lists everything you have hidden, with **Restore**.

These actions need **Write** access to BookOrbit in Hubarr and a personal key that is **read and write**; with a read-only key, the tab says so and you can still browse. Requesting also needs the BookOrbit permission to request books on that key, and **Book requests** ticked in the BookOrbit settings of Hubarr (see [Book requests](#book-requests)). They are recorded in the [activity log](./settings.md#activity-log).

## Book requests

In the menu, **Requests** works like **Books**: with [Seerr](./seerr.md) also shown, it is a group with one row for **Seerr** and one for **BookOrbit**; with only one of them, **Requests** opens it directly. The BookOrbit requests page (`/demandes/bookorbit`) is titled **Requests**, with BookOrbit and the number of requests to handle under the title, like the Seerr requests; when both are shown, a selector there switches between Seerr and BookOrbit (on mobile, under the title).

The requests are on as soon as BookOrbit is configured. To hide them, untick **Book requests** in **Settings → Services → BookOrbit** and save: BookOrbit leaves the **Requests** menu and selector, its requests page can no longer be opened, and its requests are no longer checked nor notified. The other BookOrbit pages and widgets stay available.

The page shows BookOrbit's approval queue in four sections, each with its number of requests: **To handle** (pending requests, oldest first, approved requests not yet searched, and requests that failed or need a check in BookOrbit), **In progress** (searching, downloading with its progress, importing), **Available** and **Closed** (rejected or cancelled); the last three show the most recent first. A search box (title or author; at the top of the screen on mobile) and the **media type** (**All**, **Books**, **Audiobooks**) narrow the list, 20 requests per page.

Each request shows its title, authors, series, year, format, who asked for it and when, and the requester's note. A request that reached your library opens the book's page.

For a pending request, an account with **Write** access to BookOrbit gets:

- a **library** selector, set to the library the requester chose (or to your only library); left empty, BookOrbit uses its default destination, and asks you to pick a library when it has none;
- **Approve**: BookOrbit then searches for the book and downloads it into that library;
- **Reject**: a confirmation window takes an optional note, shown to the requester in BookOrbit.

Every decision is recorded in the [activity log](./settings.md#activity-log). Requests are created in BookOrbit, or from its [**Discover**](#discover) tab in Hubarr.

The page needs an API key with the **Manage book requests** permission: without it, the page explains how to fix the key. With a read-only key, the requests are listed but the decisions stay in BookOrbit, which the page says above the list. Covers come from your library only: a request whose book is not in BookOrbit yet shows an icon, never a picture from another site.

Two [notification](./notifications.md) events, off by default, follow the requests, checked every 2 minutes: **New book request (BookOrbit)** for each new pending request (sent to accounts with **Write** access to BookOrbit for browser notifications), and **Requested book available (BookOrbit)** when a request reaches your library. Clicking them opens the BookOrbit requests page.

## Reading statistics

The **My BookOrbit** tab of the [Activity](./activity.md) page (`/activite/mon-bookorbit`) shows your own reading and listening statistics, read from BookOrbit with **your personal API key**, over the libraries of that key. The key set in **Settings → Services → BookOrbit** stays the one of the widgets, the pages and the requests: it is not used here.

To add your key, create an API key in BookOrbit while signed in with **your own** BookOrbit account (a **read-only** key is enough), then paste it in the **BookOrbit** card of your **profile** and click **Save**. Hubarr checks it with BookOrbit first: a key BookOrbit refuses is not saved. The card then shows the BookOrbit account of the key; the key itself is never shown again. **Remove key** deletes it, and the tab and the widget go away.

The tab first shows where you stand now:

- six tiles: reading time today and over the last 7 days (with the change from the 7 days before), the current streak of reading days (with the longest one of the year), the number of reading days over the year, the books finished (with the books in progress) and the average progress of the books you opened;
- the reading time per day over the last 30 days.

Then, under **Over the period**, a selector picks the **Last 12 months** (the default) or one of the years you read on BookOrbit, and the rest of the tab follows it:

- four summary tiles: the reading time (with the change from the period before, of the same length), the books finished (with your BookOrbit reading goal, or the day you reached it), the reading days out of the days of the period, and the longest streak of reading days (with the day it ended);
- a calendar of the period, one square per day, darker on the days you read the most; hovering a day gives its reading time and its number of sessions;
- **Reading rhythm**: one row per day of the week and one square per hour, darker at the times you read the most, with your busiest time;
- **Session length**: your typical session (half of your reading time went to sessions this long or shorter), your sessions by length (under 15 min, 15 to 30 min, 30 min to 1 h, 1 h or more) and the typical session of each week;
- **Genres and authors**: the six genres you read the most (each book counts under its main genre), their share of your reading time and their main authors;
- **Where your books stop**: of the books you started in the period, how many went past 25, 50 and 75 % and how many you finished, for all your books, your reading or your listening, next to the period before.

These figures come from BookOrbit, which counts days in your BookOrbit time zone.

The tab also lists your books, read with the same key:

- **In progress**, under the tiles: the five books you read most recently, then all of them (up to 25; BookOrbit shows the others), with their progress, the estimated time left at your pace, the last time you read them, whether you read or listen to them, and **Stalled** for a book left unopened for more than 14 days;
- **Up next in your series**: the next book of each series you started, as a row of covers;
- **History**, at the bottom: your finished reads, for all years or one year, with a summary (finished reads and your BookOrbit reading goal or your rereads, reading time, pages read, average rating) and a filter by how the read ended (**Finished**, **Skimmed**, **Abandoned**, with their number). Reads are grouped by month, 50 at a time (**Load more** for the next ones), with their dates, their number for a reread, how far an interrupted read went, their duration, sessions and rating.

Covers are served by Hubarr with your key. With **Read** access to BookOrbit, a book opens its BookOrbit page in Hubarr; a book removed from your library since you read it keeps its line, without a cover.

A **Reading statistics** widget, in the **Books** group of **Add a widget**, shows the current streak, the reading time of the last 7 days and the reading per day over 30 days (only the chart on a one-row widget); its link opens the tab.

Some details:

- the **BookOrbit** card of the profile is offered to accounts with at least the [**Personal**](./users.md#access-levels) access level on BookOrbit; the tab and the widget only show once a personal key is saved. **Personal** gives nothing else: the **Books** and **Requests** pages of BookOrbit need **Read** access. With only this tab, the **Activity** page shows it alone;
- days follow BookOrbit's calendar; the current streak counts from today, or from yesterday while nothing has been read today;
- BookOrbit is read at most once a minute, except the history, read when you open it or load more;
- with no reading over the year, the tab says so instead of showing empty charts.

## Monitoring

BookOrbit shows up on the [Monitoring](./monitoring.md) page: its status (the check validates the API key), its version and the updates published on GitHub.
