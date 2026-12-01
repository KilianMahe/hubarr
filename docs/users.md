# Users and access

Hubarr can be shared: the administrator creates accounts and decides, service by service, what each person may do. Accounts are managed in **Settings → Users** (`/admin/settings/users`).

## Roles

| Role              | What they can do                                                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrator** | Everything, on every service, plus Hubarr's settings (services, instances, users, display, backup, logs)                                     |
| **User**          | Only the services the administrator opens to them, read-only or read and write. The dashboard, calendar, search and discover show only those |

The setup wizard creates the first administrator. Hubarr always keeps at least one: an administrator cannot delete their own account or remove their own administrator role.

## Create an account

1. Open **Settings → Users** and select **Add a user**.
2. Enter the e-mail address, an optional display name and a **temporary password** (at least 8 characters).
3. Choose the role. For a **User**, set the access to each service: **None**, **Read** or **Write**, plus **Request** for Seerr. The **All:** buttons apply None, Read or Write to every row.
4. Select **Create account**, then give the e-mail and the temporary password to the person. They can change the password in their profile.

## Plex accounts

When [Plex](./plex.md) is configured, **Settings → Users** shows a **Plex** block.

### Import from Plex

**Import from Plex** lists the server owner and the users the Plex server is shared with (read on plex.tv with the token of the Plex service). Tick the users to import (**Select all** ticks every row), then choose the role and the access of the accounts that will be created.

| Row                  | What the import does                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **New**              | Creates an account with the Plex e-mail address, name and avatar, the chosen role and access, and **no local password**     |
| **Existing account** | A Hubarr account has the same e-mail address: it is linked to the Plex account; its role, access and password do not change |
| **Already imported** | Updates the display name and the avatar; the access does not change                                                         |

- A Plex Home managed user has no e-mail address: their account gets `plex-<id>@plex.invalid`, which you can change afterwards.
- The Plex avatar never replaces an avatar chosen in the profile.
- An imported account shows **Plex · username** in the list, and **Plex sign-in only** while it has no local password. To also allow password sign-in, set a **Local password** with **Edit**.
- An account linked to Plex cannot change its password in its profile: an administrator sets it with **Edit**.

### Sign in with Plex

Turn on **Sign in with Plex** to add a **Sign in with Plex** button to the sign-in screen. It opens a Plex window where the person authorizes Hubarr, then Hubarr opens their session. Only **imported** accounts can sign in this way, and only while their Plex account **still has access to the Plex server**: a removed share closes this way in. **Remember me** applies as with a password.

Hubarr does not keep the Plex token of the person who signs in: it only reads their Plex account and the servers they can reach, then forgets it. If the browser blocks the Plex window, a link under the button opens it.

## Access levels

| Level       | Meaning                                                                                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **None**    | The service does not appear: no menu entry, no dashboard card, no calendar entries, no search results. Its pages lead back to the home page                                 |
| **Read**    | Browse the service's pages (library, queue, history, indexers, requests…). Pages show a **Read-only** badge and hide the action buttons                                     |
| **Request** | Seerr only: **Read**, plus requesting movies and series from [discover](./discover.md#request-with-seerr). The Seerr page stays read-only and only lists their own requests |
| **Write**   | Also act: add, edit, delete, start a search, approve a request, pause a download…                                                                                           |

- Radarr and Sonarr access is set **per instance**: a user can, for example, write to "Movies" and only read "Movies 4K".
- The watchlist belongs to discover: changing it needs **Write** on TMDB.
- Stopping a Tracearr stream needs **Write** on Tracearr.
- **Write** on Prowlarr manages the indexers (add, edit, test, enable, delete) and starts the app sync; Prowlarr's other commands (backup, update check…) stay with administrators.
- With **Read**, the monitored state of a movie, series, season or episode stays visible but cannot be changed.
- Some pages stay **administrator-only** whatever the access: the settings and system pages of each service (Radarr/Sonarr administration, Prowlarr settings and system, Seerr users, settings and jobs) and all of Hubarr's settings. On a Radarr or Sonarr **Server** tab, the service version is only shown to administrators.

Hubarr checks every request on the server: hiding a button is only a convenience, a user without the right gets a "Not allowed" message.

## Seerr user for requests

A request made from discover is sent to Seerr **as the Seerr user linked to the Hubarr account**: that user's Seerr permissions, auto-approval and quota apply. When Seerr is configured, **Edit** shows **Seerr user for requests**:

- **Automatic** (default): the Seerr user with the same Plex account (imported accounts), otherwise the same e-mail address. The field shows who it found.
- A chosen Seerr user: always this one.

Without a link, the request is sent with Seerr's API key alone, as Seerr's administrator: Seerr then approves it like a request of its own.

## Emby user

When Emby is configured, **Edit** shows **Emby user**: the Emby user whose watch progress shows at the top of the [Emby page](./emby.md#emby-page) for this account (**None** by default). Only an administrator chooses it, so nobody can see what someone else is watching. Plex needs no such choice: an account imported from Plex or signed in with Plex is already linked to its Plex account.

## Change or remove an account

- **Edit** changes the e-mail, name, role, access, Seerr user and Emby user. New access applies right away, without signing in again.
- A **new temporary password** closes the account's open sessions.
- **Delete** removes the account and closes its sessions. Removing a Radarr or Sonarr instance also removes the access granted to it.
