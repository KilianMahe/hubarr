# Connect TrueNAS

Hubarr follows your [TrueNAS SCALE](https://www.truenas.com/truenas-scale/) server: CPU, memory and temperature, ZFS pools and their disks, active alerts, and it notifies you when something goes wrong. TrueNAS **24.10 and later** are supported.

## Configure the service

1. In TrueNAS, create an API key: **user menu (top right) → API Keys → Add**. Copy the key (`1-…`), it is shown only once.
2. In Hubarr, open **Settings → Services → TrueNAS** and enter:
   - the **URL** of the TrueNAS web interface, **in https** (for example `https://truenas.local`);
   - the **API key**;
   - with TrueNAS 25.04 and later, the **key user** (the TrueNAS account the key belongs to). It can stay empty with 24.10.
3. TrueNAS uses a self-signed certificate by default: tick **Accept a self-signed certificate**. The connection stays encrypted, but the certificate is not checked, so keep this for your local network.
4. **Test** checks the connection; save.

::: warning Use https
TrueNAS revokes an API key received without encryption. With an `http://` address, Hubarr shows a warning in the settings and on the TrueNAS page: switch to `https://`.
:::

Hubarr talks to TrueNAS through its WebSocket API. It first tries the API of TrueNAS 25.04 and later (`/api/current`), then falls back by itself to the legacy API of 24.10 (`/websocket`). The connection stays open and reopens after a cut (after 1 second, then longer and longer up to a minute). When you upgrade TrueNAS, nothing has to change in Hubarr.

## The page

**TrueNAS** appears in the side menu, in the **Infrastructure** section. The page shows:

- **Header**: server name, TrueNAS version, uptime (and **Legacy API (24.10)** when that one is used);
- **CPU**: model, average usage ring, cores and threads, highest usage (and how many threads reach it), hottest core, and a bar chart of the usage of each thread and the temperature of each core;
- **Memory**: total memory, split between free memory, the ZFS cache (given back on demand) and services;
- **Network**: one card per interface, with its IPv4 address, link state, current incoming and outgoing rates and the last hour (one point every 30 seconds). An administrator hides an unused interface with its **Hide** button, and shows it again from the page settings;
- **Pools**: one card per pool, with its state, space used ring, data topology (for example **2 × RAIDZ1 · 3 disks per vdev**), usable capacity and free space (of the pool's root dataset, parity excluded, as in TrueNAS), last scrub and its duration (or the scrub or resilver in progress), then disks with errors, data vdevs, caches, logs, spares and disks;
- **History**: CPU, memory (ZFS cache, services and total used, as memory sizes), temperature, network (incoming and outgoing rates of all interfaces) or disks (total read and write speeds of all disks) over 24 hours or 7 days, as an area chart. A measure is taken at each [monitoring](./monitoring.md) check (every minute by default) and kept 7 days;
- **Disks**: every disk with its type (HDD and rotation speed, SSD), model, serial number, size, pool, temperature (orange then red above 45 / 55 °C for a hard drive, 60 / 70 °C for an SSD; unknown for a sleeping disk) and its state and errors in its pool. A table on a computer, one card per disk on mobile; refreshed at most once a minute;
- **Alerts**: the active TrueNAS alerts, most serious first (dismissed alerts are left out). An administrator dismisses an alert with its **Dismiss alert** button (the cross), as in TrueNAS; **Undo** in the message that follows restores it. Alerts TrueNAS cannot dismiss have no button. Dismissing needs an API key allowed to change alerts (for example a key of a full administrator account); otherwise Hubarr says so and nothing changes.

The page follows the account's rights on TrueNAS (**Settings → Users**).

## Monitoring and notifications

TrueNAS is part of the [monitoring](./monitoring.md): status, latency, installed version, uptime, and **update available** when TrueNAS offers one.

With [notifications](./notifications.md) set up, a **TrueNAS alert** is sent:

- when a pool is no longer healthy (degraded, faulted…);
- for each critical TrueNAS alert (critical, alert, emergency);
- when the CPU or memory stays above its threshold for the chosen time.

A critical alert and a pool state are notified **once**, when they appear: no reminder while they last, even after Hubarr restarts. A pool that gets healthy again, or an alert that is resolved or dismissed (in Hubarr or in TrueNAS), is forgotten: it is notified again if it comes back, and so is a pool that changes state (degraded, then faulted).

The tune button of the page (administrators) sets the CPU and memory thresholds (90 % by default), the time (10 minutes by default) and the network interfaces shown (hidden ones also leave the network total of the history).

## Troubleshooting

- **"TrueNAS does not answer"**: check the address and that the web interface is reachable from the Hubarr container. With `https`, a self-signed certificate needs **Accept a self-signed certificate**.
- **"The TrueNAS API key is not allowed to dismiss alerts"**: the key can read TrueNAS but not change alerts; use a key of an account with write access to alerts.
- **"API key refused"**: the key was revoked (used over `http`?) or mistyped; with TrueNAS 25.04 and later, fill in the key user.
