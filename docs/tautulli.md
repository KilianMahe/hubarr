# Connect Tautulli

Hubarr shows your Plex server's activity through [Tautulli](https://tautulli.com): current streams, statistics, charts, history, libraries and users. The page is open to every Hubarr user.

## Configure the service

1. In Tautulli, copy the **API key** (_Settings → Web Interface → API_).
2. In Hubarr, open **Settings → Services → Tautulli**, enter the **URL** (for example `http://tautulli:8181`) and the API key.
3. **Test** checks the connection; save.

## The page

- **Header**: the page is titled **Activity**; when Tracearr or Emby is also set up, a **Tautulli · Tracearr · Emby** switch (the services set up) at the top right (under the title on mobile) moves from one source to the other. Two tabs, at the top on a computer and in the bottom bar on mobile: **Summary** (`/tautulli`: now playing and the watching summary) and **Statistics** (`/tautulli/statistiques`: filters, statistics, charts, history, libraries and users).
- **Now playing**: a summary line (streams, direct play, transcodes, bandwidth with LAN and WAN), then one card per stream (poster, title, user and player, a green **Direct Play**, blue **Direct Stream** or orange **Transcode** pill, codecs, quality, bitrate and network in monospace, progress in minutes, **42 / 112 min**, or as a percentage when the length is unknown), refreshed every 10 seconds; click to open the title's details (summary, genres, directors, cast, file details).
- **Watching** (Summary tab), over **7**, **30** or **90 days**: watch time, plays, distinct viewers and share of transcoded plays, then the top five viewers, most watched movies, most watched shows and clients (platforms), each with its plays and watch time. It covers the whole server, whatever the filters of the Statistics tab, and is kept for a minute.
- **Filters**: period (7, 30 or 90 days), metric (play count or duration) and user; they apply to statistics and charts.
- **Statistics**: four tiles (most watched movie, most watched show, most active user, peak concurrent streams, with the day and time of the peak) and the **Plays by day of the week** chart, movies in the accent colour and shows in orange; under **Details**, most watched and most popular movies and shows, most active users and platforms, most concurrent streams.
- **Charts**: plays over time (by media or stream type), by hour, by platform, by source and stream resolution, by user, and concurrent streams. Each chart has a value scale; hover a bar (or tap it) to see its values per series and their total.
- **History**: 25 plays, then **Load more**; **Libraries** and **Users**.

Posters go through Hubarr: your browser never contacts Tautulli or Plex directly.

## Troubleshooting

- **"Tautulli is unreachable"**: the URL is not reachable from the Hubarr container.
- **"Invalid Tautulli API key"**: copy Tautulli's API key again.
