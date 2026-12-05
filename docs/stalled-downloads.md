# Stalled downloads

Hubarr spots downloads that stop progressing and puts them in the **To do** block of the [dashboard](./dashboard.md#to-do), with what you need to deal with them.

## What counts as stalled

Hubarr checks the download clients and the Radarr, Sonarr, Lidarr and Chaptarr queues every 2 minutes, in the background:

- **qBittorrent**: a torrent qBittorrent itself reports as stalled (`stalledDL`);
- **Transmission and Deluge**: a torrent that is downloading, incomplete, with no source and no speed;
- **Radarr, Sonarr, Lidarr and Chaptarr**: a queue item with a warning while it downloads (for Lidarr, the line shows the artist and the album; for Chaptarr, the author and the book). Imports blocked after the download stay on their own **To do** line (**Open the queue**).

A torrent and the queue item that follows it (same download) show up as one line. Usenet failures are handled by Radarr, Sonarr, Lidarr and Chaptarr themselves (failed download handling).

A download becomes **stalled** after **30 minutes** without progress (adjustable). The first time Hubarr saw it is kept in the database: the delay survives a restart. A line goes away by itself as soon as the download moves again. While a client or an instance does not answer, its lines are kept as they were.

## In To do

Each line shows the download, its progress, the client or instance, how long ago it stalled and, when there is one, the Radarr, Sonarr, Lidarr or Chaptarr warning. Its menu offers, depending on your rights:

| Action                           | Effect                                                                                                                                                                                                 | Right needed                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| **Retry**                        | Asks the client to contact the trackers again (reannounce). The delay starts over.                                                                                                                     | Write on the torrent client                              |
| **Remove, blocklist and search** | For a download followed by Radarr, Sonarr, Lidarr or Chaptarr: removes it from the client, blocklists the release and starts a new search. A confirmation is asked first (the focus is on **Cancel**). | Write on the Radarr, Sonarr or Lidarr instance, Chaptarr |
| **Ignore**                       | Hides the line until the download is no longer stalled.                                                                                                                                                | One of the two rights above                              |

An account only sees the lines of the clients or instances it can read.

## Settings

**Settings → Automation → Stalled downloads** (administrators):

| Setting                   | Default | Use                                                                                                                                                                           |
| ------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Stalled after**         | 30 min  | Time without progress before the download is reported (1 to 1,440 minutes).                                                                                                   |
| **Replace automatically** | off     | For a download followed by Radarr, Sonarr, Lidarr or Chaptarr: remove, blocklist and search again on its own, after the extra delay. Each replacement is logged and notified. |
| **Extra delay**           | 60 min  | Time left after the report before the automatic replacement (15 to 1,440 minutes).                                                                                            |

**Check now** runs a check at once.

## Notifications

With [notifications](./notifications.md) set up, a download is reported once when it becomes stalled (**Stalled download**), and each automatic replacement is sent as an **Automatic action**.
