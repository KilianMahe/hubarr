# Calendar

The calendar (`/calendrier`, the **Calendar** tab of [**Home**](./first-start.md#home)) merges movie releases (cinema, digital, physical) from every Radarr instance and episodes from every Sonarr instance, 90 days back and ahead. A movie tracked by two instances (1080p and 4K, say) appears once.

## Month and day list

- The **month card** shows no titles: each day has one dot per type present — **yellow** for movies, **blue** for episodes — and a **New season** label when a season starts that day. The grid stays readable with hundreds of releases a month; screen readers announce each day's counts. Today's number is in the accent colour; the selected day is framed.
- Click a day to show its releases in the **day list**, on the right on a large screen, under the grid on mobile: one card per release with a bar of the type's colour, the poster, the title, the release type (cinema, digital, physical) or the episode code and title, the time and the instance, and the status on the right. Movies come first, then episodes by air time, all of them listed. Several episodes of the same series on the same day share one card (episode range, such as `3x01 – 3x04`, and the number of episodes): click it to unfold one card per episode. The first episode of a season is marked **Season premiere**.
- **Today**, **Previous** and **Next** move between months. An address such as `/calendrier?date=2026-11-25` opens a day directly.
- Clicking a release opens its quick look.

## Filters

- **All · Movies · Episodes**, at the top of the page.
- **Filters** opens a panel with the **statuses**, the **instances** (when you have several), **Hide unmonitored** (checked by default) and the **movie releases** (cinema, digital, physical). The button counts the active filters; **Reset** goes back to the defaults. The browser remembers your filters.
- On mobile, the filter button next to the title opens a bottom sheet with the type, the filters and the iCal address.

When an instance does not respond, a banner says so without hiding the others. A service you do not use (no enabled instance) never shows a banner.

## Statuses

Each release shows its **download status**, as a coloured dot and its label:

| Colour | Status        | Meaning                                                                                                                                                                                                                              |
| ------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Green  | Downloaded    | The file is there.                                                                                                                                                                                                                   |
| Accent | In progress   | The movie or episode is in the instance queue.                                                                                                                                                                                       |
| Orange | Missing       | Released (or aired) and monitored, without a file. For a movie, "released" follows its minimum availability in Radarr: announced, in cinemas, or released (digital or physical release, otherwise 90 days after the cinema release). |
| Blue   | Upcoming      | Monitored, not released yet.                                                                                                                                                                                                         |
| Grey   | Not monitored | Not monitored and without a file (hidden by default).                                                                                                                                                                                |

## iCal subscription

The **iCal** button gives the feed address: `https://your-hubarr/calendrier.ics`. Add it as a subscribed calendar in your app. The feed covers 30 days back and 180 days ahead; each event keeps the same identifier across instances, so your app updates it instead of duplicating it.

::: warning Session required
The feed requires a Hubarr session: it works in a logged-in browser, not yet in apps that do not send the session cookie.
:::
