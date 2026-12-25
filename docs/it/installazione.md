# Installazione

Hubarr è distribuito come immagine Docker pubblicata su GitHub Container Registry: [`ghcr.io/kilianmahe/hubarr`](https://github.com/KilianMahe/hubarr/pkgs/container/hubarr).

> **Se arrivi da Docker Hub:** l'immagine `naroner/hubarr` su Docker Hub si ferma alla 2.8.1. Sostituiscila con `ghcr.io/kilianmahe/hubarr` nel tuo file Compose, poi esegui `docker compose pull && docker compose up -d`; il volume dei dati resta invariato.

## Requisiti

- Docker Engine e Docker Compose v2;
- una macchina **amd64** (x86-64) o **arm64** (AArch64): un PC o un server, un Raspberry Pi 4 o 5 con un sistema a 64 bit, un Mac con Apple Silicon (Docker Desktop), un NAS arm64. Docker scarica da solo l'immagine giusta.

## Avviare il container

Copia [`docker-compose.example.yml`](https://github.com/KilianMahe/hubarr/blob/main/docker-compose.example.yml) nella cartella che ospiterà Hubarr, ad esempio `/srv/hubarr/docker-compose.yml`:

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

Poi, da quella cartella:

```sh
docker compose up -d
```

Senza Compose:

```sh
docker run -d --name hubarr --restart unless-stopped \
  -p 7070:7070 -v hubarr_data:/data -e TZ=Europe/Paris \
  -e PUID=$(id -u) -e PGID=$(id -g) ghcr.io/kilianmahe/hubarr:latest
```

Hubarr risponde su `http://<your-server>:7070`. Per un accesso HTTPS dall'esterno, vedi [Reverse proxy e accesso remoto](./reverse-proxy.md). Il volume `hubarr_data` contiene il database, il suo backup e gli avatar. Per tenere questi file in una cartella dell'host, sostituiscilo con `./data:/data`: all'avvio, Hubarr assegna `/data` all'utente `PUID` e al gruppo `PGID` (1000 per impostazione predefinita) e poi gira con quell'identità; imposta i tuoi (`id -u`, `id -g`) perché i file ti appartengano. Con `user:` in Compose, Hubarr si avvia direttamente con quell'utente, senza cambiare nulla. Il database contiene le chiavi API dei servizi: Hubarr lo mantiene leggibile solo dal proprietario e crea gli altri file senza accesso per gli altri utenti dell'host. Evita `PUID=0` o `PGID=0`, che fanno girare il server come root (Hubarr lo segnala all'avvio).

Per fissare una versione, sostituisci `latest` con il suo numero (`ghcr.io/kilianmahe/hubarr:1.0.0`); le versioni sono elencate nel [CHANGELOG](https://github.com/KilianMahe/hubarr/blob/main/CHANGELOG.md).

## Variabili d'ambiente

| Variabile                 | Predefinito                      | Scopo                                                                                                                     |
| ------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `HUBARR_PORT`             | `7070`                           | Porta di ascolto nel container                                                                                            |
| `HUBARR_DATA_DIR`         | `/data`                          | Cartella dei dati persistenti                                                                                             |
| `HUBARR_LOG_LEVEL`        | `warn`                           | `fatal`, `error`, `warn`, `info`, `debug` o `trace`                                                                       |
| `HUBARR_LOG_BUFFER_LEVEL` | _(come `HUBARR_LOG_LEVEL`)_      | Livello minimo conservato per la pagina **Log**, vedi [Risoluzione dei problemi](./risoluzione-dei-problemi.md#logs-page) |
| `HUBARR_TRUST_PROXY`      | `loopback,linklocal,uniquelocal` | Reverse proxy attendibili: `true`, `false` o un elenco di indirizzi/intervalli                                            |
| `HUBARR_FRAME_ANCESTORS`  | _(vuoto)_                        | Origini autorizzate a incorporare Hubarr in un iframe, separate da spazi                                                  |
| `HUBARR_BASE_PATH`        | _(vuoto)_                        | Prefisso di percorso dietro un reverse proxy (`/hubarr`), vedi [Reverse proxy](./reverse-proxy.md)                        |
| `HUBARR_HOST`             | `0.0.0.0`                        | Indirizzo di ascolto nel container                                                                                        |
| `PUID`, `PGID`            | `1000`                           | Utente e gruppo proprietari dei file in `/data` (vedi sopra)                                                              |
| `TZ`                      | `UTC`                            | Fuso orario di visualizzazione predefinito (salvo diversa impostazione nelle preferenze) e fuso orario dei log            |

## Aggiornamento

```sh
cd /srv/hubarr
docker compose pull
docker compose up -d
```

L'app installata su un telefono (PWA) si aggiorna da sola al successivo avvio: segue la versione dell'immagine, e nient'altro.

Le migrazioni del database vengono eseguite all'avvio, dopo una copia di backup `hubarr.db.bak`.

Copiare la cartella dei dati prima di un aggiornamento è una buona precauzione: vedi [Backup e ripristino](./risoluzione-dei-problemi.md#backup-e-ripristino).

## Compilare l'immagine dai sorgenti

Per una versione modificata (o un'architettura diversa da amd64 e arm64), servono anche `git` e `make` (circa 1 GB di disco durante la compilazione):

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd hubarr
make build
```

`make build` produce l'immagine `hubarr:local` (usala al posto di `ghcr.io/kilianmahe/hubarr:latest`). La compilazione verifica che i moduli nativi (SQLite, argon2) si carichino nell'immagine finale e fallisce in caso contrario. Aggiornamento: `git pull && make build`, poi `docker compose up -d`.
