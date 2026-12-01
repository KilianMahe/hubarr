# Connect Plex

Hubarr talks to your [Plex Media Server](https://www.plex.tv) directly: current streams, recently added and libraries on the **Plex** page (`/plex`), a source of the **Activity** switch next to Tautulli, Tracearr and Emby, and an **Open in Plex** link on movie and series pages. Tautulli stays the source of statistics and history; Plex alone is enough for what is playing now.

## Plex page

- **Your watch progress**, at the top of the page, when your Hubarr account is [linked to a Plex account](./users.md#plex-accounts) that has access to the server: **Continue watching** (movies and episodes you started, with a progress bar) and **Up next** (the next episodes of the series you are watching) in rows, then **Paused series** in a grid: series you started and did not finish that are in neither row (Plex keeps a series in **Up next** while you watch it, 16 weeks by default). Click one to open its quick look.
- **Now playing**: a summary line (Direct Play, Direct Stream, transcodes, bandwidth split between local network and Internet), then one card per stream (poster, title, user and player, playback mode, codecs and quality, progress in minutes, **42 / 112 min**), pushed by the live stream; click a card to open its details.
- **Recently added**: the last 16 movies, episodes and seasons added to Plex, with how long ago (music and photos are left out); click one to open its quick look when Plex knows its TMDB entry. The list is read at most once a minute.
- **Libraries**: each library with its number of items and, for TV libraries, of episodes; refreshed every 5 minutes.
- **Users' progress** (administrators only, second tab, `/plex/suivi`): plays, watch time and viewers over the last 30 days, then a card per Plex user (the owner and the users the server is shared with) with their plays and watch time over 30 days, titles in progress and paused series, and the account linked in Hubarr. A card opens the user's page, laid out like yours: the same figures, then their **Continue watching**, **Up next** and **Paused series**. Plays come from the server's history (up to the last 5,000); Plex does not record how long a play lasted, so the watch time is estimated from the length of each title watched. The list is refreshed at most every 5 minutes, a user's page every minute.

### How Hubarr reads each user's progress

Plex only gives the progress of the account whose token is used. Hubarr uses the service token for the owner and, for the users the server is shared with, the token plex.tv gives the server owner for each of them (the same way as Tautulli). These tokens stay in Hubarr's memory, are read again every 15 minutes, and never reach the browser. Hence the service must be configured with the **owner's** token. Plex Home managed users without a plex.tv account are not listed.

## Open in Plex

On a movie or series page (Radarr, Sonarr), a **Plex** link next to IMDb and TMDB opens the title in the Plex web app (`app.plex.tv`), when it is in one of your Plex libraries. Hubarr matches titles by their TMDB, TVDB or IMDb identifier, from an index of your movie and TV libraries read at most every 15 minutes: a title just added to Plex may take a few minutes to get its link. The link only shows to accounts allowed to read Plex.

## Automatic languages

The audio track and subtitles a user picks on an episode can be carried over to the other episodes of the series, for each Plex user. See [Automatic languages](./plex-languages.md).

## Configure the service

### With your Plex account

1. In Hubarr, open **Settings → Services → Plex** and click **Sign in with Plex**. A Plex window opens: sign in with the account that **owns** the server and authorize Hubarr.
2. Hubarr lists the servers this account owns (servers only shared with it are left out: their token gives access to neither history, nor streams, nor users). Pick the server, then one of its addresses: local first, then remote; the Plex relay is flagged, as it limits bandwidth.
3. **Use this server** fills in the URL and token and runs the test; save.

Hubarr keeps only the server's token, never your Plex account's. It shows in Plex under **Authorized Devices**: if you remove Hubarr there, or if Plex rejects the token, the **Plex** page asks you to sign in with Plex again from the settings. Signing in to Hubarr with Plex never replaces the service token.

### By hand

1. Find your **Plex token** (`X-Plex-Token`): in Plex Web, open any item's menu, **Get Info → View XML**; the address of the page that opens ends with `X-Plex-Token=…`. Use the server owner's token: version updates are only reported to the owner.
2. In Hubarr, open **Settings → Services → Plex**, enter the **URL** of the server (for example `http://plex:32400`) and the token.
3. **Test** checks the connection; save.

Once Plex is configured, you can also [import its users and let them sign in with Plex](./users.md#plex-accounts).

Plex is part of the [monitoring](./monitoring.md): status, latency, version and the update offered by the server.

Posters go through Hubarr and the token stays on the server: your browser never contacts your Plex server directly.
