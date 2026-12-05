# First start

On first launch, Hubarr opens its setup wizard: until it is finished, every page leads back to it.

## 1. Language

Pick the interface language (French or English). It becomes the instance's default language.

## 2. Administrator account

Enter an e-mail address, an optional display name and a password of at least 8 characters, typed twice. The account is created and you are signed in right away.

The wizard closes as soon as this account exists: it cannot be reopened.

## 3. Services

All that is left is to connect your services (Radarr, Sonarr, qBittorrent…) from the [settings](./settings.md). Each service is tested before it is saved.

## Side menu

On a computer, the side menu is always visible; there is no top bar, each page carries its own title. From top to bottom:

- the logo, the version and the notification bell, then **Search…** (`Ctrl+K`);
- **Home**, **Discover**, **Calendar** and **Requests** (with the number of pending requests);
- **Library**: **Films** and **Series**, one line per Radarr or Sonarr instance, each with its colour square (a direct link when there is a single instance);
- **Pipeline**: **Downloads** (the page gathering every client, with the number of active downloads), **Indexers** (Prowlarr), **Subtitles** (Bazarr) and **Activity** (Tautulli, Tracearr, with the number of streams playing);
- the **Services** card: how many services respond, one segment per service and the first incident; a click lists every service, with a link to **Settings → Services** for administrators;
- your account, the settings and logout buttons, then the **ⓘ** button, which opens the [About page](#about-page), the light/dark button and the button that collapses the menu.

An unreachable service or instance gets a red dot next to its name.

The menu can be collapsed to a narrow column of icons, with the button at its bottom or the `[` key: each entry's name shows on hover, counters and incidents become a dot on the icon, and **Films**, **Series** or **Activity** open their instances in a small menu. Each browser remembers the choice.

Windows with tabs (a torrent's sheet, an indexer's sheet) keep the same size from one tab to the next: only their content scrolls. Behind any window, the page is dimmed and slightly blurred (no blur when the system asks to reduce transparency).

## Home

**Home** gathers five pages: **Dashboard**, **Discover**, **Explorer**, **Watchlist** and **Calendar**. On a computer, the side menu leads to the dashboard, Discover and the calendar, and Discover, Explorer and Watchlist are linked by tabs; on mobile the five pages form the bottom bar. Each page keeps its address (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). Discover, Explorer and Watchlist are shown when TMDB is configured, the calendar when Radarr or Sonarr is; Discover (with Explorer and Watchlist) and the calendar can be hidden in **Settings → Display**. The home page chosen in the settings (`/`, also opened by the logo) is unchanged.

## On mobile

The interface adapts to narrow screens:

- **Bottom bar**, on every screen: **Home**, **Films** and **Series** (the last instance you opened), **Calendar** and **More**. An entry whose service is not configured is hidden.
- **More** page: your account (profile, notifications, logout), global search, the **Services** card, then **Explore** (Discover, Requests), **Pipeline** (Downloads, Indexers, Subtitles, Activity) and **App** (Settings, About, light/dark). A page opened from there has a back button next to its title.
- **Page title and tabs**: there is no top bar; each page shows its title, and a service with several pages (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) shows them as tabs under the title, scrolling sideways. The main action (add a movie, a series, an indexer, an NZB) is a floating button above the bottom bar.
- **Settings**: on the **Settings** page, the tabs hold its groups and the section shown is named under the title. On a service's settings pages, the tabs hold the groups (profiles, integrations, general, system…): a tap on a group lists its pages.
- **Server tab** (Radarr, Sonarr): service version, library counters, other instance pages and commands. Service configuration opens from **Settings → Services**.
- **Search**: in a library, its own search field sits under the title; global search is on the dashboard (magnifier) and on the **More** page.
- **Long press** on a movie, a series or a torrent: it is selected; a bar at the top shows how many items are selected, "select all" and a way out of the selection, while the actions stay at the bottom. A short tap then adds or removes an item.
- **Pull down** at the top of a library or download list to refresh it.
- **Movie or series page**: the searches and refresh stay on the page, under the monitoring button; the floating button edits the movie, and on a series the lightning button gathers renaming, files and editing.
- Confirmation messages appear at the top of the screen.

## About page

The **About** page (`/a-propos`), open to every account from the **ⓘ** button at the bottom of the side menu (**About** on the mobile **More** page), gathers the version, the **Help** link (this documentation, in the interface language), the **Source code**, the **License** (AGPL-3.0-or-later), the notices and credits (Hubarr is inspired by Prismarr) and the notable open-source libraries Hubarr is built on. The sign-in screen keeps its own **Source code** link.

### New version notice

Administrators also see an **Updates** card on the About page. When a new version of Hubarr is published, a dot appears on the **ⓘ** button (on the **About** entry of the **More** page on mobile), and the card shows the new version, its publication date, its release notes and a link to the release on GitHub; the **New Hubarr version** [notification](./notifications.md) is sent once per version. Otherwise the card says whether Hubarr is up to date or why it is not checked.

Hubarr reads the latest release of its public GitHub repository along with the [services' updates](./monitoring.md#versions-and-updates), every 6 hours, and only when **Check for updates on GitHub** is ticked (**Settings → Automation → Monitoring**): unticked, Hubarr never contacts GitHub. Pre-releases are never offered, and a development version or a locally built image is never checked. Updating stays in your hands: pull the new image (see [Installation](./installation.md)).

## Signing in

The sign-in screen asks for the e-mail address and password. After **5 failures within 15 minutes**, sign-in is blocked for that account and IP address until the window ends. After 10 attempts on the same account from any address, each new attempt waits a delay that doubles (up to 1 minute), except from the addresses where the account has signed in within the last 30 days (see [Troubleshooting](./troubleshooting.md)).

"Remember me" keeps the session open for 7 days after your last visit, even after the browser is closed.

## Forgotten password

There is no reset by e-mail. From the machine that hosts Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

The command asks for the new password twice, without echoing it, then closes every session of the account.
