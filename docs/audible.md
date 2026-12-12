# Follow Audible releases

The **Audible** page follows series and audiobooks on the public Audible catalog: Hubarr tells you when a new book of a series is announced, when a book comes out, and when its release date changes. Hubarr reads the public catalog, so you need neither an Audible account nor a key.

Every account has its own follows. The page is in the side menu, in the **Libraries** section (in **More** on mobile), once Audible is turned on.

## Setup

In **Settings → External services → Audible**:

| Setting             | Value                                                                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Switch              | Turns the service on. Audible is off until an administrator turns it on.                                                                                                                                                                                   |
| Default marketplace | The Audible marketplace offered in the search: `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` or `audible.co.jp`. Each follow keeps the marketplace it was added on. |
| Check follows       | How often Hubarr checks the follows: every 1, 3, 6 (default), 12 or 24 hours.                                                                                                                                                                              |

**Test** asks the catalog of `audible.com` for one product. Hubarr needs to reach `api.audible.<marketplace>` and the covers on `m.media-amazon.com`; covers are always served through Hubarr, so the browser never contacts Amazon.

To give the page to an account that is not an administrator, tick **Audible** in its access (**Settings → Users**, **Read** is enough to follow and unfollow).

## Follow a series or a book

**Follow** opens a search on the default marketplace (you can change it in the window). Type a title, an author, a series, an ASIN, or paste a link to an Audible page (`https://www.audible.fr/pd/…`): the ASIN in the link is used directly.

Each result can be followed as it is: a **series**, or a **book** on its own. A book that belongs to a series also offers **Follow the series**. Results you already follow say so. An account can follow up to 200 items.

When you add a follow, Hubarr records the books already known **without notifying anything**: only what changes afterwards is sent.

## The page

The page has three tabs, kept in the address: **Following**, **Upcoming** and **Releases**.

Follows are shown as a cover grid, like the Series library. On each cover, the badge gives the books available out of the books known for a series (with a progress bar), or the state of a book followed alone; under the cover, the title and the next announced book with its date (otherwise the author). If the last check failed, the badge says **Error** (the reason is in the detail); the follow is checked again at the next pass.

Clicking a cover opens the detail: author, marketplace, next announced book, time of the last check, and the books, sorted by number, each with its state: **Available**, **Announced** (a date in the future) or **Unknown date**. **Open on Audible** opens the book page on its marketplace. **Check** checks this follow at once; **Unfollow** removes it. **Check all**, in the header, checks all your follows.

The **Upcoming** tab lists the next 15 books announced among your follows, soonest first; books whose release date Audible does not give yet come last, marked **Unknown date**. The **Releases** tab lists the last 15 books released among your follows, newest first. Both show the series, author and release date; a click opens the follow, the arrow opens the book on Audible.

### Chaptarr

When [Chaptarr](./chaptarr.md) is configured and your account can read it, each book shows:

- **In Chaptarr** when Chaptarr has it (same ASIN, otherwise same title and author), with a link to its page;
- **Add to Chaptarr** otherwise, which opens the usual Chaptarr add window, already filled with the title and author, in audiobook mode.

Nothing is added to Chaptarr automatically.

### Follow from Chaptarr

On a book's page in [Chaptarr](./chaptarr.md), **Follow on Audible** (in **More** on mobile) looks the book up on the default marketplace (you can change it in the window): by the ASIN Chaptarr knows, otherwise by title and author. If several editions match, pick the right one. Follow the book itself, or its series. Once the book is followed, alone or through its series, the button becomes **Unfollow on Audible**, with a confirmation.

On an author's page, **Follow on Audible** lists the author's series found on the marketplace, with the number of books found: tick the ones to follow, then **Follow**. Series you already follow are ticked and greyed out.

The button only shows when Audible is on and your account can read both Audible and Chaptarr. New routes: `GET /api/audible/chaptarr/livres/:id` and `GET /api/audible/chaptarr/auteurs/:id` (optional `market`).

### Calendar

Books with a known release date also show up in the [Calendar](./calendar.md) and its iCal feed, for your own follows only: **Announced** before their date, **Available** after. A click in the calendar opens the follow here.

## Checks and notifications

At each pass (and with **Check**), Hubarr reads each followed item once, even when several accounts follow it, with a one-second pause between items. It compares the books with the ones it knows:

| Change                                                          | Notification                                              |
| --------------------------------------------------------------- | --------------------------------------------------------- |
| A new book appears in a series, or a followed book is announced | **Announced** (with its expected date, or "unknown date") |
| A book's release date is reached                                | **Available**, once                                       |
| The known date of an upcoming book changes                      | **Release date changed** (old date → new date)            |

Dates beyond 2100, used by Audible for books without a date, count as unknown. An undated duplicate of a book that already has a dated entry is ignored.

The notification event is **Audible release**:

- it goes to the **browser notifications** of the account that follows the item, on every device where **Audible release** is ticked (**Profile → Notifications**). New devices have it ticked; a device subscribed before must tick it. If none of your devices receives notifications, the page reminds you;
- follows of **administrators** also go to the [channels](./notifications.md) (ntfy, Discord, Pushover, webhook) that ticked **Audible release** in **Settings → Notifications**.

Each notification carries the cover, opens the Audible page of Hubarr, and adds an **Open on Audible** button (ntfy action, link in Discord, Pushover URL, `link` field of the webhook).

Access is checked again at every send: an account that loses its access to Audible no longer receives anything.
