# Orphan files

Over time, media folders collect files no application uses any more: a video Radarr or Sonarr never imported, an old version left behind, a subtitle whose video is gone, an empty season folder. The **Orphan files** page (`/fichiers-orphelins`, administrators) lists them, sorted by size.

The page is the **Orphan files** tab of the **Maintenance** page, at the end of the **Library** section of the side menu (on mobile: **More › Library › Maintenance**), for administrators with Radarr or Sonarr. The other tab is [Cleanup suggestions](./cleanup.md).

## How Hubarr finds them

Everything goes through the APIs; there is nothing to mount in the Hubarr container.

- **Folders**: Hubarr walks each root folder of every Radarr and Sonarr instance with their folder browser (one request per folder, a few at a time), down to `Series/Season/Subs`. Radarr and Sonarr already skip system folders (`@eaDir`, `$RECYCLE.BIN`, `lost+found`…). Hidden files (`.xxx`), `Thumbs.db` and `desktop.ini` are ignored.
- **Tracked files**: the movie file of each Radarr movie and the episode files of each Sonarr series.
- **Media servers**: the files of the Plex and Emby movie and TV libraries, when they are set up.

Hubarr only sees what the Radarr or Sonarr container sees.

## What is listed

| Kind                          | Meaning                                                                                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Untracked**                 | A video Radarr or Sonarr does not track. A folder of the root folder that matches no movie or series is listed once, with its files. The page says whether the media server knows the video. |
| **Missing from media server** | A video Radarr or Sonarr tracks, but that a media server covering its folder does not have: the library needs a scan.                                                                        |
| **Stray extra**               | A subtitle with no video of the same name, or an image or `.nfo` in a movie or series folder with no video.                                                                                  |
| **Unexpected file**           | Any other file: text, archive, leftover of a download…                                                                                                                                       |
| **Empty folder**              | A sub-folder with no file (the folder of a missing movie itself is not listed).                                                                                                              |

Not listed: subtitles of a video (same beginning of name, or in a `Subs` folder), images and `.nfo` of a folder with a video, and Plex extras (`Trailers`, `Featurettes`, `Behind The Scenes`… folders, or names ending in `-trailer`, `-featurette`…).

## Paths seen by the media server

Plex or Emby often see the same files under another path than Radarr and Sonarr (`/data/movies` and `/movies`, for example), because their containers mount the folders differently. In **Settings › Automation › Orphan files**, a **path mapping** gives, for a server, the prefix it sees and the prefix Radarr/Sonarr see.

Without a mapping set for a server, Hubarr **detects it** from the files both sides know (same folder and same file name); detected mappings are shown in the settings, and a click keeps one. When no library of a server overlaps the Radarr and Sonarr root folders, a banner asks you to set the mapping; whether videos are on that server then stays unknown.

## Computation

The computation runs in the background as the **Orphan files** scheduled task (**Settings › Automation › Tasks**, disabled by default), or from **Recompute** on the page. On a large library it takes a few minutes. The result is kept until the next computation. An unreachable Radarr or Sonarr instance is skipped and named in a banner; a folder that cannot be read is skipped, never counted as empty; an unreachable media server leaves its column unknown.

## The page

- Header: when the result was computed and how many folders were scanned, **Recompute**, and a button to the settings.
- Indicators: space used, untracked videos, videos missing from the media server, and extras, other files and empty folders (the last three filter the list). The **All / Movies / Series** filter picks Radarr or Sonarr. **Hide untracked** and **Hide empty folders**, on by default, take those entries out of the list and the totals (the choice is remembered by the browser; the untracked videos indicator keeps its count and shows them again). The list shows 50 entries per page.
- One line per entry: its path from the root folder, the instance, the movie or series whose folder holds it, the number of files of a folder, the date it was modified, its presence on the media server, its kind and its size.

## Actions

From the menu of a line:

- **Copy path**: copies the full path, as Radarr or Sonarr see it.
- **Import…** (untracked videos): opens the Radarr or Sonarr manual import, limited to the files of the entry; pick the movie, or the series and episodes, then import. Radarr or Sonarr move the file into their library.
- **Refresh media server** (videos missing from it): asks Plex or Emby to scan the folder of the entry.
- **Ignore**: the entry, and the content of a folder, is no longer listed. Ignored paths are in the settings, where they can be removed.

**Hubarr does not delete these files**: no Radarr, Sonarr, Plex or Emby API deletes an arbitrary file. Copy the path to delete it by hand.

Each action is recorded in the [activity log](./settings.md#activity-log) (**Orphan file ignored**, **Media server refreshed (orphan file)**, **Orphan file imported**), with the path and the instance.
