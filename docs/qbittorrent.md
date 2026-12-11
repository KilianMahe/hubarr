# Connect qBittorrent

Hubarr drives [qBittorrent](https://www.qbittorrent.org) (4.x and 5.x): live torrent list, single and bulk actions, adding links and `.torrent` files, speed limits and a VPN card with [Gluetun](./gluetun). These screens are reserved for administrators.

## Configure the service

1. In qBittorrent, enable the **Web UI** (_Tools → Options → Web UI_) and note the username and password.
2. In Hubarr, open **Settings → Services → qBittorrent**, enter the **URL** (for example `http://qbittorrent:8080`), the username and the password.
3. **Test** checks the connection; save.

Behind a proxy that authenticates instead of qBittorrent (or with "Bypass authentication for clients on localhost/whitelisted subnets"), leave the username **or** the password empty: Hubarr then opens no session.

## The page

- **Header**: **Add**, then **Pause all** and **Resume all** as round buttons.
- **Statistics card**: download and upload speeds in large type with the connection dot, a **Speed limit** button (alternative speed limits; a round button on mobile), then free space, ratio, current session (volumes, duration) and, on large screens, all-time totals and session peaks; the VPN line comes last.
- **Filters**: states with their torrent count, in a left panel with categories and tags on screens 1600 px wide and more, as chips above the list (with category and tag fields) on smaller ones.
- **List**: refreshed every 3 seconds, sorted, filtered (state, category, tag, search) and paginated. Each torrent has a progress rail: blue while downloading, green when complete or seeding, orange when paused, red on error. Three views, in the **Display** menu as in Radarr and Sonarr: list (one card per torrent), table (default on a computer) and compact; on mobile, where search opens from a round button next to the title, the table view shows the cards. The page opens on the view and the state filter chosen in your **profile** (by default, table and all torrents), for qBittorrent, Transmission and Deluge alike; a view or filter picked on the page only lasts for the current visit. Sort and page size are remembered on the device.
- **Category badge**: a Radarr category (`movies`, `films`, `radarr`) or Sonarr category (`tv`, `series`, `sonarr`…) is clickable and opens the matching movie or series in Hubarr, across all instances.
- **Release page** (arrow icon, also with **Read** access): on a torrent of a Radarr or Sonarr category, opens the release page on its indexer in a new tab (Radarr and Sonarr's _Info URL_), found by the torrent hash on the instances you can read. Absent when Radarr or Sonarr do not know it (torrent added by hand, history cleared, finished torrent grabbed long ago).
- **Selection**: checkboxes (Shift+click for a range), or **Selection mode** (with **Select all**; on mobile, a round button or a long press, which shows the checkboxes), then resume, pause, recheck, change category or delete (with or without files).
- **Torrent details**: properties, files (editable priority), trackers and peers; pause or resume, recheck, reannounce, delete. The **More actions** panel offers force start, sequential download, first and last pieces first, rename, category and per-torrent speed limits.
- With **Read** access to the client, the details only show the **General** and **Files** tabs, without actions; the file priority is shown but cannot be changed. Trackers (their addresses carry your passkey) and peers stay hidden.
- **Add**: magnet links or `.torrent` URLs (one per line), `.torrent` files by drag and drop, category, save path (proposed as in qBittorrent: its default folder, or the folder of the chosen category), start now or paused. Cloud metadata addresses are refused.
- **Speed limits**: global limits in MB/s (empty = unlimited) and the alternative speed limits toggle.

## Troubleshooting

- **"Unable to reach qBittorrent"**: the URL is not reachable from the Hubarr container, or the Web UI is disabled.
- **Credentials refused**: qBittorrent bans an address after several failures; check the credentials and wait for the ban to expire.
- **Action refused**: qBittorrent's message is shown as is.
