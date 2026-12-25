# Instalación

Hubarr se distribuye como una imagen Docker publicada en GitHub Container Registry: [`ghcr.io/kilianmahe/hubarr`](https://github.com/KilianMahe/hubarr/pkgs/container/hubarr).

> **Si vienes de Docker Hub:** la imagen `naroner/hubarr` de Docker Hub se detiene en la 2.8.1. Sustitúyela por `ghcr.io/kilianmahe/hubarr` en tu archivo Compose y luego ejecuta `docker compose pull && docker compose up -d`; tu volumen de datos no cambia.

## Requisitos

- Docker Engine y Docker Compose v2;
- una máquina **amd64** (x86-64) o **arm64** (AArch64): un PC o un servidor, una Raspberry Pi 4 o 5 con un sistema de 64 bits, un Mac con Apple Silicon (Docker Desktop), un NAS arm64. Docker descarga por sí solo la imagen adecuada.

## Ejecutar el contenedor

Copia [`docker-compose.example.yml`](https://github.com/KilianMahe/hubarr/blob/main/docker-compose.example.yml) en la carpeta que alojará Hubarr, por ejemplo `/srv/hubarr/docker-compose.yml`:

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

Después, desde esa carpeta:

```sh
docker compose up -d
```

Sin Compose:

```sh
docker run -d --name hubarr --restart unless-stopped \
  -p 7070:7070 -v hubarr_data:/data -e TZ=Europe/Paris \
  -e PUID=$(id -u) -e PGID=$(id -g) ghcr.io/kilianmahe/hubarr:latest
```

Hubarr responde en `http://<your-server>:7070`. Para un acceso HTTPS desde fuera, consulta [Proxy inverso y acceso remoto](./reverse-proxy.md). El volumen `hubarr_data` contiene la base de datos, su copia de seguridad y los avatares. Para guardar estos archivos en una carpeta del host, sustitúyelo por `./data:/data`: al arrancar, Hubarr asigna `/data` al usuario `PUID` y al grupo `PGID` (1000 por defecto) y luego se ejecuta con esa identidad; indica los tuyos (`id -u`, `id -g`) para que los archivos te pertenezcan. Con `user:` en Compose, Hubarr arranca directamente como ese usuario, sin cambiar nada. La base de datos contiene las claves de API de los servicios: Hubarr la mantiene legible solo por su propietario y crea sus demás archivos sin acceso para los otros usuarios del host. Evita `PUID=0` o `PGID=0`, que ejecutan el servidor como root (Hubarr lo advierte al arrancar).

Para fijar una versión, sustituye `latest` por su número (`ghcr.io/kilianmahe/hubarr:1.0.0`); las versiones se listan en el [CHANGELOG](https://github.com/KilianMahe/hubarr/blob/main/CHANGELOG.md).

## Variables de entorno

| Variable                  | Por defecto                      | Función                                                                                                                        |
| ------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `HUBARR_PORT`             | `7070`                           | Puerto de escucha dentro del contenedor                                                                                        |
| `HUBARR_DATA_DIR`         | `/data`                          | Carpeta de datos persistentes                                                                                                  |
| `HUBARR_LOG_LEVEL`        | `warn`                           | `fatal`, `error`, `warn`, `info`, `debug` o `trace`                                                                            |
| `HUBARR_LOG_BUFFER_LEVEL` | _(igual que `HUBARR_LOG_LEVEL`)_ | Nivel mínimo conservado para la página **Registros**, ver [Solución de problemas](./solucion-de-problemas.md#pagina-registros) |
| `HUBARR_TRUST_PROXY`      | `loopback,linklocal,uniquelocal` | Proxies inversos de confianza: `true`, `false` o una lista de direcciones/rangos                                               |
| `HUBARR_FRAME_ANCESTORS`  | _(vacío)_                        | Orígenes autorizados a insertar Hubarr en un iframe, separados por espacios                                                    |
| `HUBARR_BASE_PATH`        | _(vacío)_                        | Prefijo de ruta detrás de un proxy inverso (`/hubarr`), ver [Proxy inverso](./reverse-proxy.md)                                |
| `HUBARR_HOST`             | `0.0.0.0`                        | Dirección de escucha dentro del contenedor                                                                                     |
| `PUID`, `PGID`            | `1000`                           | Usuario y grupo propietarios de los archivos de `/data` (ver más arriba)                                                       |
| `TZ`                      | `UTC`                            | Zona horaria de visualización por defecto (salvo si se define en las preferencias) y zona horaria de los registros             |

## Actualización

```sh
cd /srv/hubarr
docker compose pull
docker compose up -d
```

La aplicación instalada en un teléfono (PWA) se actualiza sola en su siguiente arranque: sigue la versión de la imagen, y nada más.

Las migraciones de la base de datos se ejecutan al arrancar, tras una copia de seguridad `hubarr.db.bak`.

Copiar la carpeta de datos antes de una actualización es una buena precaución: consulta [Copia de seguridad y restauración](./solucion-de-problemas.md#copia-de-seguridad-y-restauracion).

## Construir la imagen desde el código fuente

Para una versión modificada (o una arquitectura distinta de amd64 y arm64), también necesitas `git` y `make` (alrededor de 1 GB de disco durante la construcción):

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd hubarr
make build
```

`make build` produce la imagen `hubarr:local` (úsala en lugar de `ghcr.io/kilianmahe/hubarr:latest`). La construcción comprueba que los módulos nativos (SQLite, argon2) se cargan en la imagen final y falla en caso contrario. Actualización: `git pull && make build` y luego `docker compose up -d`.
