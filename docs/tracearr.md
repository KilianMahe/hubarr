# Connect Tracearr

[Tracearr](https://github.com/connorgallopo/Tracearr) tracks the activity of your Plex, Jellyfin or Emby servers. Hubarr shows its current streams, statistics, charts, history and users, and compares the users. The page is open to every Hubarr user.

## Configure the service

1. In Tracearr, create a **public API key** (it starts with `trr_pub_`).
2. In Hubarr, open **Settings → Services → Tracearr**, enter the **URL** (for example `http://tracearr:3000`) and the key.
3. **Test** checks the connection; save.

## The page

The page is titled **Activity**; when Tautulli or Emby is also set up, a **Tautulli · Tracearr · Emby** switch (the services set up) at the top right (under the title on mobile) moves from one source to the other. One tab per part, at the top on a computer and in the bottom bar on mobile: **Summary** (`/tracearr`: counters, current streams as lines, the watching summary, last five plays), **Now playing**, **Statistics**, **History**, **Users** and **Comparison** (on mobile, the **Users** tab opens a menu with the list and the comparison).

- **Now playing**: one card per stream, with the server name, refreshed every 10 seconds. Tapping a stream opens its details: media, user and server, player and device, network, quality, stream decision and codecs per track, dynamic range, bitrate and progress; **Open the title** opens its preview when Tracearr knows it. Administrators also get **Stop playback**: after confirmation, Tracearr ends the stream and can show the viewer an optional message (up to 200 characters).
- **Watching** (Summary tab), over **7**, **30** or **90 days**, the same block as on the Tautulli page: watch time, plays, distinct viewers and share of transcoded plays (among plays whose playback mode Tracearr knows), then the top five viewers (a name opens their profile), most watched movies, most watched shows and clients (platforms). Like the comparison, it is computed from the history, up to the last 5,000 plays of the period (the page says so when there are more), and kept for 10 minutes.
- **Statistics**: plays and hours watched today, active users, plays over 30 days, users, violations over 7 days.
- **Charts** per period (7 days, 30 days, 1 year): plays over time, by hour, by day, by platform, concurrent streams, and the Direct Play / Direct Stream / transcode split. Each chart has a value scale; hover a bar (or tap it) to see its values per series and their total, with what is counted (for example **00h · 52 plays**, or streams for concurrent streams).
- **History**: 24 plays, then **Load more**. Clicking a play opens its details: user (link to their page), server, player and device, start and end, time watched out of the length, progress, **Watched**, and, when Tracearr gives them, quality, playback mode and bitrate; **Open the title** opens its quick look. The same window opens from the summary and from a user's page.
- **Users**: one card per user (initials, server, plays, last activity, trust score as a coloured bar), most recently active first, with a name search beyond six users. Tapping a card opens their **profile**: plays, hours watched, movies and episodes, last activity, platforms, most watched titles and their last 50 plays. Tracearr's public API has no per-user history, so these figures cover the server's last 500 plays (the profile says so when the history is longer). The profile address is a Hubarr token, renewed on every restart: the user's Tracearr id is never sent to the browser.

- **Comparison** ranks the users over **7 days**, **30 days**, **1 year** or **since the beginning**, by **plays** or by **watch time**: totals of the period (plays, watch time, active users), then one line per user with a bar proportional to the most active one, split by platform (the five most used, the rest under **Others**), their share of the total, watch time (or plays), movies and episodes, and the figures per platform. A name opens the user's profile. Tracearr's public API has no per-user totals, so Hubarr reads the history back to the start of the period, up to the last 5,000 plays (the page says so when the period has more); the result is kept for 10 minutes.

Hubarr uses Tracearr's v2 API when available and falls back to v1 otherwise.

## Watched

Hubarr can mark the movies and episodes you have watched, as recorded by Tracearr. Plex, Emby and Jellyfin can feed the same marks when your account is linked to them (see [Plex](./plex.md#watched)); with several sources, a title watched on any of them counts as watched.

1. An administrator links your Hubarr account to your Tracearr account: **Settings → Users**, **Edit**, **Tracearr account** (see [Users](./users.md#tracearr-account)). Your **Profile** (menu under your avatar) shows the linked account in its **Tracearr** card, which only appears when Tracearr is configured.
2. Hubarr imports your plays in the background (the card shows "Importing plays…", then the date of the last sync and the number of plays), then updates them every 15 minutes.
3. Then:
   - a **Watched** badge marks the movies you have watched, on their page and in the Radarr library (cards and list);
   - series show the number of episodes watched, for example **3/10 watched**, on their page and in the Sonarr library; each season shows its count and each episode watched is marked **Watched**;
   - in the [calendar](./calendar.md#month-and-day-list), releases you have already watched are dimmed, with a check mark;
   - on the dashboard, **Trending this week** and **Recently added to your library** carry the same badges (for a trending series, the number of episodes watched);
   - Discover shows a **Recommended for you** row, recommended from your latest plays (see [Discover](./discover.md#home-and-search)).

Only plays that Tracearr considers complete count. Specials are left out of a series' count. A Tracearr account can be linked to only one Hubarr account, so nobody sees what someone else watches; choosing **None** unlinks it and forgets the imported plays.

Administrators find a **Resynchronize** button on the card, which reimports the whole history of the linked accounts (useful after a library change in Tracearr).

This feature needs Tracearr's **v2 API**: only its history carries the TMDB ids of movies and filters plays by user. With an older Tracearr, the card says so. Movies are matched by TMDB id, series by TVDB id (Sonarr's) or TMDB id. Plays are stored in Hubarr's database (`tracearr_watch` table); the Tracearr id of your account is never sent to the browser.

## Activity source

If both Tautulli and Tracearr are configured, **Settings → Display → Activity source** picks the one feeding the activity widget; an unavailable service gives way to the other.
