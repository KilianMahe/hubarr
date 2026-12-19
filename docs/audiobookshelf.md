# Connect Audiobookshelf

[Audiobookshelf](https://www.audiobookshelf.org/) is a self-hosted audiobook and podcast server. Hubarr shows your audiobooks, their series and authors in the **Books** menu, your latest audiobooks and your listening in progress on the [home page](./dashboard.md), your own listening statistics on the [Activity](./activity.md) page, and follows its state and updates on the [Monitoring](./monitoring.md) page. Hubarr only **reads** Audiobookshelf: it never changes your books, your listening progress or your settings. Only **audiobook** libraries are used; podcast libraries are ignored. Audiobookshelf **2.26 and later** is supported (API keys appeared in that version).

## Configure the service

1. In Audiobookshelf, sign in as an administrator and open **Settings → Users** to create a **regular user** for Hubarr, with no **Can Update**, **Can Delete** or **Can Upload** permission. You can limit it to some libraries: Hubarr then only sees those.
2. Open **Settings → API Keys**, add a key for that user and check that it is **active**. Copy the key: Audiobookshelf only shows it once.
3. In Hubarr, open **Settings → Services → Audiobookshelf** and enter the **URL** as Hubarr reaches it (for example `http://audiobookshelf:80` when both containers share a Docker network, or `http://host:13378`) and the API key.
4. **Test** checks the key, then save.

The test warns, without refusing the key, when it grants more than Hubarr needs:

- **editing rights**: the user of the key can edit, delete or upload books; Hubarr never does, a regular user without these permissions is enough;
- **administrator key**: the key belongs to an Audiobookshelf administrator, who has every right on the server.

Access is granted in **Settings → Users** like the other services.

## Books pages

Audiobookshelf has its own row in the **Books** menu group, next to Chaptarr, BookOrbit and Audible, and in the switcher of the page header (on mobile, under the title). Its pages have four tabs:

- **Books**: the audiobooks of your libraries, as a grid, a wall, an extended list or a table (default view in your [profile](./overview.md), **Display preferences**). Search by title, author, narrator or series; filter by listening status (**Not started**, **In progress**, **Finished**) and by library; sort by date added, title, author, duration or last listened. The search and filters are kept in the address, so a link or the back button finds the same list again.
- **Listening**: the audiobooks you are listening to (last listened first, with their progress), then the next book of the series you have started.
- **Authors** and **Series**: search, sort by name, number of books or date added, and the same views. An author shows their portrait when Audiobookshelf has one; a series shows the cover of its first book and how many books you have finished.

A **book page** shows the cover, the authors (each opens the author page), the series and book number (opens the series page), the year, the duration and the narrators, then the summary, your listening (progress, position, start, end and last listening dates), the chapters with their start time, and the details: library, audio formats and files, size, publisher, language, ISBN, ASIN, genres, tags, abridged or explicit edition and date added. A **series page** lists its books in order, and an **author page** their audiobooks, most recently added first.

Some details:

- the pages follow the Audiobookshelf user that owns the API key: its libraries and its listening progress;
- only audiobooks are shown: podcast libraries, books without an audio file (ebook only) and books whose files are missing are left out; an author with no audiobook does not appear in **Authors**;
- nothing can be changed from Hubarr: no listening, no progress change, no editing;
- covers and portraits are served by Hubarr, and no file path on the server is shown;
- the library, the authors and the series are read from Audiobookshelf at most once a minute.

## Home page

Two widgets, in the **Books** group of **Add a widget** (they are not in the default layout):

- **Recently added audiobooks**: the last 20 audiobooks added to your libraries, most recent first, as a row of covers with the author;
- **Listening now**: the audiobooks you are listening to, last listened first, with a progress bar under each cover.

The **Indicators** widget also gets an **Audiobooks** tile: the number of books in your audiobook libraries, and how many libraries they come from.

Some details:

- the widgets and the tile follow the Audiobookshelf user that owns the API key: its libraries and its listening progress;
- podcast libraries are ignored; a book without an audio file (ebook only) or whose files are missing from the disk is left out of the widgets;
- covers are served by Hubarr, never by Audiobookshelf directly; a book without a cover shows a headphones icon;
- a cover opens the book page in Hubarr (see [Books pages](#books-pages));
- Audiobookshelf is read at most once a minute; **Listening now** is refreshed every minute while the page is open;
- a widget with nothing to show (no book, nothing in progress) hides itself.

## Listening statistics

The **My Audiobookshelf** tab of the [Activity](./activity.md) page (`/activite/mon-audiobookshelf`) shows your own listening statistics, read from Audiobookshelf with **your personal API key**. The key set in **Settings → Services → Audiobookshelf** stays the one of the widgets and the pages: it is not used here.

To add your key, have an Audiobookshelf administrator create an API key for **your own** Audiobookshelf user in **Settings → API Keys** (a user without **Can Update**, **Can Delete** or **Can Upload** is enough), then paste it in the **Audiobookshelf** card of your **profile** and click **Save**. Hubarr checks it with Audiobookshelf first: a key Audiobookshelf refuses is not saved. The card then shows the Audiobookshelf user of the key; the key itself is never shown again. **Remove key** deletes it, and the tab and the widget go away.

The tab first shows where you stand now:

- six tiles: listening time today and over the last 7 days (with the change from the 7 days before), the current streak of listening days (with the longest one over the last 12 months), the number of listening days over the last 12 months, the books finished (with the books in progress) and the average progress of the books you started;
- the listening time per day over the last 30 days;
- **In progress**: the five books you listened to most recently, then all of them, with their progress and the last time you listened to them.

Then, under **Over the period**, a selector picks the **Last 12 months** (the default) or one of the years you listened to Audiobookshelf, and the following blocks follow it:

- four summary tiles: the listening time (with the change from the period before, of the same length), the books finished in the period, the listening days out of the days of the period, and the longest streak of listening days (with the day it ended);
- a calendar of the period, one square per day, darker on the days you listened the most; hovering a day gives its listening time and its number of sessions;
- **Listening rhythm**: one row per day of the week and one square per hour, darker at the times you listened the most, with your busiest time;
- **Session length**: your typical session (half of your listening time went to sessions this long or shorter), your sessions by length (under 15 min, 15 to 30 min, 30 min to 1 h, 1 h or more) and the typical session of each week;
- **Genres and authors**: the six genres you listened to the most (each book counts under its first genre), their share of your listening time and their main authors.

At the bottom, **Finished books** lists the books you finished, grouped by the month you finished them, 20 at a time (**Show more** for the next ones), with their duration and the time you spent listening to them.

Covers are served by Hubarr with your key. With **Read** access to Audiobookshelf, a book opens its page in Hubarr.

A **Listening statistics** widget, in the **Books** group of **Add a widget**, shows the current streak, the listening time of the last 7 days and the listening per day over 30 days (only the chart on a one-row widget); its link opens the tab.

Some details:

- the **Audiobookshelf** card of the profile is offered to accounts with at least the [**Personal**](./users.md#access-levels) access level on Audiobookshelf; the tab and the widget only show once a personal key is saved. **Personal** gives nothing else: the **Books** pages of Audiobookshelf need **Read** access. With only this tab, the **Activity** page shows it alone;
- Audiobookshelf keeps your listening sessions but no statistics of its own: Hubarr computes them from those sessions, audiobooks only (podcast episodes are left out), with days in Hubarr's time zone (`TZ`);
- unlike BookOrbit, Audiobookshelf has no reading goal and does not record where a book was left off over time: the tab has no goal and no **Where your books stop**;
- the current streak counts from today, or from yesterday while nothing has been listened to today;
- Audiobookshelf is read at most once a minute;
- with no listening over the last 12 months, the tab says so instead of showing empty charts.

## Monitoring

Audiobookshelf shows up on the [Monitoring](./monitoring.md) page: its status (the check validates the API key), its version and the updates published on GitHub.
