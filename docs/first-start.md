# First start

On first launch, Hubarr opens its setup wizard: until the administrator account exists, every page leads back to it. The wizard has five steps, shown at the top of the screen.

## 1. Welcome

The welcome screen presents what Hubarr covers: libraries (Radarr, Sonarr, Lidarr, Chaptarr), discover and requests (TMDB, Seerr), downloads (torrent and Usenet clients, Gluetun), indexers and subtitles (Prowlarr, Bazarr), activity (Plex, Emby, Jellyfin, Tautulli, Tracearr) and monitoring (service availability, TrueNAS, notifications, weekly digest).

The wizard opens in your browser's language when Hubarr supports it, in English otherwise. Pick the interface language at the top right, each language listed by its own name: it becomes the instance's default language. As long as no language has been chosen, each browser gets its own.

## 2. Administrator account

Enter an e-mail address, an optional display name and a password of at least 8 characters, typed twice. The account is created and you are signed in right away.

From then on, the first two steps are closed for good: the following ones are ordinary administrator pages.

## 3. Services

Connect the services you use: this is the services list of the [settings](./settings.md), with the address and key of each service, a connection test before saving, and several instances for Radarr, Sonarr and Lidarr. The step is optional: **Skip this step** moves on while nothing is connected, **Continue** once a service is.

## 4. Preferences

Choose the page opened on arrival, the time zone (the server's by default) and the date and time formats; a preview shows the result. Nothing is saved if you change nothing. The theme stays a choice of each browser (button at the top right), and the rest of the display (menu, dock, refresh rates, home layout) is set in **Settings → Display**.

## 5. Done

A summary lists the connected services (with the number of instances when there are several), then **Go to home** or **Open settings** (users, notifications, backup…).

The **Services**, **Preferences** and **Done** steps stay open to administrators at `/setup/services`, `/setup/preferences` and `/setup/fin`.

## Side menu

On a computer, the side menu is always visible; there is no top bar, each page carries its own title. From top to bottom:

- the logo and the version, then the **global search** magnifier (`Ctrl+K`) and the notification bell, side by side;
- **Home**, **Discover**, **Calendar**, **Weekly digest** and **Requests**;
- **Library** (**Libraries** when it holds several entries): **Films** and **Series**, one line per Radarr or Sonarr instance, each with its colour square (a direct link when there is a single instance), **Music**, **Books** and **Maintenance** (administrators);
- **Pipeline**: **Downloads** (the page gathering every client), **Indexers** (Prowlarr), **Subtitles** (Bazarr) and **Activity** (Tautulli, Tracearr, Plex, Emby, Jellyfin);
- **Infrastructure**: **TrueNAS** and **Services** (administrators: how many services respond, a link to **Monitoring**);
- at the bottom, your account (avatar, name and role), then the **Settings** button (administrators) and the light/dark button.

The entry of the current page is highlighted. Counters sit in a small pill at the right of their entry: pending requests, active downloads and the live download speed (**↓ 22 MB/s**), streams playing (with a green dot), the number of films or series of each instance, and how many services respond. An unreachable service or instance, or a **Services** count with an incident, turns red. A service that is disabled, or unticked **In the menu** in **Settings → Display**, does not appear.

Each account can also arrange its own menu under **In the menu** (**Profile → Display preferences**, or **Customize menu** on the mobile **More** page): reorder the **Library**, **Pipeline** and **Infrastructure** sections, and the entries within each section (an entry stays in its section), by dragging a row by its handle or with the Move up/Move down buttons; hide an entry or a whole section with its eye button. **Home** always stays at the top. **Default menu** brings back the default order with everything shown. The choice follows your account on every device and changes nothing for other accounts. It only applies to the entries your account sees: an entry hidden in **Settings → Display** or that your account cannot read never comes back, and a service enabled later shows up at its default place. The same arrangement applies to the side menu on a computer and to the **More** page on mobile.

A click on your account opens its menu: **My profile**, **About** (the [About page](#about-page), with a dot when a new version is out), **Collapse sidebar** and **Sign out**.

The menu can be collapsed to a narrow column of icons, from the account menu or with the `[` key: each entry's name shows on hover, counters and incidents become a dot on the icon, and **Films**, **Series** or **Activity** open their instances in a small menu. Each browser remembers the choice. On a window narrower than 1280 px, the menu is collapsed by itself; `[` opens it for the session without changing the saved choice.

Windows with tabs (a torrent's sheet, an indexer's sheet) keep the same size from one tab to the next: only their content scrolls. Behind any window, the page is dimmed and slightly blurred (no blur when the system asks to reduce transparency).

## Home

**Home** gathers five pages: **Dashboard**, **Discover**, **Explorer**, **Watchlist** and **Calendar**. On a computer, the side menu leads to the dashboard, Discover and the calendar, and Discover, Explorer and Watchlist are linked by tabs; on mobile, the dashboard and the calendar are in the dock, and Discover is on the **More** page. Each page keeps its address (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). Discover, Explorer and Watchlist are shown when TMDB is configured, the calendar when Radarr or Sonarr is; Discover (with Explorer and Watchlist) and the calendar can be hidden in **Settings → Display**. The home page chosen in the settings (`/`, also opened by the logo) is unchanged.

## On mobile

The interface adapts to narrow screens:

- **Dock**, a floating bar at the bottom of every screen: up to four pinned entries, then **More**. By default **Home**, **Films** and **Series** (the last instance you opened), **Calendar**; each account picks its own under **In the dock** (**Profile → Display preferences**, also in **Settings → Display** for administrators): any entry of the menu, in the order you choose (drag a row by its handle, or use the Move up/Move down buttons). The choice follows your account on every device. The current page is shown as a coloured pill with its name, the others as icons. A pinned entry whose service is not configured, or that is hidden from the menu, is left out of the dock but stays pinned, marked **Unavailable**, until you remove it. The dock steps aside during a multiple selection and on a movie or series page, which has its own action bar.
- **More** page: notifications and global search next to the title, a card with your account (profile, **Settings** for administrators, sign out), then cards with counters: **Explore** (Discover, Weekly digest, Requests), **Libraries** (Films, Series, Music, Books, one line per instance, and Maintenance for administrators), **Pipeline** (Downloads, Indexers, Subtitles, Activity), and **Infrastructure** (TrueNAS, Services for administrators). Administrators see how many services are not enabled, with **Manage** leading to **Settings → Services**. At the bottom, **App** (About, light/dark) and the version. A page opened from there has a back button next to its title. The cards follow your menu (**In the menu**): sections and entries in the order you chose, hidden ones left out; **Explore** holds the top of the menu (without Home and Calendar, which are in the dock). **Customize menu**, under the cards, opens the same window as the profile, full screen. An entry pinned in the dock stays there even when you hide it from your menu.
- **Page title and tabs**: there is no top bar; each page shows its title, and a service with several pages (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) shows them as tabs under the title, scrolling sideways. The main action (add a movie, a series, an indexer, an NZB) is a round floating button above the dock.
- **Settings**: on the **Settings** page, the tabs hold its groups and the section shown is named under the title. On a service's settings pages, the tabs hold the groups (profiles, integrations, general, system…): a tap on a group lists its pages.
- **Server tab** (Radarr, Sonarr): service version, library counters, other instance pages and commands. Service configuration opens from **Settings → Services**.
- **Search**: in a library, its own search field sits under the title; global search is on the dashboard (magnifier) and on the **More** page.
- **Long press** on a movie, a series or a torrent: it is selected; a bar at the top shows how many items are selected, "select all" and a way out of the selection, while the actions stay at the bottom. A short tap then adds or removes an item.
- **Pull down** at the top of a library or download list to refresh it.
- **Movie or series page**: the searches and refresh stay on the page, under the monitoring button; the floating button edits the movie, and on a series the lightning button gathers renaming, files and editing.
- Confirmation messages appear at the top of the screen.

## About page

The **About** page (`/a-propos`), open to every account from **About** in the account menu at the bottom of the side menu (**About** on the mobile **More** page), gathers the version, the **Help** link (this documentation, in the interface language), the **Source code**, the **License** (AGPL-3.0-or-later), the notices and credits (Hubarr is inspired by Prismarr) and the notable open-source libraries Hubarr is built on. The sign-in screen keeps its own **Source code** link.

### New version notice

Administrators also see an **Updates** card on the About page. When a new version of Hubarr is published, a dot appears on your account at the bottom of the side menu and on **About** in its menu (on the **About** entry of the **More** page on mobile), and the card shows the new version, its publication date, its release notes and a link to the release on GitHub; the **New Hubarr version** [notification](./notifications.md) is sent once per version. Otherwise the card says whether Hubarr is up to date or why it is not checked.

Hubarr reads the latest release of its public GitHub repository along with the [services' updates](./monitoring.md#versions-and-updates), every 6 hours, and only when **Check for updates on GitHub** is ticked (**Settings → Automation → Monitoring**): unticked, Hubarr never contacts GitHub. Pre-releases are never offered, and a development version or a locally built image is never checked. Updating stays in your hands: pull the new image (see [Installation](./installation.md)).

## Signing in

The sign-in screen, like the setup wizard, is a card centred on the indigo gradient of the home greeting, with the light/dark button at the top right and the licence and **Source code** link underneath. It asks for the e-mail address and password. After **5 failures within 15 minutes**, sign-in is blocked for that account and IP address until the window ends. After 10 attempts on the same account from any address, each new attempt waits a delay that doubles (up to 1 minute), except from the addresses where the account has signed in within the last 30 days (see [Troubleshooting](./troubleshooting.md)).

"Remember me" keeps the session open for 7 days after your last visit, even after the browser is closed.

## Forgotten password

There is no reset by e-mail. From the machine that hosts Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

The command asks for the new password twice, without echoing it, then closes every session of the account.
