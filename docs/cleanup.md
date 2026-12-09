# Cleanup suggestions

Movies and series that take up space without being watched, or that everyone has already watched, are easy to forget. The **Cleanup** page (`/nettoyage`, administrators) lists them, sorted by the space they would free, and lets you delete them, unmonitor them or exclude them. **Nothing is ever deleted automatically**: every action is confirmed.

The page is the **Cleanup** tab of the **Maintenance** page, at the end of the **Library** section of the side menu (on mobile: **More › Library › Maintenance**), for administrators with Radarr or Sonarr. The other tab is [Orphan files](./orphan-files.md).

## Where plays come from

- **Tracearr**: the plays Hubarr copies from Tracearr for the accounts linked to a Tracearr user (see [Tracearr](./tracearr.md)).
- **Plex**: the "watched" state and last play of every user of the Plex server (owner and shared users), read with each user's own token.

At least one of them must be set up: without plays, every title would look unwatched, so the page shows nothing. Emby and Tautulli are not used.

## Rules

Set in **Settings › Automation › Cleanup**:

- **Suggest what has not been watched for a long time** (on by default, 12 months): no play by anyone for N months. A title added during that period is not suggested, nor a series with an episode aired during that period (a new season has not had time to be watched yet).
- **Suggest what every chosen account has fully watched** (off by default): pick Hubarr accounts linked to Plex or Tracearr. A movie must be watched by each of them; a series is suggested as a whole when they have watched every season on disk (specials aside), otherwise season by season. An account counts as having watched a title when any of its sources says so. If a chosen account has no source left, the rule suggests nothing and the page says so.

Protections, which keep a title out of the list:

- **Protected tags**: Radarr and Sonarr tags, by name (case ignored);
- **Spared Seerr requests**: a title requested in Seerr less than N days ago (30 by default, 0 to turn off). If Seerr does not answer, the computation fails rather than suggesting a title that was just requested;
- **Excluded titles**: titles you excluded from the page; remove one from the list to see it again. Excluding a series also covers its seasons.

## Computation

The computation runs in the background as the **Cleanup suggestions** scheduled task (**Settings › Automation › Tasks**, disabled by default, every hour up to every 24 hours), or from **Recompute** on the page. The result is kept until the next computation. If a configured source (Plex, Seerr) does not answer, the computation fails and the previous result stays, with a banner: a partial view could make watched titles look unwatched. An unreachable Radarr or Sonarr instance is skipped and named in a banner.

## The page

- Header: when the result was computed, **Recompute**, and a button to the rules.
- Indicators: reclaimable space, number of suggestions, never watched, watched by everyone (the last two filter the list). Two filters: **All / Movies / Series** (seasons count as series; the indicators follow it) and **All / Never watched / Watched by everyone**. The list shows 50 titles per page.
- One line per title (or season): poster, instance, year, last play and who watched it, the reason, **Unmonitored** when the title is no longer monitored, and its size. Tap a line to select it; the menu of a line opens the title's page or starts an action.
- With a selection, the floating selection bar shows the selected size and applies **Delete**, **Unmonitor** or **Exclude** to all selected titles, one after the other.

## Actions

Each action opens a confirmation listing the titles concerned:

- **Delete**: removes the movie or series from Radarr or Sonarr, with its files (**Also delete the files**, ticked by default) and, if you tick it, its Seerr requests. A **season** always loses its files, and is unmonitored first so they do not come back; the series stays.
- **Unmonitor**: Radarr or Sonarr stop looking for a new release (for a season: that season only). Files stay.
- **Exclude**: the title is no longer suggested (see **Excluded titles** above).

Each action is recorded in the [activity log](./settings.md#activity-log) (**Title deleted (cleanup)**, **Title unmonitored (cleanup)**, **Title excluded from cleanup**), with the title, the instance and, for a deletion, the options and the size.
