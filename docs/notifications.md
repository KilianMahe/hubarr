# Notifications

Hubarr can send its events to one or more **channels**:

- [ntfy](https://ntfy.sh): the ntfy app (Android, iOS, web, desktop) shows them on your phone or computer, through the public `ntfy.sh` service or your own server;
- **Discord**: a message in a channel of your server, through a webhook;
- [Pushover](https://pushover.net): the Pushover app (Android, iOS, desktop);
- **Webhook**: a signed JSON request sent to your own address (home automation, scripts…).

The setting is global and reserved to administrators: **Settings → Notifications**. Each channel has its own events and priorities, and is independent of the others: a Discord outage neither delays nor prevents the ntfy notifications. Every account can also get [notifications in its browser](#browser-notifications-web-push), from its profile.

## Channels

**Add a channel** offers the four types. Every channel has a **Name** (shown in the list and the history) and an **Active** switch, which stops sending without losing its setup. The list shows each channel's type, number of ticked events and state: **Active**, **Disabled**, or **Incomplete** when a required field is missing.

As for the services, secrets never come back to the browser: once saved, the field stays empty with **Saved, leave empty to keep it**. They are not part of the configuration export.

### ntfy

| Field              | Use                                                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Server address** | `https://ntfy.sh` by default, or the address of your own ntfy server.                                                                                                                                                    |
| **Topic**          | The topic your ntfy app subscribes to: letters, digits, `-` and `_`, 64 characters at most. On `ntfy.sh`, anyone who knows the topic can read it: pick a name that is hard to guess, or protect it with an access token. |
| **Authentication** | **None**, **Access token** (an ntfy token, `tk_…`) or **Username and password**. **Clear the saved credential** removes a saved token or password.                                                                       |

### Discord

In Discord, open the settings of the channel, then **Integrations → Webhooks → New Webhook**, and **Copy Webhook URL**. Paste it in **Webhook address**: it holds the webhook's token, so Hubarr no longer shows it once saved.

Each notification is an embed with the title, the message, a link to the Hubarr page concerned and a colour following the severity of the event (red for an unreachable service or a TrueNAS alert, orange for a stalled download or a playback alert, green for a service back or a finished download, blue otherwise). Discord has no priority. Mentions such as `@everyone` in a name are never triggered.

### Pushover

Create an application on [pushover.net](https://pushover.net/apps/build) and fill in its **Application token** (API Token) and your **User or group key** (both 30 letters and digits). **Devices** is optional: device names separated by commas, or empty for all of them. The priorities follow ntfy's scale: **Min** is silent (Pushover -2), **Low** is quiet (-1), **Default** is normal (0), **High** and **Urgent** are high (1). Hubarr never uses Pushover's emergency priority, which requires an acknowledgement.

### Webhook

Hubarr sends a `POST` request with a JSON body to the **Receiving address** for each notification. Hubarr generates the **signing secret** when the channel is saved and shows it **once**: copy it then and keep it with the receiver. **Regenerate the secret** gives a new one; the old one stops working at once.

```json
{
  "version": 1,
  "id": "9b2f6c1e-5d1a-4c55-a0e4-0c8f3a7d2b61",
  "event": "service_down",
  "severity": "error",
  "priority": 4,
  "title": "Radarr unreachable",
  "message": "Radarr has not answered for 5 minutes.",
  "url": "https://example.com/hubarr/",
  "image": null,
  "timestamp": "2026-12-01T12:00:00.000Z"
}
```

| Field       | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`   | Version of the body, `1`. It changes only if a field is removed or changes meaning.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `id`        | Unique identifier of the send, to ignore a duplicate.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `event`     | `service_down`, `service_up`, `update_available`, `hubarr_update`, `download_stalled`, `auto_action`, `truenas_alert`, `host_alert`, `gpu_alert`, `seerr_request`, `bookorbit_request`, `bookorbit_request_available`, `download_completed`, `media_imported`, `playback_alert`, `storage_full`, `weekly_digest`, `oidc_pending`, `audible_release`, `audiobook_imported`, `audiobook_import_failed`, `audiobook_download_started`, `audiobook_not_found`, `github_release`, or `test` (**Send a test** button). |
| `severity`  | `error`, `warning`, `success` or `info`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `priority`  | From `1` (min) to `5` (urgent), as chosen for the event.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `url`       | The Hubarr page concerned, or `null` without a public address.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `image`     | Public picture of the imported movie, series, album or book (TMDB poster, cover) for **Media imported**, or the cover of the book for **Audible release**, `null` otherwise.                                                                                                                                                                                                                                                                                                                                     |
| `timestamp` | Time of the event (ISO 8601).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `link`      | Only for **Audible release**: `{ "label": "Open on Audible", "url": "https://www.audible.com/pd/…" }`.                                                                                                                                                                                                                                                                                                                                                                                                           |

Headers:

- `X-Hubarr-Event`: the event, as in the body;
- `X-Hubarr-Timestamp`: time of the send, in Unix seconds;
- `X-Hubarr-Signature`: `sha256=` followed by the hexadecimal HMAC-SHA256, keyed with the secret, of `<timestamp>.<raw body>`.

#### Verifying a signature

The receiver computes the signature again on the **raw body** (as received, before any JSON parsing), compares it in constant time and refuses an old timestamp, which a replayed request would carry. In Node.js:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_SECONDS = 5 * 60;

export function verifyHubarr(secret, rawBody, headers) {
  const timestamp = headers['x-hubarr-timestamp'];
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const expected = `sha256=${createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  const received = String(headers['x-hubarr-signature'] ?? '');
  return (
    received.length === expected.length &&
    timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  );
}
```

In Python:

```python
import hashlib, hmac, time

def verify_hubarr(secret: str, raw_body: bytes, headers) -> bool:
    timestamp = headers.get("X-Hubarr-Timestamp", "")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300:
        return False
    digest = hmac.new(secret.encode(), timestamp.encode() + b"." + raw_body, hashlib.sha256)
    expected = "sha256=" + digest.hexdigest()
    return hmac.compare_digest(expected, headers.get("X-Hubarr-Signature", ""))
```

## Sending and retries

Hubarr sends an event to every active channel that ticked it, all at once. A temporary failure (network, timeout, rate limit, server error `5xx`) is retried twice, after 2 seconds then 10 seconds; a refusal (wrong token, deleted webhook…) is not. **Send a test** is never retried, so that its result shows at once.

**Send a test** (in the list or in the channel window) sends a test message with the saved settings (changes in progress are saved first, and a new channel is created: **Save** then closes the window), even while the channel or its events are off; the result shows at once and in the history.

## Notification link

**Hubarr public address** is optional and common to every channel: the address you open Hubarr with from outside, path prefix included (for example `https://example.com/hubarr`). Clicking a notification (or the title of a Discord embed, or the link of a Pushover message) then opens the page concerned; a webhook gets it in `url`.

The link leads to the item itself whenever Hubarr can tell which one it is:

| Event                                                  | Page opened                                                                                                                                                                                                                 |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Media imported                                         | The page of the movie, series, album or book                                                                                                                                                                                |
| Automatic action (automatic import)                    | The page of the imported movie, series, album or book; **Settings → Automation → Tasks** when one download held several                                                                                                     |
| Download finished                                      | The page of the movie or series when the download came from Radarr or Sonarr (category of the torrent or of the SABnzbd item, found in the grab history of the instance); **Downloads** otherwise                           |
| Stalled download, Automatic action (stalled download)  | The page of the movie, series, album or book the queue item follows; **Downloads** otherwise                                                                                                                                |
| Playback alert                                         | **Activity → Now playing**                                                                                                                                                                                                  |
| New Seerr request                                      | The Seerr requests (pending first, with the approval buttons)                                                                                                                                                               |
| New book request, Requested book available (BookOrbit) | **Requests → BookOrbit**                                                                                                                                                                                                    |
| Service unreachable, Service back, Update available    | **Monitoring**, which shows the state, history and update of every service                                                                                                                                                  |
| Storage almost full                                    | **Monitoring**                                                                                                                                                                                                              |
| Other events                                           | Their own page: **TrueNAS**, **Host**, **Audible**, **Weekly digest**, **About** (new Hubarr version), **Settings → Users** (account awaiting approval), **Settings → Automation → Automatic languages** (automatic action) |

Opened without a session (a phone that is not signed in, an expired session), the link goes through the sign-in screen and then opens the page asked for, whatever the sign-in method (password, Plex, Emby, Jellyfin or single sign-on).

## Events

In the **Events** tab of each channel, every type of event is ticked or not, with its priority (from **Min** to **Urgent**; Discord has none). The same event (same service, same download…) is not sent over and over to a channel: it is sent again only after its repeat delay, even if Hubarr restarts in between. A channel added later still gets the events already sent elsewhere.

| Event                                | Default      | Repeat delay                 |
| ------------------------------------ | ------------ | ---------------------------- |
| Service unreachable                  | on, high     | 6 hours                      |
| Service back                         | on, default  | 5 minutes                    |
| Update available                     | on, low      | once per version             |
| New Hubarr version                   | on, default  | once per version             |
| Stalled download                     | on, default  | 12 hours                     |
| Automatic action                     | on, default  | 5 minutes                    |
| TrueNAS alert                        | on, high     | 6 hours                      |
| Host alert                           | on, high     | 6 hours                      |
| Graphics card alert                  | on, high     | 6 hours                      |
| New Seerr request                    | off, default | once per request             |
| New book request (BookOrbit)         | off, default | once per request             |
| Requested book available (BookOrbit) | off, low     | once per request             |
| Download finished                    | off, low     | once per download            |
| Media imported                       | off, low     | once per import              |
| Playback alert                       | on, default  | 1 hour                       |
| Storage almost full                  | on, high     | 1 week per volume            |
| Weekly digest                        | off, low     | once per week                |
| Account awaiting approval            | on, default  | once per account             |
| Audible release                      | on, default  | once per book and change     |
| Audiobook imported                   | on, low      | once per download            |
| Audiobook import failed              | on, default  | once per download and reason |
| Audiobook download started           | on, low      | once per book and version    |
| No audiobook version found           | on, default  | once per book                |
| New GitHub release                   | on, default  | once per release             |

The events are produced by the features that watch them, as they become available: [service monitoring](./monitoring.md) sends **Service unreachable** (after the alert delay set in **Settings → Automation → Monitoring**, 5 minutes by default), **Service back** and **Update available**, and **New Hubarr version** when a new version of Hubarr is published ([New version notice](./first-start.md#new-version-notice)); [stalled downloads](./stalled-downloads.md) send **Stalled download** and, for automatic replacements, **Automatic action**; the automatic import of Radarr and Sonarr downloads sends **Automatic action**; the download clients (qBittorrent, Transmission, Deluge, SABnzbd, NZBGet) send **Download finished** when a download reaches 100 %, checked every 2 minutes; [Seerr](./seerr.md) sends **New Seerr request** for each new request, checked every 2 minutes; [BookOrbit](./bookorbit.md#book-requests) sends **New book request (BookOrbit)** for each new pending request and **Requested book available (BookOrbit)** when a request reaches the library, checked every 2 minutes; [TrueNAS](./truenas.md) sends **TrueNAS alert** (unhealthy pool, critical alert, CPU or memory above its threshold); the [Host](./host.md) page sends **Host alert** (CPU, memory or temperature above its threshold, volume nearly full); the [Graphics card](./gpu-dashboard.md) page sends **Graphics card alert** (temperature above its threshold); [playback alerts](./playback-alerts.md) send **Playback alert** (too many transcodes, bandwidth exceeded, 4K file transcoded); the [storage forecast](./monitoring.md#storage-forecast) sends **Storage almost full** when a disk or pool will be full sooner than the storage alert (30 days by default); the [weekly digest](./weekly-digest.md) sends **Weekly digest** once a week, on the day and at the time set in the **Weekly digest** card of **Settings → Notifications** (Monday, 9:00 by default); [single sign-on](./users.md#approve-accounts) sends **Account awaiting approval** when an unknown person signs in through the OpenID Connect provider. The [Audible](./audible.md) page sends **Audible release** for the series and books each account follows (only the follows of administrators reach the channels). The [automatic import of audiobooks](./audible.md#automatic-import) sends **Audiobook imported** or **Audiobook import failed** at the end of every import into BookOrbit, automatic or started with the button, and when a download of the Audiobooks chain fails. The [automatic search of audiobooks](./audible.md#automatic-search) sends **Audiobook download started** for each version it sends to the download client, and **No audiobook version found** at the first unsuccessful try of a book. [GitHub releases](./settings.md#github-releases) sends **New GitHub release** when a followed repository publishes a new release, checked once a day; a click opens the release on GitHub.

For these events Hubarr remembers what it has already seen: the first check of a client, of Seerr or of BookOrbit only records where things stand, nothing from the past is sent, and after a restart the requests and downloads finished while Hubarr was stopped are sent once, without a burst of old ones. A torrent added on data already present (cross-seed, for example) is not a finished download. While a client, Seerr or BookOrbit is unreachable nothing is sent and nothing is forgotten.

## Imports

**Media imported** tells you when Radarr, Sonarr, Lidarr or Chaptarr has imported a movie, an episode, an album or a book, checked every 2 minutes. It is set at two levels, which add up (an import is sent only once per channel and per device):

- **By instance**: once the event is ticked on a channel (**Settings → Notifications**, **Events** tab) or on a device (**Profile → Notifications**), the **Import instances** list appears below it: every import of the ticked instances is sent. A new channel or device starts with every instance ticked.
- **By item**: the bell button **Notify me of releases** on the page of a movie, a series, an artist, an album or a book follows that item alone, for your account: the movie once available, each new episode of the series, each new album of the artist, the album or the book once imported. On a phone, the button is in the **More** menu of the action bar. It is sent to all your subscribed devices even when the event or the instance is not ticked there: turn notifications on for a device first (**Profile → Notifications**). **Stop notifying me**, on the same button or in the **Followed items** card of your profile, stops it. Items followed by an administrator are also sent to the channels that ticked **Media imported**. If nothing would receive them (no subscribed device and, for an administrator, no active channel with **Media imported**), following an item reminds you where to turn notifications on.

The episodes of one download (a season pack) make a single notification ("New episodes: Severance", "3 episodes, season 2"), and the tracks of an album too: one notification per album. Quality upgrades are notified as well, marked as such. The message gives the quality and the instance, and clicking it opens the page of the item. ntfy, Discord and webhooks also show the poster or cover: a public picture (TMDB…), never an address of your own services.

As for downloads, the first check of an instance only records where things stand; after a restart, the imports made while Hubarr was stopped are sent once (those of the last 24 hours). An account only gets imports from the instances it can read. A followed item whose instance was deleted, or that was removed from its instance, is forgotten automatically (checked once a day).

## Browser notifications (web push)

Besides the channels, **every account** can get notifications straight in its browser, on a computer or a phone, even when Hubarr is closed: **Profile → Notifications → Turn on for this device**. The browser asks for permission, then the device appears with its own list of events to tick. **Send a test** checks that it works; **Turn off** unsubscribes it. Other subscribed devices of the account are listed below, each with a button to unsubscribe it (a lost phone, an old browser). **Signing out** also unsubscribes the device, so that the next person using a shared computer does not receive your notifications; turn them on again after signing back in.

An account only gets the events its access allows, checked again at every send (an access removed stops the matching notifications at once):

| Event                                        | Who can get it                                                       |
| -------------------------------------------- | -------------------------------------------------------------------- |
| Service unreachable, back, update            | administrators                                                       |
| Automatic action, playback alert             | administrators                                                       |
| Storage almost full, weekly digest           | administrators                                                       |
| Host alert                                   | administrators                                                       |
| Graphics card alert                          | administrators                                                       |
| Stalled download, download finished          | access to at least one download client                               |
| Media imported                               | **Read** access to the instance (Radarr, Sonarr, Lidarr or Chaptarr) |
| TrueNAS alert                                | access to TrueNAS                                                    |
| New Seerr request                            | **Write** access to Seerr (those who approve the requests)           |
| New book request (BookOrbit)                 | **Write** access to BookOrbit (those who approve the requests)       |
| Requested book available (BookOrbit)         | access to BookOrbit                                                  |
| Audible release                              | access to Audible (the account's own follows)                        |
| Audiobook imported, import failed            | access to Audible                                                    |
| Audiobook download started, no version found | access to Audible                                                    |

Requirements:

- Hubarr must be opened over **HTTPS** (or on `localhost`): browsers refuse notifications on a plain `http` address. Behind a [reverse proxy](./reverse-proxy.md), use its HTTPS address.
- On **iPhone and iPad** (iOS 16.4 or later), [add Hubarr to the Home Screen](./mobile-app.md) first, then turn notifications on from the installed app.
- Hubarr must reach the push service of the browser (Google for Chrome, Edge and Android, Mozilla for Firefox, Apple for Safari) over HTTPS. The message is encrypted end to end for the browser: the push service cannot read it. Only push services on the public Internet are accepted: a subscription that points to an address of the local network is refused.

The same event is not repeated within its delay, as for the channels. Clicking a notification opens the Hubarr page concerned (no public address needed). The history of **Settings → Notifications** shows one **Web push** line per send, successful when at least one device got it; a device whose subscription expired or was revoked by the browser is removed by itself. Hubarr keeps up to 10 devices per account: subscribing an eleventh replaces the oldest.

## History

**Latest sends** lists the notifications of the last 30 days, newest first: date, event, channel, title and, for a failure, its reason (channel unreachable, refused token, rate limit, HTTP error…). The history of a deleted channel stays until it expires. Older entries are deleted automatically.
