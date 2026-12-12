# Calendar

The calendar (`/calendrier`, the **Calendar** tab of [**Home**](./first-start.md#home)) merges movie releases (cinema, digital, physical) from every Radarr instance, episodes from every Sonarr instance, album releases from every [Lidarr](./lidarr.md) instance and book and audiobook releases from [Chaptarr](./chaptarr.md), and the dated books of your own [Audible](./audible.md) follows, 90 days back and ahead. A movie or an episode tracked by several instances (1080p and 4K, say) appears once, with the instances that track it and the status of the most advanced one (downloaded before in progress, missing, upcoming).

## Month and day list

- The **month card** shows no titles: each day has one dot per type present — **yellow** for movies, **blue** for episodes, **green** for albums, **pink** for books — and a **New season** label above the number when a season starts that day, on a phone too. The grid stays readable with hundreds of releases a month; screen readers announce each day's counts. Today's number is highlighted; the selected day is framed. A legend under the grid names the colours.
- On a computer, the month card (640 px at most) sits on the left and the day list fills the rest of the width; on a narrower screen, the list goes under the grid.
- Click a day to show its releases in the **day list**, on the right on a large screen, under the grid on mobile: one card per release with a bar of the type's colour, the poster, the title, the release type (cinema, digital, physical) or the episode code and title, the time and the instance (all its instances, with their colour marks, when several track it; on mobile, the marks alone; hover a name for its own status), and the status on the right. An album card shows its cover, its title and the artist; a book card shows its cover, its title, the author and the format (book or audiobook). Movies come first, then albums, then books, then episodes by air time, all of them listed. Several episodes of the same series on the same day share one card (episode range, such as `3x01 – 3x04`, and the number of episodes): click it to unfold one card per episode. The first episode of a season is marked **Season premiere**.
- Releases you have already watched (movies, and episodes; a series card once all its episodes are watched) are dimmed, with a check mark, when your account is linked to [Tracearr](./tracearr.md#watched), [Plex](./plex.md#watched), Emby or Jellyfin.
- **Today**, **Previous** and **Next** move between months. An address such as `/calendrier?date=2026-11-25` opens a day directly.
- Clicking a release opens its quick look; an album opens its [album page](./lidarr.md#album-page), a book its [book page](./chaptarr.md).

## Filters

- **All · Movies · Episodes · Albums · Books · Audible** chips, at the top of the page (**Movies** when you can read Radarr, **Episodes** when you can read Sonarr, **Albums** when a Lidarr instance is set up, **Books** when you can read Chaptarr, **Audible** when you can read Audible and follow at least one item).
- **Filters** opens a panel with the **statuses**, the **instances** (when you have several, Chaptarr included; a release tracked by several instances then shows the status of the most advanced of the picked ones), **Hide unmonitored** (a switch, on by default) and the **movie releases** (cinema, digital, physical). The button shows the number of active filters (**Filters · 1**); **Reset** goes back to the defaults. The browser remembers your filters.
- On mobile, the round filter button next to the title, with a badge counting the active filters, opens a bottom sheet with the type, the filters and the iCal address.

When an instance does not respond, a banner says so without hiding the others. A service you do not use (no enabled instance) never shows a banner.

## Statuses

Each release shows its **download status**, as a badge with its label on a tinted background:

| Colour | Status        | Meaning                                                                                                                                                                                                                              |
| ------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Green  | Downloaded    | The file is there.                                                                                                                                                                                                                   |
| Blue   | In progress   | The movie, episode, album or book is in the instance queue.                                                                                                                                                                          |
| Orange | Missing       | Released (or aired) and monitored, without a file. For a movie, "released" follows its minimum availability in Radarr: announced, in cinemas, or released (digital or physical release, otherwise 90 days after the cinema release). |
| Blue   | Upcoming      | Monitored, not released yet.                                                                                                                                                                                                         |
| Grey   | Not monitored | Not monitored and without a file (hidden by default).                                                                                                                                                                                |

### Audible books

Each account sees the books of **its own** [Audible](./audible.md) follows, read from what Hubarr already knows (the calendar never queries Audible). Only books with a known release date show up; a book in an unknown-date state does not. A card gives the book title, the followed series with the book number (otherwise the author) and the marketplace, and the badge reads **Announced** (blue, date to come) or **Available** (green, date reached); for the status filter they count as **Upcoming** and **Downloaded**. A book followed twice (its series and the book itself) appears once. A click opens the follow on the Audible page. Nothing appears when the Audible service is off or when you follow nothing.

## iCal subscription

The **iCal** button gives the feed address: `https://your-hubarr/calendrier.ics`. Add it as a subscribed calendar in your app. The feed covers 30 days back and 180 days ahead, albums, books and your Audible books included (with a link to the book on Audible); each event keeps the same identifier across instances, so your app updates it instead of duplicating it.

::: warning Session required
The feed requires a Hubarr session: it works in a logged-in browser, not yet in apps that do not send the session cookie.
:::
