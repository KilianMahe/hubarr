# Connect Seerr

Hubarr administers [Seerr](https://github.com/Fallenbagel/jellyseerr) (formerly Jellyseerr / Overseerr): user requests, accounts and permissions, settings, Radarr and Sonarr servers, jobs, cache and logs. These screens are reserved for administrators. Users with the **Request** level can [request titles from discover](./discover.md#request-with-seerr), as their own Seerr user; their requests page only lists their own requests (those of their Seerr user), and its **New request** button opens discover (a round **+** button on mobile).

## Configure the service

1. In Seerr, copy the **API key** (_Settings → General → API Key_).
2. In Hubarr, open **Settings → Services → Seerr**, enter the **URL** (for example `http://seerr:5055`) and the key.
3. **Test** checks the connection; save.

## Requests

In the menu, **Requests** opens the Seerr requests. With [BookOrbit](./bookorbit.md#book-requests) also shown, **Requests** is a group with one row for **Seerr** and one for **BookOrbit**, and a selector in place of **Seerr**, under the page title, switches to the book requests (on mobile, under the title).

The page opens on **Pending** requests, most recent first. State tabs with their counts (chips on mobile), type (movies or shows) and sort (request or modification date), kept in the page address, plus a field that filters the page by title or requester. Each line shows the poster, title, type, year (and **requested in 4K**), the requester and how long ago. A pending request has a single **Destination** picker, **● Server · Profile**, listing the profiles of each Radarr or Sonarr server set up in Seerr: it is prefilled with the request's server or the default one (the 4K server for a 4K request); a different choice is saved before **Approve** (the root folder follows the server). **Decline** sits next to it, and **Approve all (N)** approves every pending request shown, each with its destination; on mobile, it is in a **N requests to review** banner above the list. On a computer, other requests show their state as a coloured badge (available, in progress, partially available…); on mobile, as a dot and a label. The **⋯** menu **edits** a request (quality profile, root folder, Radarr or Sonarr tags, requester, seasons), **retries** an approved one and **deletes** any request. On a computer, **Users** opens the account list.

## Users

One line per user in a rounded card, with the number of users next to the title: initials, name, role badge, email, number of requests and registration date (a search field appears beyond six users); a click on the line or the name opens the user's page, and the bin deletes the account after confirmation. **Create user** (local), **Import from Jellyfin** (only accounts not imported yet are offered; both are in the **⋮** menu on mobile). A user's page gathers, as cards of setting rows, their settings (profile, regions and languages, quotas: limit and days side by side), password (at least 8 characters), **permissions** (dependent permissions are greyed out as in Seerr; 4K ones only appear when a 4K server exists), notifications and requests (one per line with a state badge); **Users** above the tabs leads back to the list, and each form has a **Cancel** button that restores the saved values. The owner account is never changed from Hubarr, and an administrator account cannot be deleted.

## Settings

Seerr's settings and system pages open from **Settings → Services → Seerr**, **Settings** button; a **Back to settings** button leads back, and two rows of tabs (settings, system, then their pages) switch between pages.

- **General** and **Default users**: application name and URL, regions and languages, filters, partial requests; login modes, default quotas and permissions.
- **Jellyfin**: read-only settings and **manual library scan**.
- **Services**: Radarr and Sonarr servers (add, test, edit, delete) and override rules.
- **Jobs & Cache**, **Logs**, **About**, **Updates** (release notes published on GitHub).

Settings pages are cards of setting rows (title on the left, field or switch on the right), with the save buttons on the right under the cards; servers and rules are listed one per line with **Default** and **4K** badges; jobs, cache and logs are tables in a rounded card, one item per line on mobile.

API keys (Seerr's, Jellyfin's and the Radarr/Sonarr servers') are never shown: the field displays `********`, and leaving it unchanged keeps the saved key.
