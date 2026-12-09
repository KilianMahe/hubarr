# Connect Lidarr

Hubarr drives one or more [Lidarr](https://lidarr.audio) instances (v2 or later, API v1) in a **Music** page: artist library, artist and album pages, artist search and addition, album releases and download queue.

## Add the instance

1. In Lidarr, copy the **API key** (_Settings → General → Security_).
2. In Hubarr, open **Settings → Services → Lidarr** and click **Add an instance**.
3. Enter a **name** ("Music", "Lidarr"…), the **URL** as Hubarr reaches it (for example `http://lidarr:8686` when both containers share a Docker network) and the API key.
4. **Test** checks the connection; save.

The instance URL identifier (slug) appears in addresses: `/medias/<slug>/musique`. With several instances, each one gets its own line under **Music** in the side menu, with its colour square. Like Radarr and Sonarr, access is granted per instance in **Settings → Users**: read access to browse, write access to monitor, search, add or delete. On mobile, **Music** is on the **More** page.

::: tip Network access
Hubarr calls Lidarr from its own container: `localhost` means Hubarr itself. Use the Docker service name or the host machine address.
:::

## Library

The **Music** page header shows the instance name, the artist count, the library size and whether the instance responds; with several instances, the selector next to **Music** switches instance on the same page.

- **Filters** (all, monitored, unmonitored, missing tracks, complete) as pill chips with counts, next to the search field on a computer.
- **Search** by artist name, disambiguation or genre (accents ignored), and **sort** by name, date added, size, album count or track count. The criteria are kept in the page address.
- **Square posters**: under each poster, the state dot and the tracks present out of the tracks expected (complete, partial, missing, unmonitored), and the album count; the bar shows track progress. The **bookmark** monitors or unmonitors the artist without opening it.
- **Add an artist** (button on a computer, floating **+** button on mobile): search Lidarr's metadata server by name (two letters at least). An artist already in the library opens its page; another one opens the form: root folder, quality profile, metadata profile, albums to monitor (all, future, missing, existing, latest, first or none) and **Search for missing albums**. The new artist's page opens once added.

## Artist page

Clicking an artist opens its page, at `/medias/<slug>/musique/<id>`: square poster, background art, track state, type, status, album count, size, genres and links (MusicBrainz, Discogs…), then the actions: **Search monitored albums**, **Monitor**, **Refresh and scan** and **Delete the artist** (with or without its files, and optionally added to the import exclusion list). On mobile, a bar fixed at the bottom carries these actions.

The biography follows, then the albums grouped by type (**Albums**, **EPs**, **Singles**…), most recent first: cover, year, tracks present and state. Each album is one line in a rounded card; it can be monitored or searched from its line, and clicking it opens its page.

## Album page

The album page (`/medias/<slug>/musique/albums/<id>`) shows the cover, the artist (link to its page, also in the breadcrumb), release date, type, length and size, then **Search this album** and **Monitor**. The tracks follow, per disc for a multi-disc release: number, title, length, and the quality of the file present (**FLAC**, **MP3-320**…) or **Missing**.

## Releases and queue

- **Releases** (`/medias/<slug>/musique/sorties`): monitored albums released in the last 14 days or expected in the next 90, in two blocks (**Upcoming**, then **Recent**) with their count, one album per line (cover, title and state, then artist, type and date). An album opens its page.
- **Queue** (`/medias/<slug>/musique/file-attente`): albums being downloaded or imported, with progress, time left, client, quality and Lidarr's messages, read again every 10 seconds, one album per line in a rounded card. An album opens its page; the bin removes the download, optionally from the client and adding the release to the blocklist.

## Administration

Administrators manage part of the instance's settings from Hubarr, with the same screens as [Radarr and Sonarr administration](arr-administration.md). They open from **Settings → Services → Lidarr**, with the instance's **Settings** icon (cog), or from the cog at the top of the **Music** page, whose **Back to** button then leads back to the page.

- **Profiles → Quality**: quality profiles (allowed qualities, cutoff, upgrades, custom format scores) and quality definitions (size limits per quality).
- **Profiles → Metadata profiles**: the album types (Album, EP, Single…), secondary types (Studio, Live, Compilation…) and release statuses (Official, Bootleg…) Lidarr keeps for an artist. Add a profile (from the template Lidarr provides), tick the types, edit or delete it.
- **General → Root folders**: the folders Lidarr stores music in. A Lidarr root folder has a **name** (the last folder of the path by default) and the **quality profile** and **metadata profile** given to the artists it receives; Hubarr suggests the default quality profile and the first metadata profile.

The other Lidarr settings (indexers, download clients, naming, backups…) stay in Lidarr's own interface.

## Elsewhere in Hubarr

- **[Calendar](./calendar.md)**: album releases of every Lidarr instance, with the **Albums** filter; an album opens its page.
- **[Stalled downloads](./stalled-downloads.md)**: a Lidarr queue item with a warning while it downloads shows up in **To do** (artist · album), with **Remove, blocklist and search**.
- **[Orphan files](./orphan-files.md#music-lidarr)**: the Lidarr root folders are walked for audio files no artist tracks; those Lidarr identifies can be imported.
- **[Automatic import](./auto-import.md#music-lidarr)**: a download Lidarr did not import is imported when Lidarr identifies its tracks, from the album that was grabbed.

## Troubleshooting

- **"Unable to reach Lidarr"**: the URL cannot be reached from the Hubarr container, or Lidarr is stopped. The page banner gives the cause.
- **No poster**: Hubarr shows the images Lidarr keeps in its cache (_MediaCover_); an artist just added gets its images once Lidarr has refreshed it.
- **Large library**: the list is cached and refreshed in the background; a change made in Hubarr shows up immediately, a change made in Lidarr within a minute.
