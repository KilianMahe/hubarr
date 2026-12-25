# Installation

Hubarr wird als Docker-Image in der GitHub Container Registry veröffentlicht: [`ghcr.io/kilianmahe/hubarr`](https://github.com/KilianMahe/hubarr/pkgs/container/hubarr).

> **Umstieg von Docker Hub:** Das Image `naroner/hubarr` auf Docker Hub endet mit 2.8.1. Ersetze es in deiner Compose-Datei durch `ghcr.io/kilianmahe/hubarr` und führe dann `docker compose pull && docker compose up -d` aus; dein Datenvolume bleibt unverändert.

## Voraussetzungen

- Docker Engine und Docker Compose v2;
- ein **amd64**- (x86-64) oder **arm64**-Rechner (AArch64): ein PC oder Server, ein Raspberry Pi 4 oder 5 mit einem 64-Bit-System, ein Mac mit Apple Silicon (Docker Desktop), ein arm64-NAS. Docker lädt das passende Image von selbst.

## Den Container starten

Kopiere [`docker-compose.example.yml`](https://github.com/KilianMahe/hubarr/blob/main/docker-compose.example.yml) in den Ordner, der Hubarr hosten soll, zum Beispiel `/srv/hubarr/docker-compose.yml`:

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
    ports:
      - '7070:7070'

volumes:
  hubarr_data:
```

Dann, aus diesem Ordner:

```sh
docker compose up -d
```

Ohne Compose:

```sh
docker run -d --name hubarr --restart unless-stopped \
  -p 7070:7070 -v hubarr_data:/data -e TZ=Europe/Paris \
  -e PUID=$(id -u) -e PGID=$(id -g) ghcr.io/kilianmahe/hubarr:latest
```

Hubarr antwortet unter `http://<dein-server>:7070`. Für HTTPS-Zugriff von außen siehe [Reverse Proxy und Fernzugriff](./reverse-proxy.md). Das Volume `hubarr_data` enthält die Datenbank, ihre Sicherung und die Avatare. Um diese Dateien in einem Host-Ordner zu behalten, ersetze es durch `./data:/data`: Beim Start übergibt Hubarr `/data` an den Benutzer `PUID` und die Gruppe `PGID` (standardmäßig 1000) und läuft dann unter dieser Identität; setze deine eigene (`id -u`, `id -g`), damit die Dateien dir gehören. Mit `user:` in Compose startet Hubarr direkt als dieser Benutzer, ohne etwas zu ändern. Die Datenbank enthält die API-Schlüssel der Dienste: Hubarr hält sie nur für ihren Eigentümer lesbar und legt seine anderen Dateien ohne Zugriff für andere Benutzer des Hosts an. Vermeide `PUID=0` oder `PGID=0`, die den Server als root ausführen (Hubarr warnt beim Start davor).

Um eine Version festzulegen, ersetze `latest` durch ihre Nummer (`ghcr.io/kilianmahe/hubarr:1.0.0`); die Versionen sind im [CHANGELOG](https://github.com/KilianMahe/hubarr/blob/main/CHANGELOG.md) aufgeführt.

## Umgebungsvariablen

| Variable                  | Standard                         | Zweck                                                                                                       |
| ------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `HUBARR_PORT`             | `7070`                           | Lauschender Port im Container                                                                               |
| `HUBARR_DATA_DIR`         | `/data`                          | Ordner für persistente Daten                                                                                |
| `HUBARR_LOG_LEVEL`        | `warn`                           | `fatal`, `error`, `warn`, `info`, `debug` oder `trace`                                                      |
| `HUBARR_LOG_BUFFER_LEVEL` | _(wie `HUBARR_LOG_LEVEL`)_       | Für die Seite **Protokolle** behaltenes Mindestlevel, siehe [Fehlerbehebung](./fehlerbehebung.md#logs-page) |
| `HUBARR_TRUST_PROXY`      | `loopback,linklocal,uniquelocal` | Vertrauenswürdige Reverse Proxys: `true`, `false` oder eine Liste von Adressen/Bereichen                    |
| `HUBARR_FRAME_ANCESTORS`  | _(leer)_                         | Ursprünge, die Hubarr in einem iframe einbetten dürfen, durch Leerzeichen getrennt                          |
| `HUBARR_BASE_PATH`        | _(leer)_                         | Pfadpräfix hinter einem Reverse Proxy (`/hubarr`), siehe [Reverse Proxy](./reverse-proxy.md)                |
| `HUBARR_HOST`             | `0.0.0.0`                        | Lauschende Adresse im Container                                                                             |
| `PUID`, `PGID`            | `1000`                           | Benutzer und Gruppe, denen die Dateien in `/data` gehören (siehe oben)                                      |
| `TZ`                      | `UTC`                            | Standardzeitzone der Anzeige (sofern nicht in den Einstellungen gesetzt) und Zeitzone der Protokolle        |

## Aktualisieren

```sh
cd /srv/hubarr
docker compose pull
docker compose up -d
```

Die auf einem Handy installierte App (PWA) aktualisiert sich beim nächsten Start selbst: Sie folgt der Image-Version und sonst nichts.

Datenbankmigrationen laufen beim Start, nach einer Sicherungskopie `hubarr.db.bak`.

Den Datenordner vor einem Update zu kopieren ist eine gute Vorsichtsmaßnahme: siehe [Sicherung und Wiederherstellung](./fehlerbehebung.md#sicherung-und-wiederherstellung).

## Das Image aus dem Quellcode bauen

Für eine modifizierte Version (oder eine andere Architektur als amd64 und arm64) brauchst du zusätzlich `git` und `make` (etwa 1 GB Speicherplatz während des Builds):

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd hubarr
make build
```

`make build` erzeugt das Image `hubarr:local` (verwende es anstelle von `ghcr.io/kilianmahe/hubarr:latest`). Der Build prüft, dass die nativen Module (SQLite, argon2) im finalen Image laden, und schlägt andernfalls fehl. Aktualisieren: `git pull && make build`, dann `docker compose up -d`.
