# Reverse proxy e accesso remoto

Hubarr ascolta in HTTP sulla porta 7070. Per raggiungerlo dall'esterno, mettilo dietro un **reverse proxy** che gestisca HTTPS (Traefik, Caddy, Nginx Proxy Manager, nginx…). HTTPS è richiesto anche per installare Hubarr come app su un telefono (vedi [App mobile](./app-mobile.md)).

## Su un sottodominio (consigliato)

`https://hubarr.example.com` → `http://hubarr:7070`. Niente da configurare lato Hubarr.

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

## Sotto un percorso (`/hubarr`)

`https://example.com/hubarr/` → Hubarr. Ci sono due modi per farlo:

**1. Il proxy inoltra il percorso completo**: indica il prefisso a Hubarr.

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

**2. Il proxy rimuove il prefisso** e lo annuncia nell'intestazione `X-Forwarded-Prefix`. Niente da configurare in Hubarr, a condizione che il proxy sia tra gli indirizzi attendibili (`HUBARR_TRUST_PROXY`, che copre per impostazione predefinita le reti private e Docker).

```yaml
# Traefik
labels:
  - traefik.http.routers.hubarr.rule=Host(`example.com`) && PathPrefix(`/hubarr`)
  - traefik.http.middlewares.hubarr-strip.stripprefix.prefixes=/hubarr
  - traefik.http.routers.hubarr.middlewares=hubarr-strip
```

Traefik aggiunge da solo `X-Forwarded-Prefix` quando rimuove un prefisso. Con nginx: `location /hubarr/ { proxy_pass http://hubarr:7070/; proxy_set_header X-Forwarded-Prefix /hubarr; }`.

In entrambi i casi, l'applicazione, la sua API, il flusso in tempo reale, la documentazione (`/hubarr/docs/`), il feed iCal e la PWA funzionano tutti sotto il prefisso. Il cookie di sessione è limitato al prefisso (`Path=/hubarr/`): non viene inviato alle altre applicazioni dello stesso dominio, e due istanze di Hubarr sullo stesso host mantengono sessioni separate.

## Indirizzi attendibili

`HUBARR_TRUST_PROXY` elenca i proxy di cui Hubarr considera attendibili le intestazioni `X-Forwarded-For`, `X-Forwarded-Proto` e `X-Forwarded-Prefix`: indirizzo IP reale dei visitatori (limitazione dei tentativi di accesso), HTTPS (cookie `Secure`) e prefisso. Predefinito: `loopback,linklocal,uniquelocal` (loopback, link-local e reti private, quindi le reti Docker). Usa `false` se Hubarr è esposto direttamente, oppure un elenco di indirizzi e intervalli (`10.0.0.2, 172.18.0.0/16`) per restringerlo.

::: warning Impostalo esplicitamente
Con il valore predefinito, ogni dispositivo della tua rete locale e ogni container della stessa rete Docker è considerato un proxy attendibile: chiunque di loro può inviare un'intestazione `X-Forwarded-For` e scegliere l'indirizzo IP che Hubarr vede, il che indebolisce la limitazione dei tentativi di accesso e falsifica il registro di audit. Hubarr registra un avviso a ogni avvio finché la variabile non è impostata. Dietro un reverse proxy, indica il suo indirizzo (`HUBARR_TRUST_PROXY=172.18.0.2`, o la sua rete Docker); senza proxy, usa `false`.
:::

## Incorporare Hubarr in un iframe

Per impostazione predefinita, Hubarr rifiuta di essere visualizzato all'interno della pagina di un altro sito. Per incorporarlo in un portale (Homarr, Organizr…), elenca le origini autorizzate, separate da spazi:

```yaml
environment:
  HUBARR_FRAME_ANCESTORS: https://portal.example.com
```

## Autenticazione davanti a Hubarr

Un proxy di autenticazione (Authelia, Authentik…) può proteggere Hubarr in aggiunta al suo accesso. Lascia passare `/api/health` senza autenticazione se il tuo monitoraggio lo interroga. Per accedere a Hubarr stesso con lo stesso provider, usa il [single sign-on (OpenID Connect)](./utenti.md#single-sign-on-openid-connect): il suo URI di reindirizzamento segue `X-Forwarded-Proto`, `X-Forwarded-Host` e il prefisso di un proxy attendibile.
