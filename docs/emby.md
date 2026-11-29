# Connect Emby

Hubarr reads your [Emby](https://emby.media) server's sessions: current streams, Direct Play or transcode, bandwidth split between local network and Internet. They show in the dashboard activity widget and on the **Emby** page (`/emby`), the third source of the **Activity** switch next to Tautulli and Tracearr.

## Emby page

- **Now playing**: a summary line, then one card per stream (poster, title, user and player, playback mode, codecs and quality, progress in minutes, **42 / 112 min**), pushed by the live stream; click a card to open its details.
- **Recently added**: the last 16 movies and episodes added to Emby, with how long ago; click one to open its quick look when Emby knows its TMDB entry. The list is read at most once a minute.

## Configure the service

1. In Emby, create an **API key** (_Dashboard → Advanced → API Keys_).
2. In Hubarr, open **Settings → Services → Emby**, enter the **URL** (for example `http://emby:8096`) and the key. The `/emby` prefix is added if missing.
3. **Test** checks the connection; save.

Posters go through Hubarr: your browser never contacts Emby directly.
