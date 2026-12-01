# Monitoring

The **Monitoring** page follows the availability of every configured service (except TMDB, an external API, and Gluetun) and every active Radarr/Sonarr instance, keeps their history and tells you when an update is out. It is reserved to administrators: open it from the **Services** card at the bottom of the side menu (**Monitoring**), or go to `/monitoring`.

## How it works

Hubarr checks each service in the background, every 60 seconds by default, whether or not anyone has a page open. A check is the same request as the **Services** card and the **Test** button of the settings (`system/status` for the \*arr, `app/version` for qBittorrent…): it records whether the service answered and how long it took.

- **Status**: **Online** (answers in 750 ms or less), **Slow** (up to 2 seconds), **Very slow** (beyond), **Unreachable**, or **Unreachable (paused)** when Hubarr waits a little before retrying a service that stopped answering.
- **Uptime**: the share of successful checks over the last 24 hours, 7 days and 30 days.
- **History**: checks are kept in detail for 48 hours, then summed up by hour and kept 90 days. The history survives restarts.

## The page

At the top, four figures: services online, average uptime over 24 hours, average latency and number of updates available. **Refresh** runs a check of every service at once (updates included).

Below, one card per service or instance:

| Item        | Content                                                                                                                                                                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status      | Coloured dot and label; during an outage, how long ago it started.                                                                                                                                                                                                             |
| Latency     | Response time of the last check.                                                                                                                                                                                                                                               |
| Version     | Version installed, read from the service.                                                                                                                                                                                                                                      |
| Update      | **Version x.y.z available**, with a link to the release notes when the information comes from GitHub.                                                                                                                                                                          |
| Uptime      | 24 hours, 7 days and 30 days.                                                                                                                                                                                                                                                  |
| Timeline    | One block per slice of the chosen period (30 minutes over 24 hours, 3 hours over 7 days, one day over 30 days): green when every check succeeded, orange for a partial outage, red when the service never answered, grey without checks. Hover or tap a block for its details. |
| **Latency** | Opens the average latency of the period as an area chart (a gap where no check succeeded).                                                                                                                                                                                     |

The **24 h / 7 days / 30 days** switch changes the period of every timeline.

## Versions and updates

The installed version is read once an hour, and again when a service comes back.

- **Radarr, Sonarr, Prowlarr, [Plex](./plex.md) and [TrueNAS](./truenas.md)** report their own updates: Hubarr shows the latest version they offer.
- For the other services (Bazarr, qBittorrent, Transmission, Deluge, SABnzbd, NZBGet, Tautulli, Emby, Seerr, Tracearr), Hubarr compares the installed version with the **latest release published on GitHub** by the project (pre-releases excluded), checked every 6 hours.

Gluetun has no version to compare.

GitHub is contacted anonymously and only for the services you use. Untick **Check for updates on GitHub** in the settings and Hubarr never contacts GitHub.

## Settings

The tune button of the page leads to **Settings → Automation → Monitoring** (`/admin/settings/automation/monitoring`), common to all administrators:

| Setting                         | Default | Use                                                                                     |
| ------------------------------- | ------- | --------------------------------------------------------------------------------------- |
| **Check interval**              | 60 s    | Time between two checks of each service (30 to 3,600 seconds).                          |
| **Alert delay**                 | 5 min   | Continuous downtime before the **Service unreachable** notification (1 to 240 minutes). |
| **Check for updates on GitHub** | on      | See above.                                                                              |

## Notifications

With [notifications](./notifications.md) set up, monitoring sends:

- **Service unreachable**, once per outage, after the alert delay: a short cut stays silent;
- **Service back** when a service that was reported unreachable answers again;
- **Update available**, once per new version.

An outage in progress when Hubarr restarts is picked up where it was: it is neither reported twice nor forgotten.
