# Connect Plex

Hubarr talks to your [Plex Media Server](https://www.plex.tv) directly: its current streams and play history feed the [Activity](./activity.md) page, merged with the other sources, and movie and series pages get an **Open in Plex** link. Plex alone is enough for what is playing now and for statistics drawn from its history; Tautulli or Tracearr add what the history lacks (platforms, playback mode, concurrent streams).

## On the Activity page

Plex feeds the merged tabs of the [Activity](./activity.md) page (summary, now playing, statistics, history), for every account that can read Plex. Its server's name is the one used by the server filter.

- **Now playing**: Plex's streams, merged with the same streams seen by Tracearr or Tautulli, then its **Recently added** row (the last 16 movies, episodes and seasons, music and photos left out; click one to open its quick look when Plex knows its TMDB entry; read at most once a minute) and its **Libraries** (number of items and, for TV libraries, of episodes; refreshed every 5 minutes).

### My Plex

**My Plex** (`/activite/mon-plex`) shows your watch progress, when your Hubarr account is [linked to a Plex account](./users.md#plex-accounts) that has access to the server: **Continue watching** (movies and episodes you started, with a progress bar) and **Up next** (the next episodes of the series you are watching) in rows, then **Paused series** in a grid (a scrolling row on a phone): series you started and did not finish that are in neither row (Plex keeps a series in **Up next** while you watch it, 16 weeks by default). Click one to open its quick look. Without a linked account, a message says so. An account with the [**Personal**](./users.md#access-levels) access level only has this tab.

### Users

In the **Users** tab (accounts with **Write** access to Plex), a **Plex** section shows plays, watch time and viewers over the last 30 days, then a card per Plex user (the owner and the users the server is shared with) with their plays and watch time over 30 days, their last activity (their latest play in the history) and the account linked in Hubarr. The list stays light: a user's progress is only read when their page is opened. A card opens the user's page (`/activite/utilisateurs/plex/…`), laid out like yours: the same figures with their titles in progress and paused series, then their **Continue watching**, **Up next** and **Paused series**. The list is refreshed at most every 5 minutes, a user's page every minute.

### What the history gives

Plex's play history (movies and episodes; music is left out) is read for the last 365 days, up to the last 5,000 plays, and copied into Hubarr's database: after that, only new plays are read, and the history is read in full once a day (see [Activity](./activity.md)). The length of each title is read once, when its play is copied, so it stays known after the title leaves Plex. Plex records neither how long a play lasted, nor the platform, nor the playback mode: the watch time is estimated from the length of each title watched, and the start of a play from its end and that length. When Tracearr or Tautulli also saw the play, their figures win. Days and hours follow the time zone of the Hubarr server (`TZ`).

### How Hubarr reads each user's progress

Plex only gives the progress of the account whose token is used. Hubarr uses the service token for the owner and, for the users the server is shared with, the token plex.tv gives the server owner for each of them (the same way as Tautulli). These tokens stay in Hubarr's memory, are read again every 15 minutes, and never reach the browser. Hence the service must be configured with the **owner's** token. Plex Home managed users without a plex.tv account are not listed.

## Open in Plex

On a movie or series page (Radarr, Sonarr), a **Plex** link next to IMDb and TMDB opens the title in the Plex web app (`app.plex.tv`), when it is in one of your Plex libraries. Hubarr matches titles by their TMDB, TVDB or IMDb identifier, from an index of your movie and TV libraries read at most every 15 minutes: a title just added to Plex may take a few minutes to get its link. The link only shows to accounts allowed to read Plex.

## Watched

Movies and episodes you have watched on Plex are marked across Hubarr, as with [Tracearr](./tracearr.md#watched), once your Hubarr account is [linked to a Plex account](./users.md#plex-accounts) that has access to the server and your account can open **My Plex** (**Read** or **Personal** access):

- a **Watched** badge on movies, on their page and in the Radarr library (cards and list);
- the number of episodes watched on series (for example **7/10 watched**), on their page and in the Sonarr library, per season, and a **Watched** mark on each episode;
- in the [calendar](./calendar.md#month-and-day-list), releases you have already watched are dimmed, with a check mark;
- the same badges on the dashboard rows **Trending this week** and **Recently added to your library**.

Plex is read with your own token for the server (the owner's or the one plex.tv gives for a share), so these are your plays only. [Emby](./emby.md) and [Jellyfin](./jellyfin.md) work the same way with the user an administrator linked to your account. With several sources (Tracearr, Plex, Emby, Jellyfin), a title watched on any of them counts as watched. Movies are matched by TMDB id, series by TVDB or TMDB id: a title the media server knows only by another id is not marked. Each server's list is kept for 5 minutes per account; a server that does not answer is left out until the next read, without hiding the other sources. Hubarr only reads this state: it never marks a title as watched or unwatched on the server.

## Automatic languages

The audio track and subtitles a user picks on an episode can be carried over to the other episodes of the series, for each Plex user. See [Automatic languages](./plex-languages.md).

## Metadata of recent additions

An item added to Plex early, before its metadata is published, keeps a "TBA" title, an empty summary or no thumbnail until someone refreshes it by hand. The **Metadata of recent Plex additions** scheduled task (**Settings → Automation → Tasks**, disabled by default, every day at midnight once turned on) refreshes the metadata of every movie and every episode added to Plex since its last successful run: the episode alone, not its season or series, one item after the other so as not to load Plex. The first run covers the last 24 hours, and a run never goes back more than 7 days. When Plex does not answer, the run is shown as failed and the next one starts again from the same point. The task works quietly: it writes to the server log and sends no notification; **Run now** shows the number of items refreshed.

## Episodes still TBA

An episode that is still "TBA" once the 7 days covered by the task above are over is never picked up again. The **Plex episodes still TBA** scheduled task (**Settings → Automation → Tasks**, disabled by default, every Monday at 03:00 once turned on) goes through every episode of the Plex TV libraries, whatever its air date, and refreshes the metadata of each one whose title is still "TBA" or "TBD" (case and spaces ignored): the episode alone, one after the other so as not to load Plex. Plex's default titles ("Episode 5") do not count. The task works quietly: it writes to the server log and sends no notification; **Run now** shows the number of episodes refreshed.

## Configure the service

### With your Plex account

1. In Hubarr, open **Settings → Services → Plex** and click **Sign in with Plex**. A Plex window opens: sign in with the account that **owns** the server and authorize Hubarr.
2. Hubarr lists the servers this account owns (servers only shared with it are left out: their token gives access to neither history, nor streams, nor users). Pick the server, then one of its addresses: local first, then remote; the Plex relay is flagged, as it limits bandwidth.
3. **Use this server** fills in the URL and token and runs the test; save.

Hubarr keeps only the server's token, never your Plex account's. It shows in Plex under **Authorized Devices**: if you remove Hubarr there, or if Plex rejects the token, the **Activity** page asks you to sign in with Plex again from the settings. Signing in to Hubarr with Plex never replaces the service token.

### By hand

1. Find your **Plex token** (`X-Plex-Token`): in Plex Web, open any item's menu, **Get Info → View XML**; the address of the page that opens ends with `X-Plex-Token=…`. Use the server owner's token: version updates are only reported to the owner.
2. In Hubarr, open **Settings → Services → Plex**, enter the **URL** of the server (for example `http://plex:32400`) and the token.
3. **Test** checks the connection; save.

Once Plex is configured, you can also [import its users and let them sign in with Plex](./users.md#plex-accounts).

Plex is part of the [monitoring](./monitoring.md): status, latency, version and the update offered by the server.

Posters go through Hubarr and the token stays on the server: your browser never contacts your Plex server directly.
