# Automatic languages (Plex)

Plex remembers the audio track and subtitles each user picks, but episode by episode: switching a series to English with French subtitles on one episode leaves the next ones on the default tracks. With **automatic languages**, Hubarr applies the same choice to the other episodes of the series, for that user only. The idea comes from [Plex-Auto-Languages](https://github.com/JourneyDocker/Plex-Auto-Languages) (MIT); Hubarr has its own implementation.

Settings are in **Settings → Automation → Automatic languages** (`/admin/settings/automation/plex-languages`, administrators). The feature needs the [Plex](./plex.md) service and is **off by default**.

## How it works

- **Playback**: when someone plays an episode, Hubarr reads the tracks chosen on it with that person's Plex token, and sets the matching tracks on the other episodes of the series. Changing tracks during playback is picked up too. A choice already applied is not applied again.
- **New episodes** (optional, on by default): when Plex adds an episode, each user gets the tracks of the last episode of the series they watched, if the new episode is within the range below. Users who have not watched the series are left alone.
- **Users**: the server owner and every user the Plex server is shared with, each with their own token (read on plex.tv, never sent to the browser). Each user's choices only change their own tracks.

Hubarr listens to Plex's events over a WebSocket connection. When the connection is not available, it checks current playback every 30 seconds instead; new episodes are then set up at the next playback. The state is shown under the section title: **Listening to Plex**, **Plex connection unavailable**, or **Stopped**.

## Matching tracks

For each episode, Hubarr picks the track closest to the one chosen:

- **Audio**: same language; an audio description or a commentary track only if that is what was chosen; then the same codec, the same channel layout and the same title score higher. When all candidates have the same title, a stereo track chosen prefers a surround one.
- **Subtitles**: same language, forced subtitles if forced ones were chosen, SDH (hearing impaired) if SDH were chosen; then the same title and codec. With subtitles off, only forced subtitles in the audio language are kept, otherwise subtitles are turned off.

An episode with no matching track keeps its own tracks.

## Settings

| Setting              | Meaning                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| Episodes updated     | **Following episodes of the show** (default), **Whole season** or **Whole show**                          |
| Follow subtitles too | Off: only the audio track is carried over                                                                 |
| Set up new episodes  | Applies the last watched episode's tracks to newly added episodes                                         |
| Notify each change   | Sends an **Automatic action** [notification](./notifications.md) for each series updated (off by default) |
| Users                | One switch per Plex user: off, their tracks are never changed                                             |

A Hubarr account linked to Plex (see [Plex accounts](./users.md#plex-accounts)) can also turn the feature off for itself in **Profile → Automatic languages**; the switch then appears off in the users list.

**Latest changes** lists the last 20 changes: series, user, tracks chosen, reference episode, trigger (playback or new episode) and number of episodes changed.
