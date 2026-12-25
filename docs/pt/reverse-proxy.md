# Reverse proxy e acesso remoto

O Hubarr escuta em HTTP na porta 7070. Para lhe aceder a partir do exterior, coloque-o atrás de um **reverse proxy** que trate do HTTPS (Traefik, Caddy, Nginx Proxy Manager, nginx…). O HTTPS é também necessário para instalar o Hubarr como aplicação num telemóvel (ver [Aplicação móvel](./aplicacao-movel.md)).

## Num subdomínio (recomendado)

`https://hubarr.example.com` → `http://hubarr:7070`. Nada a configurar do lado do Hubarr.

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

## Sob um caminho (`/hubarr`)

`https://example.com/hubarr/` → Hubarr. Há duas formas de o fazer:

**1. O proxy transmite o caminho completo**: indique o prefixo ao Hubarr.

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

**2. O proxy remove o prefixo** e anuncia-o no cabeçalho `X-Forwarded-Prefix`. Nada a configurar no Hubarr, desde que o proxy esteja entre os endereços de confiança (`HUBARR_TRUST_PROXY`, que abrange por predefinição as redes privadas e as redes Docker).

```yaml
# Traefik
labels:
  - traefik.http.routers.hubarr.rule=Host(`example.com`) && PathPrefix(`/hubarr`)
  - traefik.http.middlewares.hubarr-strip.stripprefix.prefixes=/hubarr
  - traefik.http.routers.hubarr.middlewares=hubarr-strip
```

O Traefik acrescenta sozinho `X-Forwarded-Prefix` quando remove um prefixo. Com o nginx: `location /hubarr/ { proxy_pass http://hubarr:7070/; proxy_set_header X-Forwarded-Prefix /hubarr; }`.

Em ambos os casos, a aplicação, a sua API, o fluxo em tempo real, a documentação (`/hubarr/docs/`), o feed iCal e a PWA funcionam todos sob o prefixo. O cookie de sessão fica limitado ao prefixo (`Path=/hubarr/`): não é enviado às outras aplicações do mesmo domínio, e duas instâncias do Hubarr no mesmo host mantêm sessões separadas.

## Endereços de confiança

`HUBARR_TRUST_PROXY` lista os proxies cujos cabeçalhos `X-Forwarded-For`, `X-Forwarded-Proto` e `X-Forwarded-Prefix` o Hubarr aceita: endereço IP real dos visitantes (limitação das tentativas de início de sessão), HTTPS (cookie `Secure`) e prefixo. Predefinição: `loopback,linklocal,uniquelocal` (loopback, link-local e redes privadas, portanto as redes Docker). Use `false` se o Hubarr estiver exposto diretamente, ou uma lista de endereços e intervalos (`10.0.0.2, 172.18.0.0/16`) para o restringir.

::: warning Defina-o explicitamente
Com a predefinição, todos os dispositivos da sua rede local e todos os contentores da mesma rede Docker são considerados proxies de confiança: qualquer um deles pode enviar um cabeçalho `X-Forwarded-For` e escolher o endereço IP que o Hubarr vê, o que enfraquece a limitação das tentativas de início de sessão e falseia o registo de auditoria. O Hubarr regista um aviso a cada arranque enquanto a variável não estiver definida. Atrás de um reverse proxy, indique o seu endereço (`HUBARR_TRUST_PROXY=172.18.0.2`, ou a sua rede Docker); sem proxy, use `false`.
:::

## Incorporar o Hubarr num iframe

Por predefinição, o Hubarr recusa ser apresentado dentro da página de outro site. Para o incorporar num portal (Homarr, Organizr…), liste as origens autorizadas, separadas por espaços:

```yaml
environment:
  HUBARR_FRAME_ANCESTORS: https://portal.example.com
```

## Autenticação à frente do Hubarr

Um proxy de autenticação (Authelia, Authentik…) pode proteger o Hubarr para além do seu próprio início de sessão. Deixe passar `/api/health` sem autenticação se a sua monitorização o consultar. Para iniciar sessão no próprio Hubarr com o mesmo fornecedor, use o [início de sessão único (OpenID Connect)](./utilizadores.md#inicio-de-sessao-unico-openid-connect): o seu URI de redirecionamento segue `X-Forwarded-Proto`, `X-Forwarded-Host` e o prefixo de um proxy de confiança.
