# Connect Emby

Hubarr reads your [Emby](https://emby.media) server's sessions: current streams, Direct Play or transcode, bandwidth split between local network and Internet. They show in the dashboard activity widget and on the **Emby** page (`/emby`), the third source of the **Activity** switch next to Tautulli and Tracearr.

## Emby page

The page has tabs: **Now playing** (`/emby`), **My Emby** and, for administrators, **Users**. An account with the [**Personal**](./users.md#access-levels) access level only has **My Emby**: `/emby` opens it, without tabs.

- **Now playing**: a summary line, then one card per stream (poster, title, user and player, playback mode, codecs and quality, progress in minutes, **42 / 112 min**), pushed by the live stream; click a card to open its details.
- **Recently added**: the last 16 movies and episodes added to Emby, with how long ago; click one to open its quick look when Emby knows its TMDB entry. The list is read at most once a minute.
- **My Emby** (`/emby/moi`): your watch progress, once an administrator has [linked your Hubarr account to an Emby user](./users.md#emby-and-jellyfin-users): **Continue watching** (with a progress bar) and **Up next** in rows, then **Paused series** in a grid (a scrolling row on a phone): series you started and did not finish that are in neither row. Click one to open its quick look. Without a linked account, a message says so.
- **Users** (administrators only, `/emby/utilisateurs`): a card per active Emby user with their last activity and the Hubarr account linked to them; a card opens the user's page, laid out like yours, with their titles in progress and paused series (read only when the page is opened). Emby keeps no playback history without a plugin: for watch time, use [Tracearr](./tracearr.md) or [Tautulli](./tautulli.md). The list is refreshed at most every 5 minutes, a user's page every minute.

## Watched

Once your account is linked to an Emby user, the movies and episodes that user has watched are marked across Hubarr (library, movie and series pages, seasons and episodes, calendar, dashboard rows), as for [Plex](./plex.md#watched).

## Configure the service

1. In Emby, create an **API key** (_Dashboard → Advanced → API Keys_).
2. In Hubarr, open **Settings → Services → Emby**, enter the **URL** (for example `http://emby:8096`) and the key. The `/emby` prefix is added if missing.
3. **Test** checks the connection; save.

Posters go through Hubarr: your browser never contacts Emby directly.
