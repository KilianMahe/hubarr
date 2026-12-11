# Connect Tautulli

Hubarr reads your Plex server's activity through [Tautulli](https://tautulli.com): its current streams and history feed the [Activity](./activity.md) page, with those of the other sources, and its detailed statistics, charts, libraries and users have their own **Tautulli** tab. Open to every Hubarr user who can read Tautulli, unless the account has the **Personal** level on a media server (see [Activity](./activity.md#access)).

## Configure the service

1. In Tautulli, copy the **API key** (_Settings → Web Interface → API_).
2. In Hubarr, open **Settings → Services → Tautulli**, enter the **URL** (for example `http://tautulli:8181`) and the API key.
3. **Test** checks the connection; save.

## The Tautulli tab

Tautulli feeds the merged tabs of the [Activity](./activity.md) page (summary, now playing, statistics, history): a play it records is merged with the same play seen by Tracearr or Plex. Its server's name, read from Tautulli, is the one used by the server filter. Its own **Tautulli** tab (`/activite/tautulli`) keeps what only Tautulli gives:

- **Filters**: period (7, 30 or 90 days), metric (play count or duration) and user; they apply to statistics and charts.
- **Statistics**: four tiles (most watched movie, most watched show, most active user, peak concurrent streams, with the day and time of the peak) and the **Plays by day of the week** chart, movies in the accent colour and shows in orange; under **Details**, most watched and most popular movies and shows, most active users and platforms, most concurrent streams.
- **Charts**: plays over time (by media or stream type), by hour, by platform, by source and stream resolution, by user, and concurrent streams. Each chart has a value scale; hover a bar (or tap it) to see its values per series and their total.
- **History**: 25 plays, then **Load more**; a play opens the title's details (summary, genres, directors, cast, file details). Then **Libraries** and **Users**.

Posters go through Hubarr: your browser never contacts Tautulli or Plex directly.

## Troubleshooting

- **"Tautulli is unreachable"**: the URL is not reachable from the Hubarr container.
- **"Invalid Tautulli API key"**: copy Tautulli's API key again.
