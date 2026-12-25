# Instalação

O Hubarr é distribuído como uma imagem Docker publicada no GitHub Container Registry: [`ghcr.io/kilianmahe/hubarr`](https://github.com/KilianMahe/hubarr/pkgs/container/hubarr).

> **Se vem do Docker Hub:** a imagem `naroner/hubarr` no Docker Hub fica pela 2.8.1. Substitua-a por `ghcr.io/kilianmahe/hubarr` no seu ficheiro Compose e depois execute `docker compose pull && docker compose up -d`; o volume de dados mantém-se.

## Requisitos

- Docker Engine e Docker Compose v2;
- uma máquina **amd64** (x86-64) ou **arm64** (AArch64): um PC ou servidor, um Raspberry Pi 4 ou 5 com um sistema de 64 bits, um Mac com Apple Silicon (Docker Desktop), um NAS arm64. O Docker obtém sozinho a imagem certa.

## Executar o contentor

Copie [`docker-compose.example.yml`](https://github.com/KilianMahe/hubarr/blob/main/docker-compose.example.yml) para a pasta que vai alojar o Hubarr, por exemplo `/srv/hubarr/docker-compose.yml`:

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

Depois, a partir dessa pasta:

```sh
docker compose up -d
```

Sem Compose:

```sh
docker run -d --name hubarr --restart unless-stopped \
  -p 7070:7070 -v hubarr_data:/data -e TZ=Europe/Paris \
  -e PUID=$(id -u) -e PGID=$(id -g) ghcr.io/kilianmahe/hubarr:latest
```

O Hubarr responde em `http://<o-seu-servidor>:7070`. Para um acesso em HTTPS a partir do exterior, consulte [Reverse proxy e acesso remoto](./reverse-proxy.md). O volume `hubarr_data` contém a base de dados, a respetiva cópia de segurança e os avatares. Para guardar estes ficheiros numa pasta do anfitrião, substitua-o por `./data:/data`: no arranque, o Hubarr atribui `/data` ao utilizador `PUID` e ao grupo `PGID` (1000 por predefinição) e passa depois a ser executado com essa identidade; defina os seus (`id -u`, `id -g`) para que os ficheiros lhe pertençam. Com `user:` no Compose, o Hubarr arranca diretamente como esse utilizador, sem alterar nada. A base de dados contém as chaves de API dos serviços: o Hubarr mantém-na legível apenas pelo seu proprietário e cria os outros ficheiros sem acesso para os restantes utilizadores do anfitrião. Evite `PUID=0` ou `PGID=0`, que executam o servidor como root (o Hubarr avisa disso no arranque).

Para fixar uma versão, substitua `latest` pelo seu número (`ghcr.io/kilianmahe/hubarr:1.0.0`); as versões estão listadas no [CHANGELOG](https://github.com/KilianMahe/hubarr/blob/main/CHANGELOG.md).

## Variáveis de ambiente

| Variável                  | Predefinição                     | Função                                                                                                               |
| ------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `HUBARR_PORT`             | `7070`                           | Porta de escuta no contentor                                                                                         |
| `HUBARR_DATA_DIR`         | `/data`                          | Pasta de dados persistentes                                                                                          |
| `HUBARR_LOG_LEVEL`        | `warn`                           | `fatal`, `error`, `warn`, `info`, `debug` ou `trace`                                                                 |
| `HUBARR_LOG_BUFFER_LEVEL` | _(igual a `HUBARR_LOG_LEVEL`)_   | Nível mínimo mantido para a página **Registos**, ver [Resolução de problemas](./resolucao-de-problemas.md#logs-page) |
| `HUBARR_TRUST_PROXY`      | `loopback,linklocal,uniquelocal` | Reverse proxies de confiança: `true`, `false` ou uma lista de endereços/intervalos                                   |
| `HUBARR_FRAME_ANCESTORS`  | _(vazio)_                        | Origens autorizadas a incorporar o Hubarr num iframe, separadas por espaços                                          |
| `HUBARR_BASE_PATH`        | _(vazio)_                        | Prefixo de caminho atrás de um reverse proxy (`/hubarr`), ver [Reverse proxy](./reverse-proxy.md)                    |
| `HUBARR_HOST`             | `0.0.0.0`                        | Endereço de escuta no contentor                                                                                      |
| `PUID`, `PGID`            | `1000`                           | Utilizador e grupo proprietários dos ficheiros em `/data` (ver acima)                                                |
| `TZ`                      | `UTC`                            | Fuso horário de apresentação predefinido (salvo definição nas preferências) e fuso horário dos registos              |

## Atualização

```sh
cd /srv/hubarr
docker compose pull
docker compose up -d
```

A aplicação instalada num telemóvel (PWA) atualiza-se sozinha no arranque seguinte: segue a versão da imagem, e nada mais.

As migrações da base de dados são executadas no arranque, depois de uma cópia de segurança `hubarr.db.bak`.

Copiar a pasta de dados antes de uma atualização é uma boa precaução: consulte [Cópia de segurança e restauro](./resolucao-de-problemas.md#copia-de-seguranca-e-restauro).

## Construir a imagem a partir do código-fonte

Para uma versão modificada (ou uma arquitetura diferente de amd64 e arm64), precisa também de `git` e `make` (cerca de 1 GB de disco durante a construção):

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd hubarr
make build
```

`make build` produz a imagem `hubarr:local` (use-a em vez de `ghcr.io/kilianmahe/hubarr:latest`). A construção verifica que os módulos nativos (SQLite, argon2) são carregados na imagem final e falha caso contrário. Atualização: `git pull && make build`, depois `docker compose up -d`.
