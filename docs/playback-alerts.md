# Playback alerts

Hubarr watches the streams in progress on your media servers and sends a notification when they put too much load on the server or the connection: too many transcodes at once, total bandwidth too high, or a 4K file being transcoded.

Settings are in **Settings → Automation → Playback alerts** (`/admin/settings/automation/playback-alerts`, administrators). They apply to every account.

## Sources

Every minute, as long as at least one rule is on, Hubarr reads the streams of every configured service among [Plex](./plex.md), [Emby](./emby.md), [Jellyfin](./jellyfin.md), [Tautulli](./tautulli.md) and [Tracearr](./tracearr.md). A service that does not answer is left out of that reading.

A stream seen by several sources is **counted once**. Hubarr reads the media servers first (Plex, Emby, Jellyfin), then Tautulli and Tracearr, and drops a stream that matches one already counted:

- same Plex session (Plex and Tautulli);
- or same title (case, accents, punctuation and episode code ignored) watched by the same user or on the same player.

## Rules

| Rule                                 | Alert when                                                                                 | Default       |
| ------------------------------------ | ------------------------------------------------------------------------------------------ | ------------- |
| **Too many simultaneous transcodes** | the number of transcoded streams is above the limit (1 to 50)                              | off, limit 3  |
| **Total bandwidth exceeded**         | the combined bitrate of the streams is above the limit (1 to 10,000 Mbps)                  | off, 100 Mbps |
| **4K file transcoded**               | the video of a 4K file is transcoded (audio or subtitles alone being converted is ignored) | off           |

The 4K rule needs the resolution of the source file: Plex, Emby and Jellyfin always give it; Tautulli and Tracearr give it in recent versions.

## Notifications

Alerts are sent as the **Playback alert** event (on by default) to the [notification channels](./notifications.md) that have it ticked, and to the browsers of administrators who subscribed to it.

- A limit is notified **when it is crossed**: nothing more while it stays crossed, and again once it has gone back under the limit and is crossed again, at most once an hour.
- A transcoded 4K file is notified **once per stream**, with the user, the title and the player.

## Latest reading

The **Latest reading** card shows the streams, transcodes, total bandwidth and transcoded 4K files found at the last reading, the time, the sources read and the rules crossed. **Check now** takes a reading at once, even with every rule off: handy to set the limits from what your server actually does.
