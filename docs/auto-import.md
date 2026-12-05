# Automatic import

Radarr, Sonarr, Lidarr and Chaptarr sometimes finish a download without importing it: "Unknown Movie", "Unknown Series", "Unable to parse", "Found matching movie via grab history, but release was matched by ID"… The download then waits in the queue until someone opens the manual import. Hubarr can find these downloads and import them by itself, when the match is certain.

## Set it up

Everything is set in **Settings › Automation › Tasks**, on the **Radarr, Sonarr, Lidarr and Chaptarr automatic import** task (administrators):

- **Enabled** turns automatic import on as a whole, and **Frequency** sets how often it runs (every hour by default);
- **Instances handled** lists every enabled Radarr, Sonarr and Lidarr instance, and Chaptarr when it is set up: tick those to handle. None is ticked by default.

When the task is on, Hubarr runs on the ticked instances at the chosen frequency, and also shortly after a download gets stuck at import in one of their queues (spotted by the [stalled downloads](./stalled-downloads.md) check, every 2 minutes; once per download, the next attempts follow the task).

## How a file is matched

For every file of a download, Hubarr asks several sources and keeps the first answer:

1. the match of Radarr or Sonarr itself (manual import preview);
2. what the release was grabbed for (grab history);
3. the release name parser of Radarr or Sonarr, on the file name then the release name;
4. the exact title of a movie or series of the library, alternate titles included (accents, case and punctuation ignored); a movie must also match on the **year**.

For Sonarr, episodes come from the preview, otherwise from the parser (season and episode, absolute numbering or air date), matched against the series' episodes; a single-file download can fall back on the episodes of the grab.

A file is **left alone** when:

- two sources point to different movies, series or episodes;
- the release year differs from the movie's year;
- it is a sample;
- a movie download holds several video files;
- Radarr or Sonarr would still reject it once matched ("Not an upgrade for existing movie file(s)"…): Hubarr checks each file with the application before importing.

## Music (Lidarr)

For [Lidarr](./lidarr.md), the rule is stricter, with no parser nor title matching: a file is imported only when

- Lidarr itself identifies it in its manual import preview: artist, album, album release and tracks, **without any rejection** (Hubarr never overrides a Lidarr rejection such as "Album match is not close enough");
- and that album is the one the release was **grabbed** for (grab history).

Otherwise the file is left alone: **No certain match** (not identified), **Album found, tracks not identified**, **Rejected by the application**, **The clues disagree** (an album other than the grabbed one) or **No grab to compare the album with**. Just before importing, Hubarr reads Lidarr's preview again: a file whose identification changed in the meantime, or that Lidarr now rejects, is not imported. The import uses Lidarr's identification as is (`ManualImport` command).

## Books (Chaptarr)

For [Chaptarr](./chaptarr.md), the rule is the same as for Lidarr: a file is imported only when

- Chaptarr itself identifies it in its manual import preview: author, book and edition, **without any rejection** (Hubarr never overrides a Chaptarr rejection);
- and that book is the one the release was **grabbed** for (grab history).

Otherwise the file is left alone: **No certain match** (not identified), **Book found, edition not identified**, **Rejected by the application**, **The clues disagree** (a book other than the grabbed one) or **No grab to compare the album or book with**. Just before importing, Hubarr reads Chaptarr's preview again: a file whose book changed in the meantime, or that Chaptarr now rejects, is not imported. The import uses Chaptarr's identification as is (`ManualImport` command).

## Import command

The import itself goes the same way as the queue's manual import (`ManualImport` command, Radarr or Sonarr picks copy, hardlink or move).

## Preview and run now

Each line of **Instances handled** shows the instance's service and its last run (downloads imported), and a **Preview** button. The preview opens in a window, without leaving the settings: each download stuck at import, with for each file the movie or series and episodes kept and where the match comes from, or why the file is skipped. Nothing changes until you click **Run now**, which runs on that instance (even when it is not ticked) and then shows what was imported; **Refresh** reads the queue again.

## Activity log and notifications

Each import is recorded in the [activity log](./settings.md#activity-log) as an action of **Hubarr (automatic)**, with the instance, the release and the sources used; **Run now** is recorded under the administrator's name. With [notifications](./notifications.md) set up, each import sends an **Automatic action** notification that opens **Settings › Automation › Tasks**.
