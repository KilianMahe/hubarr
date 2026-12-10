# Connect Glances

[Glances](https://github.com/nicolargo/glances) is a system monitor that serves its measures over a REST API. Hubarr reads them to show the resources of a machine **and its containers** on the **Glances** page, without ever touching Docker itself: Glances keeps the Docker socket on its side. The page is reserved to administrators and appears in the side menu, in the **Infrastructure** section (in **More** on mobile), once Glances is configured.

## Requirements

- **Glances 5.0 or later**, started in web server mode (`glances -w`). Hubarr uses the API v5 (`/api/5`); an older Glances only serves `/api/4` and the page then says that Glances 5 is required.
- One Glances, so one machine, for now.

A Compose example that sees the machine's network, disks and containers:

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    network_mode: host # network interfaces of the machine
    environment:
      - GLANCES_OPT=-w # web server mode (API on port 61208)
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro # containers (Glances only)
      - /:/rootfs:ro # file systems of the machine
```

- Without `network_mode: host`, Glances only sees the network of its own container.
- Without the root mounted (`/:/rootfs:ro`), it only sees its own container's files; the files Docker mounts in it (`/etc/hosts`, `/etc/hostname`, `/etc/resolv.conf`) are always left out.
- Glances in a container gives the container ID as host name: set a **machine name** in the page settings.

To protect the API, start Glances with `--password` (and optionally `--username`, `glances` by default).

## Setup

In **Settings → External services → Glances**:

| Field    | Value                                                                   |
| -------- | ----------------------------------------------------------------------- |
| URL      | Address of Glances, e.g. `http://192.168.1.10:61208`                    |
| Username | Only if you changed it with `--username` (`glances` is used by default) |
| Password | Only if Glances was started with `--password`                           |

**Test** calls `/api/5/version`. Glances then shows up on the [Monitoring](./monitoring.md) page with its version, and its updates are checked on GitHub.

## The page

The **header** shows the machine name, system, kernel, uptime and Glances version. The page has four tabs (the open tab is kept in the address, so a link opens it directly).

### Resources

- **CPU**: model, average usage, cores and threads, per-thread bars, hottest core and **load** over 1, 5 and 15 minutes;
- **Memory**: programs, cache (given back on demand), free memory and swap;
- **Volumes**: space used of each file system;
- **Disks**: read and write rates of each whole disk (partitions are left out);
- **Temperatures**: the temperature sensors, with their thresholds when they are plausible;
- **Graphics cards**: load, memory and temperature, when Glances reports any;
- **Network**: one card per real interface (Docker's virtual interfaces are left out), current rates and the last hour; **Hide** removes an unused interface, shown again from the settings;
- **History**: CPU, memory (programs, swap and all containers), CPU temperature or network over 24 hours, 7 days or 30 days. Glances keeps only a few hours: Hubarr takes a measure at each monitoring check (every minute by default), keeps it 48 hours, then averages it per hour and keeps it 30 days.

### Containers

Name and image, state, CPU (100 % = one core), memory, network and disk rates, uptime. The list is filtered by name or image and sorted by any column (a sort menu on mobile), the most demanding first.

### Processes

Glances counters (processes, running, sleeping, threads), then the processes with their PID, name and command line, user, state, CPU, memory (resident, with its share of the total on hover), threads and disk rates. The search (name, command, user or PID) and the sort apply to the whole list; the first 100 are shown.

### Alerts

The thresholds Glances watches (CPU, load, memory, swap, volumes, sensors…), with its own thresholds:

- **Ongoing**: the measures still above their threshold, with their level, value and since when;
- **History**: the last level changes Glances keeps (up to 200, lost when Glances restarts), newest first, with the most demanding processes at the time of a CPU alert.

The page reads Glances every 10 seconds while it is open (at the **System** refresh rate of the display settings), one plugin at a time; the system and core counts are read again every 10 minutes only, and the processes and alerts only while their tab is open.

## Home page

Without [TrueNAS](./truenas.md), the **Server load** widget of the [home page](./dashboard.md) takes the CPU and network of the Glances page; without Glances either, those of the [Host](./host.md) page.
