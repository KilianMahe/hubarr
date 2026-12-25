# Installation

Hubarr ships as a Docker image published on GitHub Container Registry: [`ghcr.io/kilianmahe/hubarr`](https://github.com/KilianMahe/hubarr/pkgs/container/hubarr).

> **Moving from Docker Hub:** the `naroner/hubarr` image on Docker Hub stops at 2.8.1. Replace it with `ghcr.io/kilianmahe/hubarr` in your Compose file, then `docker compose pull && docker compose up -d`; your data volume stays as it is.

## Requirements

- Docker Engine and Docker Compose v2;
- an **amd64** (x86-64) or **arm64** (AArch64) machine: a PC or server, a Raspberry Pi 4 or 5 with a 64-bit system, a Mac with Apple Silicon (Docker Desktop), an arm64 NAS. Docker pulls the right image by itself.

## Running the container

Copy [`docker-compose.example.yml`](https://github.com/KilianMahe/hubarr/blob/main/docker-compose.example.yml) to the folder that will host Hubarr, for example `/srv/hubarr/docker-compose.yml`:

```yaml
name: hubarr

services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    container_name: hubarr
    restart: unless-stopped
    environment:
      TZ: Europe/Paris
      PUID: 1000
      PGID: 1000
      HUBARR_LOG_LEVEL: info
    volumes:
      - hubarr_data:/data
      # Optional, read-only: audiobook import into BookOrbit.
      # - /srv/downloads:/media/downloads:ro
    ports:
      - '7070:7070'

volumes:
  hubarr_data:
```

Then, from that folder:

```sh
docker compose up -d
```

Without Compose:

```sh
docker run -d --name hubarr --restart unless-stopped \
  -p 7070:7070 -v hubarr_data:/data -e TZ=Europe/Paris \
  -e PUID=$(id -u) -e PGID=$(id -g) ghcr.io/kilianmahe/hubarr:latest
```

Hubarr answers on `http://<your-server>:7070`. For HTTPS access from outside, see [Reverse proxy and remote access](./reverse-proxy.md). The `hubarr_data` volume holds the database, its backup and the avatars. To keep these files in a host folder, replace it with `./data:/data`: at startup, Hubarr hands `/data` to user `PUID` and group `PGID` (1000 by default) and then runs under that identity; set yours (`id -u`, `id -g`) so the files belong to you. With `user:` in Compose, Hubarr starts directly as that user, without changing anything. The database holds the services' API keys: Hubarr keeps it readable by its owner only, and creates its other files without access for other users of the host. Avoid `PUID=0` or `PGID=0`, which run the server as root (Hubarr warns about it at startup).

To [import audiobooks into BookOrbit](./audible.md#import-into-bookorbit), also mount your download folder, **read-only**: `- /srv/downloads:/media/downloads:ro` under `volumes:`. Hubarr never writes there; nothing else needs to be mounted.

To pin a version, replace `latest` with its number (`ghcr.io/kilianmahe/hubarr:1.0.0`); versions are listed in the [CHANGELOG](https://github.com/KilianMahe/hubarr/blob/main/CHANGELOG.md).

## Environment variables

| Variable                  | Default                          | Purpose                                                                                         |
| ------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `HUBARR_PORT`             | `7070`                           | Listening port inside the container                                                             |
| `HUBARR_DATA_DIR`         | `/data`                          | Persistent data folder                                                                          |
| `HUBARR_LOG_LEVEL`        | `warn`                           | `fatal`, `error`, `warn`, `info`, `debug` or `trace`                                            |
| `HUBARR_LOG_BUFFER_LEVEL` | _(same as `HUBARR_LOG_LEVEL`)_   | Minimum level kept for the **Logs** page, see [Troubleshooting](./troubleshooting.md#logs-page) |
| `HUBARR_TRUST_PROXY`      | `loopback,linklocal,uniquelocal` | Trusted reverse proxies: `true`, `false` or a list of addresses/ranges                          |
| `HUBARR_FRAME_ANCESTORS`  | _(empty)_                        | Origins allowed to embed Hubarr in an iframe, separated by spaces                               |
| `HUBARR_BASE_PATH`        | _(empty)_                        | Path prefix behind a reverse proxy (`/hubarr`), see [Reverse proxy](./reverse-proxy.md)         |
| `HUBARR_HOST`             | `0.0.0.0`                        | Listening address inside the container                                                          |
| `PUID`, `PGID`            | `1000`                           | User and group owning the files in `/data` (see above)                                          |
| `TZ`                      | `UTC`                            | Default display time zone (unless set in preferences) and log time zone                         |

## Update

```sh
cd /srv/hubarr
docker compose pull
docker compose up -d
```

The app installed on a phone (PWA) updates itself on its next launch: it follows the image version, and nothing else.

Database migrations run at startup, after a `hubarr.db.bak` backup copy.

Copying the data folder before an update is a good precaution: see [Backup and restore](./troubleshooting.md#backup-and-restore).

## Building the image from source

For a modified version (or an architecture other than amd64 and arm64), you also need `git` and `make` (about 1 GB of disk during the build):

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd hubarr
make build
```

`make build` produces the `hubarr:local` image (use it instead of `ghcr.io/kilianmahe/hubarr:latest`). The build checks that the native modules (SQLite, argon2) load in the final image and fails otherwise. Update: `git pull && make build`, then `docker compose up -d`.
