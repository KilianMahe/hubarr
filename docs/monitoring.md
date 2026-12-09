# Monitoring

The **Monitoring** page follows the availability of every configured service (except TMDB, an external API, and Gluetun) and every active Radarr/Sonarr instance, keeps their history and tells you when an update is out. It is reserved to administrators: open it from the **Services** entry of the side menu (**Infrastructure** group, the **More** page on mobile), which also shows how many of these services respond (same total as the **Online** tile), or go to `/monitoring`.

## How it works

Hubarr checks each service in the background, every 60 seconds by default, whether or not anyone has a page open. A check is the same request as the **Services** card and the **Test** button of the settings (`system/status` for the \*arr, `app/version` for qBittorrent…): it records whether the service answered and how long it took.

- **Status**: **Online** (answers in 750 ms or less), **Slow** (up to 2 seconds), **Very slow** (beyond), **Unreachable**, or **Unreachable (paused)** when Hubarr waits a little before retrying a service that stopped answering.
- **Uptime**: the share of successful checks over the last 24 hours, 7 days and 30 days.
- **History**: checks are kept in detail for 48 hours, then summed up by hour and kept 90 days. The history survives restarts.

## The page

At the top, four figures: services online, average uptime over 24 hours, average latency and number of updates available. **Refresh** runs a check of every service at once (updates included).

Below, one card per service or instance:

| Item        | Content                                                                                                                                                                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status      | Coloured dot and label; during an outage, how long ago it started.                                                                                                                                                                                                                          |
| Latency     | Response time of the last check.                                                                                                                                                                                                                                                            |
| Version     | Version installed, read from the service.                                                                                                                                                                                                                                                   |
| Update      | **Version x.y.z available**, with a link to the release notes when the information comes from GitHub.                                                                                                                                                                                       |
| Uptime      | 24 hours, 7 days and 30 days, each with a small gauge.                                                                                                                                                                                                                                      |
| Timeline    | One block per slice of the chosen period (30 minutes over 24 hours, 3 hours over 7 days, one day over 30 days): green when every check succeeded, orange for a partial outage, red when the service never answered, on the empty rail without checks. Hover or tap a block for its details. |
| **Latency** | Opens the average latency of the period as an area chart (a gap where no check succeeded).                                                                                                                                                                                                  |

The **24 h / 7 days / 30 days** switch changes the period of every timeline.

## Storage forecast

Below the services, the **Storage** section follows how full your volumes get and estimates when they will be full:

- the disks that hold a **root folder** of Radarr or Sonarr (every active instance, a disk seen by several instances counted once, as in the **Disk space** widget);
- the [TrueNAS](./truenas.md) **pools** (usable capacity, as TrueNAS shows it).

Hubarr records their usage **once an hour**, with the service checks, and keeps 90 days of readings. The trend is a straight line fitted through the readings of the last 30 days; it needs at least 24 hours of readings.

| Item           | Content                                                                                                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Usage          | Space used and total, percentage and bar (orange beyond 90 %, red when the volume is about to be full).                                                                                            |
| Growth         | Average space added per day over the period.                                                                                                                                                       |
| Estimated full | Date and days left, with **Filling soon** under the alert threshold; **Not filling up** when the trend is flat, going down or more than 5 years away; **Not enough readings yet** before 24 hours. |
| Chart          | Daily usage over the last 30 days, with the trend line.                                                                                                                                            |

The volumes closest to filling up come first. The **Storage forecast** dashboard widget (administrators) shows the same list in short.

## Versions and updates

The installed version is read once an hour, and again when a service comes back.

- **Radarr, Sonarr, Prowlarr, [Plex](./plex.md) and [TrueNAS](./truenas.md)** report their own updates: Hubarr shows the latest version they offer.
- For the other services (Bazarr, qBittorrent, Transmission, Deluge, SABnzbd, NZBGet, Tautulli, Emby, Jellyfin, Seerr, Tracearr), Hubarr compares the installed version with the **latest release published on GitHub** by the project (pre-releases excluded), checked every 6 hours.

Gluetun has no version to compare.

Hubarr's own new versions are checked at the same time, from its public repository: see [New version notice](./first-start.md#new-version-notice).

GitHub is contacted anonymously and only for the services you use (and Hubarr itself). Untick **Check for updates on GitHub** in the settings and Hubarr never contacts GitHub.

## Settings

The tune button of the page leads to **Settings → Automation → Monitoring** (`/admin/settings/automation/monitoring`), common to all administrators:

| Setting                         | Default | Use                                                                                                      |
| ------------------------------- | ------- | -------------------------------------------------------------------------------------------------------- |
| **Check interval**              | 60 s    | Time between two checks of each service (30 to 3,600 seconds).                                           |
| **Alert delay**                 | 5 min   | Continuous downtime before the **Service unreachable** notification (1 to 240 minutes).                  |
| **Check for updates on GitHub** | on      | See above.                                                                                               |
| **Storage alert**               | 30 days | **Storage almost full** is sent when a volume's estimated full date is closer than this (1 to 365 days). |

## Notifications

With [notifications](./notifications.md) set up, monitoring sends:

- **Service unreachable**, once per outage, after the alert delay: a short cut stays silent;
- **Service back** when a service that was reported unreachable answers again;
- **Update available**, once per new version;
- **New Hubarr version**, once per new version of Hubarr;
- **Storage almost full** when a volume's estimated full date is closer than the storage alert, at most once a week per volume.

An outage in progress when Hubarr restarts is picked up where it was: it is neither reported twice nor forgotten.
