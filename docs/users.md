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
3. Choose the role. For a **User**, set the access to each service: **None**, **Read** or **Write**, plus **Request** for Seerr and **Personal** for Plex, Emby, Jellyfin, BookOrbit and Audiobookshelf. The **All:** buttons apply None, Read or Write to every row.
4. Select **Create account**, then give the e-mail and the temporary password to the person. They can change the password in their profile.

## Plex accounts

When [Plex](./plex.md) is configured, **Settings → Users** shows a **Plex** card under the list of accounts.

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

## Emby and Jellyfin accounts

When [Emby](./emby.md) or [Jellyfin](./jellyfin.md) is configured, **Settings → Users** shows an **Emby** (or **Jellyfin**) card, which works like the Plex one.

### Import from Emby or Jellyfin

**Import from Emby** (**Import from Jellyfin**) lists the **active** users of the server, read with the API key of the service; a disabled user is not listed, a server administrator is tagged **Server admin**. Tick the users to import, then choose the role and the access of the accounts that will be created.

| Row                  | What the import does                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **New**              | Creates an account named after the server user, with the chosen role and access, **no local password** and the address `emby-<id>@emby.invalid` (`jellyfin-<id>@jellyfin.invalid`), which you can change afterwards |
| **Already imported** | The user is already linked to an account (imported, or chosen as its [Emby or Jellyfin user](#emby-and-jellyfin-users)): updates the display name; the access does not change                                       |

The link is the same as the **Emby user** (**Jellyfin user**) of the account: an imported account is linked for watch progress too, and an account you linked by hand can sign in with the server. A server user can only be linked to **one** Hubarr account.

In the list, a linked account shows an **Emby** (**Jellyfin**) chip, and **Emby sign-in only** while it has no local password.

### Sign in with Emby or Jellyfin

Turn on **Sign in with Emby** (**Sign in with Jellyfin**) to add the button to the sign-in screen. It shows a form for the **username and password of the media server**; Hubarr sends them to the server only, never logs them, and closes the session the server opens right away: it keeps no token. With Jellyfin, **Use Quick Connect** shows a six-digit code to enter in a Jellyfin app that is already signed in (**Quick Connect** menu); Hubarr opens the session once the code is approved, as long as Quick Connect is enabled on the server. The code expires after 10 minutes.

- Only **linked** accounts can sign in this way, and only while their user is **active** on the server: a disabled or deleted user can no longer sign in.
- A link only opens an account that is not better protected than the media server account: an account with a **Hubarr password**, and an administrator who also signs in with Plex or single sign-on, get **This Hubarr account is protected** and sign in their usual way. An administrator imported from Emby or Jellyfin, with no other way in, still signs in with it. Linking your own account to an Emby or Jellyfin user for watch progress therefore never lets that user into it.
- A wrong password, a user without a Hubarr account and a disabled user all get the same answer, **Sign-in refused**: Hubarr does not reveal whether a username and password are valid on the media server.
- Attempts are limited as for password sign-in (5 attempts per username every 15 minutes from one address).
- **Remember me** applies as with a password; **Other sign-in methods** goes back to the e-mail form.

## Single sign-on (OpenID Connect)

Hubarr can sign people in with an OpenID Connect provider: [Authentik](https://goauthentik.io/), [Authelia](https://www.authelia.com/), [Keycloak](https://www.keycloak.org/), [Pocket ID](https://pocket-id.org/) or any other. The **Single sign-on (OpenID Connect)** card of **Settings → Users** sets it up.

### Set up the provider

1. In the provider, create an OpenID Connect application (client) for Hubarr:
   - **Redirect URI**: the **Redirect URI** shown in the Hubarr card (copy button), for example `https://hubarr.example.com/api/auth/oidc/callback`;
   - grant type **authorization code**, scopes `openid profile email`;
   - a **confidential** client with a secret (sent with `client_secret_basic`, or `client_secret_post` if the provider accepts only that one), or a **public** client without a secret: Hubarr always uses PKCE (S256);
   - ID tokens signed with an asymmetric key (RS256, PS256, ES256, EdDSA…): HS256 is not accepted.
2. In Hubarr, enter the **Issuer URL** (Hubarr reads `/.well-known/openid-configuration` from it), the **Client ID** and, for a confidential client, the **Client secret**; optionally a **Provider name**, shown on the button (**SSO** when empty).
3. Turn on **Sign in with the provider** and select **Save**. Hubarr checks that the provider answers before saving.

| Provider  | Issuer URL                                                   |
| --------- | ------------------------------------------------------------ |
| Authentik | `https://authentik.example.com/application/o/<application>/` |
| Authelia  | `https://auth.example.com`                                   |
| Keycloak  | `https://keycloak.example.com/realms/<realm>`                |
| Pocket ID | `https://id.example.com`                                     |

The secret is never shown again: leave the field empty to keep it, or tick **Clear the saved secret**. The redirect URI follows the address the browser uses, the [path prefix](./reverse-proxy.md#under-a-path-hubarr) included; if Hubarr is reached through another address, set the **public URL** in [Settings → Notifications](./notifications.md), which then takes precedence.

### Sign in with the provider

The sign-in screen shows **Sign in with** followed by the provider's name (for example **Sign in with Authentik**). It opens the provider's page in the same tab; once the person is signed in there, they come back to Hubarr and their session opens. **Remember me** applies as with a password. Hubarr finds the account:

1. by the person's identifier at the provider, once the account is linked;
2. otherwise by a **verified** e-mail address (the provider's `email_verified`): the Hubarr account with that address is linked to the provider, its role and access unchanged, **only if it is not an administrator and has no local password** (an account imported from a media server, for example). An address the provider does not mark as verified never links an account;
3. an administrator account, or an account with a password, is never linked by its address: the sign-in screen asks the person to sign in with their password first, then to link their account from their profile (below);
4. otherwise the person sees that their request was sent, and the account **waits for approval**.

### Link your account from your profile

When single sign-on is on, the **Single sign-on** card of the profile shows **Link my Authentik account** (with the provider's name). The button opens the provider's page; once the person is signed in there, they come back to their profile, which shows **Account linked to Authentik**. From then on, **Sign in with Authentik** opens their session. A provider account can be linked to only one Hubarr account; **Link another Authentik account** replaces the link.

### Approve accounts

An unknown person who signs in creates a request in **Pending approval**, at the top of the card, and administrators receive the **Account awaiting approval** [notification](./notifications.md#events) once. The row shows the name and e-mail address sent by the provider (**unverified address** when it is not verified) and the last attempt.

- **Approve** opens the role and access of the account to create, as for an import. The account has **no local password**, the provider's e-mail address if no account uses it yet (otherwise `oidc-<id>@oidc.invalid`, which you can change), and the provider's name.
- **Refuse** removes the request; a new sign-in attempt creates a new one.

A linked account shows the provider's name in the list, and **Authentik sign-in only** (with the provider's name) while it has no local password. Turning sign-in off hides the button and refuses every sign-in through the provider; linked accounts stay linked.

## Access levels

| Level        | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **None**     | The service does not appear: no menu entry, no dashboard card, no calendar entries, no search results. Its pages lead back to the home page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Personal** | Plex, Emby and Jellyfin: the account's own watch progress, in the **My Plex** (**My Emby**, **My Jellyfin**) tab of the service page and the **Continue watching** widget; nothing of the server's other pages (streams, recently added, libraries, statistics, history, users). BookOrbit: the account's own reading statistics (**My BookOrbit** tab of the Activity page), with the personal BookOrbit key it saves in its profile; none of BookOrbit's pages. Audiobookshelf: the account's own listening statistics (**My Audiobookshelf** tab of the Activity page), with the personal Audiobookshelf key it saves in its profile; none of Audiobookshelf's pages |
| **Read**     | Browse the service's pages (library, queue, history, indexers, requests…). Pages hide the action buttons                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Request**  | Seerr only: **Read**, plus requesting movies and series from [discover](./discover.md#request-with-seerr). The Seerr page stays read-only and only lists their own requests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Write**    | Also act: add, edit, delete, start a search, approve a request, pause a download…                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

- Radarr and Sonarr access is set **per instance**: a user can, for example, write to "Movies" and only read "Movies 4K".
- The watchlist belongs to discover: changing it needs **Write** on TMDB.
- Stopping a Tracearr stream needs **Write** on Tracearr, and so do Tracearr's user profiles on the [Activity](./activity.md#access) page; the watch progress of a media server's users needs **Write** on that server.
- **Personal** on Plex, Emby or Jellyfin prevails: the account then has no access to Tracearr or Tautulli, whatever their row says, since they show every user's streams on those servers.
- **Write** on Prowlarr manages the indexers (add, edit, test, enable, delete), searches the indexers and sends a release to a download client, and starts the app sync; with **Read**, the **Search** tab is hidden; Prowlarr's other commands (backup, update check…) stay with administrators.
- With **Read** on a download client, its torrent and Usenet details have no actions and the torrent details hide the **Trackers** and **Peers** tabs (tracker addresses carry the passkey), on its page and on the **Downloads** page.
- With **Read** on a Radarr instance, the **Movies** page hides Radarr's warnings (health, indexers, blocked imports), and a collection lists its movies without the quality profile and root folder used to add the missing ones.
- With **Read** on a Sonarr instance, the **Series** page hides Sonarr's warnings (health, blocked imports), and a series' **Files** tab lists its files without the actions. With **Read** on Radarr or Sonarr, the **Settings** tab of a movie or series is hidden.
- With **Read**, the monitored state of a movie, series, season or episode stays visible but cannot be changed.
- Some pages stay **administrator-only** whatever the access: the settings and system pages of each service (Radarr/Sonarr administration, Prowlarr settings and system, Seerr users, settings and jobs) and all of Hubarr's settings. On a Radarr or Sonarr **Server** tab, the service version is only shown to administrators.

Hubarr checks every request on the server: hiding a button is only a convenience, a user without the right gets a "Not allowed" message.

## Seerr user for requests

A request made from discover is sent to Seerr **as the Seerr user linked to the Hubarr account**: that user's Seerr permissions, auto-approval and quota apply. When Seerr is configured, **Edit** shows **Seerr user for requests**:

- **Automatic** (default): the Seerr user with the same Plex account (imported accounts), otherwise the same e-mail address. The field shows who it found.
- A chosen Seerr user: always this one.

Without a link, the request is sent with Seerr's API key alone, as Seerr's administrator: Seerr then approves it like a request of its own.

## Tracearr account

When Tracearr is configured, **Edit** shows **Tracearr account**: the Tracearr account whose plays mark movies and episodes as **Watched** for this Hubarr account (see [Tracearr](./tracearr.md#watched)). Only an administrator chooses it, and a Tracearr account can be linked to only one Hubarr account, so nobody can see what someone else watches. **None** unlinks it and forgets the imported plays.

## Emby and Jellyfin users

When Emby is configured, **Edit** shows **Emby user**: the Emby user whose watch progress shows in the **My Emby** tab of the [Emby page](./emby.md#on-the-activity-page) for this account (**None** by default). When Jellyfin is configured, **Jellyfin user** does the same for the [Jellyfin page](./jellyfin.md#on-the-activity-page); each server has its own link. Only an administrator chooses it, so nobody can see what someone else is watching. The same user also [signs in with Emby or Jellyfin](#sign-in-with-emby-or-jellyfin) when it is enabled, so a server user can be linked to only one account. Plex needs no such choice: an account imported from Plex or signed in with Plex is already linked to its Plex account.

## Change or remove an account

- **Edit** changes the e-mail, name, role, access, Seerr user, Emby user and Jellyfin user. New access applies right away, without signing in again.
- A **new temporary password** closes the account's open sessions.
- **Delete** removes the account and closes its sessions. Removing a Radarr or Sonarr instance also removes the access granted to it.
