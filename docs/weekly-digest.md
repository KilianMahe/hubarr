# Weekly digest

The weekly digest (`/resume-semaine`, **Weekly digest** in the side menu, on the **More** page on mobile) sums up the last seven days: what arrived in your libraries and what was watched the most. It is open to every account and only shows the services and instances the account can read; the entry appears as soon as one of Radarr, Sonarr, Lidarr, Chaptarr, Tracearr, Tautulli or Plex is set up.

## Imports of the week

The tiles at the top count the **movies**, **episodes**, **albums** and **books** imported during the week, then one row of posters per kind:

- **Movies**: the movies Radarr imported from a download, on every instance;
- **Series**: the series that got new episodes, with the number of episodes imported (a new episode of a series you already follow counts);
- **Albums**: the albums Lidarr imported tracks for, with the artist;
- **Books**: the books and audiobooks Chaptarr imported, with the author.

Hubarr reads the import history of each instance (Radarr and Sonarr _download imported_, Lidarr _track file imported_, Chaptarr _book file imported_): a title only added to a library, without a file yet, does not count. A movie or a series opens its quick look; an album its [album page](./lidarr.md#album-page), a book its [book page](./chaptarr.md). When an instance does not respond, a banner names it and the rest of the section stays. Each row shows up to 24 titles, the most recent first; the tile counts them all.

## Most watched

Watch time, plays and the five most watched movies and series of the last seven days, from a single source so that a play is never counted twice: [Tracearr](./tracearr.md), otherwise [Tautulli](./tautulli.md), otherwise [Plex](./plex.md) (its own play history). The page names the source used. Viewers and clients are not shown here, since every account can open the page.

## On the home page

The **Week in review** widget (**Add a widget** on the [home page](./dashboard.md#extra-widgets)) sums the digest up: imports and hours watched, the tiles, then the posters of the week's imports, depending on its size.

## Weekly notification

Administrators get the digest as a **Weekly digest** notification: tick it in the **Events** of a channel (off by default), or in **Profile → Notifications** for browser notifications. It sends the number of movies, episodes, albums and books imported and the most watched title, and opens the page on click.

The day and the time are set in the **Weekly digest** card of **Settings → Notifications** (Monday, 9:00 by default, in the time zone of the Hubarr server, `TZ`); the card shows the next send. If Hubarr is restarted less than six hours after the time of the digest, the digest is sent on start-up; it is never sent twice for the same week. Without any channel or device that ticked it, Hubarr does not compute it.
