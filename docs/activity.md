# Activity

The **Activity** page (`/activite`) brings together everything your media servers report: [Tracearr](./tracearr.md), [Tautulli](./tautulli.md), [Plex](./plex.md), [Emby](./emby.md) and [Jellyfin](./jellyfin.md). It has a single entry in the menu, the dock and the **More** page, shown as soon as one of these services is set up and shown in the menu. Its badge counts the current streams. It also shows your reading statistics on [BookOrbit](./bookorbit.md#reading-statistics) and your listening statistics on [Audiobookshelf](./audiobookshelf.md#listening-statistics), in its **My BookOrbit** and **My Audiobookshelf** tabs.

## One page, merged data

The page has tabs, at the top on a computer and in a row under the title on a phone. Four tabs merge every source your account can read:

- **Summary** (`/activite`): six tiles (plays, watch time and viewers today, plays and viewers over the last 30 days, then Tracearr's alerts over 7 days, or the current streams without Tracearr), the current streams with **See all**, the watching summary over a **week**, a **month** or a **year** (watch time, plays, viewers, transcoded share, top viewers, movies, shows and clients) and the latest plays with **See all**.
- **Now playing** (`/activite/en-cours`): one card per stream, refreshed every 10 seconds, then the latest additions of each media server (and Plex's libraries).
- **Statistics** (`/activite/statistiques`): over a week, a month or a year, for every viewer or one of them. Six tiles (plays, watch time, viewers, transcoded share, peak of concurrent streams, busiest day), then plays by day (by week over a year), by hour, by day of the week, by platform, the daily peak of concurrent streams, plays by viewer, the split between Direct Play, Direct Stream and transcode, and the top viewers, movies, shows and clients.
- **History** (`/activite/historique`): every play, most recent first, 25 at a time with **Load more**. A play opens its details: viewer (a link to their Tracearr profile when Tracearr knows them), sources, server, player and device, start and end, time watched out of the length, progress, **Watched**, quality, playback mode and bitrate when a source gives them; **Open the title** opens its quick look.

The other tabs belong to one application and only show when it is there. **My Plex**, **My Emby**, **My Jellyfin**, **My BookOrbit** and **My Audiobookshelf** come right after **Now playing**, the others after **History**:

- **My Plex**, **My Emby**, **My Jellyfin**: your own watch progress on each server (see [Plex](./plex.md#my-plex)).
- **My BookOrbit** (`/activite/mon-bookorbit`): your reading statistics on BookOrbit, now and over the last 12 months or a year of your choice, your books in progress, the next books of your series and your reading history, read with the personal API key of your profile (see [BookOrbit](./bookorbit.md#reading-statistics)). With only this tab, the page shows it alone.
- **My Audiobookshelf** (`/activite/mon-audiobookshelf`): your listening statistics on Audiobookshelf, now and over the last 12 months or a year of your choice, your books in progress and the books you finished, read with the personal API key of your profile (see [Audiobookshelf](./audiobookshelf.md#listening-statistics)). With only this tab, the page shows it alone.
- **Users**: Tracearr's users, with their profile, then the watch progress of every user of Plex, Emby and Jellyfin, for accounts with **Write** access to that source.
- **Comparison**: Tracearr's user comparison (see [Tracearr](./tracearr.md#comparison)).
- **Tautulli**: Tautulli's detailed statistics, charts, history, libraries and users (see [Tautulli](./tautulli.md#the-tautulli-tab)).

## Filter by server

When the sources know more than one server, a **All · Plex · Emby…** switch at the top right (under the title on a phone) keeps the four merged tabs to one server; the choice follows you from one tab to the other. Servers are recognised by their name: the server Tracearr names "Living room" and the Plex server whose name is "Living room" are the same one.

## How plays are merged

The same play is often reported several times: Tracearr, Tautulli and Plex all see a movie watched on Plex. Hubarr shows it once, with each source that saw it as a dot (and **3 sources** on the line). Two plays are the same when:

- they are about the same title (movie, or series and episode);
- they come from the same server, when both sources name it;
- their times overlap, give or take 10 minutes (Plex only dates the end of a play: its start is estimated from the length of the title);
- the viewer has the same name (case ignored); when the names differ, the plays are merged only if there is no other candidate.

Two plays from the same source are never merged. The merged play takes each field from the richest source: Tracearr, then Tautulli, then Plex, then Emby and Jellyfin.

The current streams are merged the same way. Only Tracearr can **stop a stream**: the button shows, for accounts allowed to write to Tracearr, on a stream Tracearr sees.

## Depth and freshness

Statistics, the summary and the history are computed by Hubarr from the history of each source over the last **365 days**, up to the last **5,000 plays per source** (the page says so when a source has more). Each source's history is copied into Hubarr's database: the first visit reads the whole period, then only the plays since the most recent one are asked for (at most once a minute), and each source is read in full once a day in the background to drop the plays deleted in it. The merged history is kept for one minute. A source that does not answer keeps its last copy; one that has never answered is left out until the next read, the page names it, and its plays are missing in the meantime. Days and hours follow the time zone of the Hubarr server (`TZ`).

Emby and Jellyfin keep no play history without a plugin: they feed the current streams, not the statistics.

## Access

Each tab only uses the sources the account can read. An account with the [**Personal**](./users.md#access-levels) access level on Plex, Emby or Jellyfin only has its **My Plex**, **My Emby** or **My Jellyfin** tab, whatever its access to Tracearr and Tautulli, which watch those servers; other tabs bring it back to the first one it can open. **Users** and the user profiles need **Write** access: to Tracearr for Tracearr's profiles, to Plex, Emby or Jellyfin for the progress of that server's users; links to a profile (statistics, summary, comparison, play details) only show with that access. **Comparison** only needs to read Tracearr. **My BookOrbit** needs at least the **Personal** access level on BookOrbit and a personal BookOrbit key saved in the profile. Likewise, **My Audiobookshelf** needs at least the **Personal** access level on Audiobookshelf and a personal Audiobookshelf key.

## Former addresses

The former pages of each service lead to the matching tab: `/tracearr…`, `/tautulli…`, `/plex…`, `/emby…`, `/jellyfin…` (including `…/moi` and `…/suivi`), so bookmarks keep working.
