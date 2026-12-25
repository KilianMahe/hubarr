# Reverse Proxy und Fernzugriff

Hubarr lauscht per HTTP auf Port 7070. Um von außen darauf zuzugreifen, stelle ihn hinter einen **Reverse Proxy**, der HTTPS übernimmt (Traefik, Caddy, Nginx Proxy Manager, nginx …). HTTPS ist außerdem nötig, um Hubarr als App auf einem Handy zu installieren (siehe [Mobile App](./mobile-app.md)).

## Auf einer Subdomain (empfohlen)

`https://hubarr.example.com` → `http://hubarr:7070`. Auf Seiten von Hubarr ist nichts zu konfigurieren.

::: code-group

```txt [Caddy]
hubarr.example.com {
    reverse_proxy hubarr:7070
}
```

```nginx [nginx]
server {
    server_name hubarr.example.com;
    listen 443 ssl;
    # ssl_certificate …

    location / {
        proxy_pass http://hubarr:7070;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        # Real-time stream (Server-Sent Events): no buffering.
        proxy_buffering off;
        proxy_read_timeout 1h;
    }
}
```

```yaml [Traefik (labels)]
services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    labels:
      - traefik.enable=true
      - traefik.http.routers.hubarr.rule=Host(`hubarr.example.com`)
      - traefik.http.routers.hubarr.entrypoints=websecure
      - traefik.http.routers.hubarr.tls.certresolver=letsencrypt
      - traefik.http.services.hubarr.loadbalancer.server.port=7070
```

:::

## Unter einem Pfad (`/hubarr`)

`https://example.com/hubarr/` → Hubarr. Dafür gibt es zwei Wege:

**1. Der Proxy leitet den vollständigen Pfad weiter**: Teile Hubarr das Präfix mit.

```yaml
environment:
  HUBARR_BASE_PATH: /hubarr
```

```txt
# Caddy
handle /hubarr* {
    reverse_proxy hubarr:7070
}
```

**2. Der Proxy entfernt das Präfix** und kündigt es im Header `X-Forwarded-Prefix` an. In Hubarr ist nichts zu konfigurieren, solange der Proxy zu den vertrauenswürdigen Adressen gehört (`HUBARR_TRUST_PROXY`, das standardmäßig private und Docker-Netzwerke abdeckt).

```yaml
# Traefik
labels:
  - traefik.http.routers.hubarr.rule=Host(`example.com`) && PathPrefix(`/hubarr`)
  - traefik.http.middlewares.hubarr-strip.stripprefix.prefixes=/hubarr
  - traefik.http.routers.hubarr.middlewares=hubarr-strip
```

Traefik fügt `X-Forwarded-Prefix` von selbst hinzu, wenn es ein Präfix entfernt. Mit nginx: `location /hubarr/ { proxy_pass http://hubarr:7070/; proxy_set_header X-Forwarded-Prefix /hubarr; }`.

In beiden Fällen funktionieren die Anwendung, ihre API, der Echtzeit-Stream, die Dokumentation (`/hubarr/docs/`), der iCal-Feed und die PWA unter dem Präfix. Das Sitzungs-Cookie ist auf das Präfix beschränkt (`Path=/hubarr/`): Es wird nicht an die anderen Anwendungen derselben Domain gesendet, und zwei Hubarr-Instanzen auf demselben Host behalten getrennte Sitzungen.

## Vertrauenswürdige Adressen

`HUBARR_TRUST_PROXY` listet die Proxys auf, deren Header `X-Forwarded-For`, `X-Forwarded-Proto` und `X-Forwarded-Prefix` Hubarr vertraut: die echte IP-Adresse der Besucher (Begrenzung der Anmeldeversuche), HTTPS (`Secure`-Cookie) und das Präfix. Standard: `loopback,linklocal,uniquelocal` (Loopback, Link-Local und private Netzwerke, also auch Docker-Netzwerke). Verwende `false`, wenn Hubarr direkt erreichbar ist, oder eine Liste von Adressen und Bereichen (`10.0.0.2, 172.18.0.0/16`), um es einzuschränken.

::: warning Lege es ausdrücklich fest
Mit dem Standardwert gilt jedes Gerät deines lokalen Netzwerks und jeder Container im selben Docker-Netzwerk als vertrauenswürdiger Proxy: Jeder von ihnen kann einen Header `X-Forwarded-For` senden und die IP-Adresse wählen, die Hubarr sieht, was die Begrenzung der Anmeldeversuche schwächt und das Aktivitätsprotokoll verfälscht. Hubarr protokolliert bei jedem Start eine Warnung, solange die Variable nicht gesetzt ist. Hinter einem Reverse Proxy gib seine Adresse an (`HUBARR_TRUST_PROXY=172.18.0.2` oder sein Docker-Netzwerk); ohne Proxy verwende `false`.
:::

## Hubarr in einen iframe einbetten

Standardmäßig lehnt Hubarr es ab, innerhalb der Seite einer anderen Website angezeigt zu werden. Um es in ein Portal (Homarr, Organizr …) einzubetten, liste die erlaubten Origins auf, getrennt durch Leerzeichen:

```yaml
environment:
  HUBARR_FRAME_ANCESTORS: https://portal.example.com
```

## Authentifizierung vor Hubarr

Ein Authentifizierungs-Proxy (Authelia, Authentik …) kann Hubarr zusätzlich zur eigenen Anmeldung schützen. Lass `/api/health` ohne Authentifizierung durch, wenn dein Monitoring es abfragt. Um dich mit demselben Anbieter bei Hubarr selbst anzumelden, nutze [Single Sign-on (OpenID Connect)](./benutzer.md#single-sign-on-openid-connect): Seine Redirect-URI folgt `X-Forwarded-Proto`, `X-Forwarded-Host` und dem Präfix eines vertrauenswürdigen Proxys.
