# Host

The **Host** page shows the resources of the machine that runs Hubarr, read straight from the Hubarr container: nothing to configure, no extra service, no access to Docker. It is reserved to administrators and appears in the side menu, in the **Infrastructure** section (in **More** on mobile).

## The page

- **Header**: host name, kernel version and uptime of the machine;
- **CPU**: model, average usage ring, cores and threads, highest usage, hottest core when the machine exposes per-core temperatures, **load** over 1, 5 and 15 minutes, and a bar chart of the usage of each thread;
- **Memory**: total memory, split between programs, cache and buffers (given back on demand) and free memory, then the swap used;
- **Hubarr**: CPU of its container (100 % = one core), memory of its container against its limit, memory of the process and its JavaScript heap, event loop delay (average and 99th percentile), size of the SQLite database and uptime;
- **Volumes**: every file system mounted in the container (`/data` first, then your media folders), each counted once even when it is mounted several times, with its space used, orange 10 points below the alert threshold and red above it;
- **Temperatures**: the sensors the machine exposes (processor, NVMe drives, chipset…), coloured from their own thresholds or, without them, from the temperature alert;
- **Network**: one card per interface, with its address, link state, current incoming and outgoing rates and the last hour. An administrator hides an unused interface with its **Hide** button and shows it again from the page settings;
- **History**: CPU (machine and Hubarr), memory (programs, swap and Hubarr's container), CPU temperature or network over 24 hours, 7 days or 30 days. A measure is taken at each [monitoring](./monitoring.md) check (every minute by default), kept 48 hours, then averaged per hour and kept 30 days.

## What the container sees

Hubarr reads `/proc`, `/sys` and its cgroup, which every container can read. Some figures depend on how the container is started:

- **Network**: with the default bridge network, Hubarr only sees **its own** interface, and the page says so. To follow the network of the machine, start the container with `network_mode: host` (Compose) or `--network host`; Docker's virtual interfaces (`veth…`, `br-…`, `docker0`) are then left out.
- **Volumes**: only the folders mounted in the container are listed. Mount your media folders (read-only is enough) to follow their space.
- **Temperatures**: they come from `/sys/class/hwmon` (or `/sys/class/thermal`); a virtual machine or some NAS show none, and the section is then hidden.
- **CPU, memory, load and uptime** are always those of the machine.

```yaml
services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    network_mode: host # network of the machine on the Host page
    volumes:
      - hubarr_data:/data
      - /mnt/media:/media:ro # space of the media volume on the Host page
```

## Notifications

With [notifications](./notifications.md) set up, a **Host alert** is sent to administrators:

- when the CPU, the memory or the CPU temperature stays above its threshold for the chosen time;
- when a volume goes over its fill threshold (at most once every 6 hours per volume).

The tune button of the page sets the CPU and memory thresholds (90 % by default), the CPU temperature (85 °C), the time (10 minutes), the fill threshold of a volume (90 %) and the network interfaces shown (hidden ones also leave the network total of the history).

## Home page

Without [TrueNAS](./truenas.md) nor [Glances](./glances.md), the **Server load** widget of the [home page](./dashboard.md) takes the processor and network of the Host page.
