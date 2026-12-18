# Connect Jellyfin

Hubarr reads your [Jellyfin](https://jellyfin.org) server's sessions: current streams, Direct Play or transcode, bandwidth split between local network and Internet. They show in the **Current media activity** dashboard widget and on the [Activity](./activity.md) page, merged with the other sources. Jellyfin 10.9 or later is required.

## On the Activity page

Jellyfin feeds the **Now playing** tab of the [Activity](./activity.md) page: its streams (poster, title, user and player, playback mode, codecs and quality, progress in minutes, **42 / 112 min**), merged with the same streams seen by Tracearr, then its **Recently added** row: the last 16 movies and episodes added to Jellyfin, with how long ago; click one to open its quick look when Jellyfin knows its TMDB entry (read at most once a minute). Jellyfin keeps no playback history without a plugin: for statistics and history, use [Tracearr](./tracearr.md) or [Tautulli](./tautulli.md).

- **My Jellyfin** (`/activite/mon-jellyfin`): your watch progress, once an administrator has [linked your Hubarr account to a Jellyfin user](./users.md#emby-and-jellyfin-users): **Continue watching** (with a progress bar) and **Up next** in rows, then **Paused series** in a grid (a scrolling row on a phone): series you started and did not finish that are in neither row. Click one to open its quick look. Without a linked account, a message says so. An account with the [**Personal**](./users.md#access-levels) access level only has this tab.
- **Users** (accounts with **Write** access to Jellyfin): a **Jellyfin** section with a card per active Jellyfin user, their last activity and the Hubarr account linked to them; a card opens the user's page (`/activite/utilisateurs/jellyfin/…`), laid out like yours, with their titles in progress and paused series (read only when the page is opened). The list is refreshed at most every 5 minutes, a user's page every minute.

Your titles in progress also show in the **Continue watching** dashboard widget, in a Jellyfin row. Jellyfin libraries are checked by [Orphan files](./orphan-files.md), like Plex and Emby.

## Watched

Once your account is linked to a Jellyfin user, the movies and episodes that user has watched are marked across Hubarr (library, movie and series pages, seasons and episodes, calendar, dashboard rows), as for [Plex](./plex.md#watched).

## Configure the service

1. In Jellyfin, create an **API key** (_Dashboard → API Keys_).
2. In Hubarr, open **Settings → Services → Jellyfin**, enter the **URL** (for example `http://jellyfin:8096`, with the base path if Jellyfin has one) and the key.
3. **Test** checks the connection; save.

Hubarr sends the key in the `Authorization: MediaBrowser Token="…"` header, which every Jellyfin accepts; the legacy `X-Emby-Token` header is not used. Posters go through Hubarr: your browser never contacts Jellyfin directly.
