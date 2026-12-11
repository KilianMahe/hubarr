# Connect Emby

Hubarr reads your [Emby](https://emby.media) server's sessions: current streams, Direct Play or transcode, bandwidth split between local network and Internet. They show in the dashboard activity widget and on the [Activity](./activity.md) page, merged with the other sources.

## On the Activity page

Emby feeds the **Now playing** tab of the [Activity](./activity.md) page: its streams (poster, title, user and player, playback mode, codecs and quality, progress in minutes, **42 / 112 min**), merged with the same streams seen by Tracearr, then its **Recently added** row: the last 16 movies and episodes added to Emby, with how long ago; click one to open its quick look when Emby knows its TMDB entry (read at most once a minute). Emby keeps no playback history without a plugin: for statistics and history, use [Tracearr](./tracearr.md) or [Tautulli](./tautulli.md).

- **My Emby** (`/activite/mon-emby`): your watch progress, once an administrator has [linked your Hubarr account to an Emby user](./users.md#emby-and-jellyfin-users): **Continue watching** (with a progress bar) and **Up next** in rows, then **Paused series** in a grid (a scrolling row on a phone): series you started and did not finish that are in neither row. Click one to open its quick look. Without a linked account, a message says so. An account with the [**Personal**](./users.md#access-levels) access level only has this tab.
- **Users** (accounts with **Write** access to Emby): an **Emby** section with a card per active Emby user, their last activity and the Hubarr account linked to them; a card opens the user's page (`/activite/utilisateurs/emby/…`), laid out like yours, with their titles in progress and paused series (read only when the page is opened). The list is refreshed at most every 5 minutes, a user's page every minute.

## Watched

Once your account is linked to an Emby user, the movies and episodes that user has watched are marked across Hubarr (library, movie and series pages, seasons and episodes, calendar, dashboard rows), as for [Plex](./plex.md#watched).

## Configure the service

1. In Emby, create an **API key** (_Dashboard → Advanced → API Keys_).
2. In Hubarr, open **Settings → Services → Emby**, enter the **URL** (for example `http://emby:8096`) and the key. The `/emby` prefix is added if missing.
3. **Test** checks the connection; save.

Posters go through Hubarr: your browser never contacts Emby directly.
