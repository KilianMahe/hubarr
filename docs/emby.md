# Connect Emby

Hubarr reads your [Emby](https://emby.media) server's sessions: current streams, Direct Play or transcode, bandwidth split between local network and Internet. They show in the dashboard activity widget and on the **Emby** page (`/emby`), the third source of the **Activity** switch next to Tautulli and Tracearr.

## Emby page

- **Your watch progress**, at the top of the page, once an administrator has [linked your Hubarr account to an Emby user](./users.md#emby-user): **Continue watching** (with a progress bar) and **Up next** in rows, then **Paused series** in a grid: series you started and did not finish that are in neither row. Click one to open its quick look.
- **Now playing**: a summary line, then one card per stream (poster, title, user and player, playback mode, codecs and quality, progress in minutes, **42 / 112 min**), pushed by the live stream; click a card to open its details.
- **Recently added**: the last 16 movies and episodes added to Emby, with how long ago; click one to open its quick look when Emby knows its TMDB entry. The list is read at most once a minute.
- **Users' progress** (administrators only, second tab, `/emby/suivi`): a card per active Emby user with their titles in progress and paused series, and the Hubarr account linked to them; a card opens the user's page, laid out like yours. Emby keeps no playback history without a plugin: for watch time, use [Tracearr](./tracearr.md) or [Tautulli](./tautulli.md). The list is refreshed at most every 5 minutes, a user's page every minute.

## Configure the service

1. In Emby, create an **API key** (_Dashboard → Advanced → API Keys_).
2. In Hubarr, open **Settings → Services → Emby**, enter the **URL** (for example `http://emby:8096`) and the key. The `/emby` prefix is added if missing.
3. **Test** checks the connection; save.

Posters go through Hubarr: your browser never contacts Emby directly.
