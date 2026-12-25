# Proxy inverso y acceso remoto

Hubarr escucha por HTTP en el puerto 7070. Para acceder a él desde fuera, colócalo detrás de un **proxy inverso** (reverse proxy) que gestione HTTPS (Traefik, Caddy, Nginx Proxy Manager, nginx…). HTTPS también es necesario para instalar Hubarr como aplicación en un teléfono (ver [Aplicación móvil](./aplicacion-movil.md)).

## En un subdominio (recomendado)

`https://hubarr.example.com` → `http://hubarr:7070`. No hay nada que configurar en Hubarr.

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
        # Flujo en tiempo real (Server-Sent Events): sin búfer.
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

## Bajo una ruta (`/hubarr`)

`https://example.com/hubarr/` → Hubarr. Hay dos formas de hacerlo:

**1. El proxy transmite la ruta completa**: indica el prefijo a Hubarr.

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

**2. El proxy quita el prefijo** y lo anuncia en la cabecera `X-Forwarded-Prefix`. No hay nada que configurar en Hubarr, siempre que el proxy esté entre las direcciones de confianza (`HUBARR_TRUST_PROXY`, que cubre por defecto las redes privadas y las de Docker).

```yaml
# Traefik
labels:
  - traefik.http.routers.hubarr.rule=Host(`example.com`) && PathPrefix(`/hubarr`)
  - traefik.http.middlewares.hubarr-strip.stripprefix.prefixes=/hubarr
  - traefik.http.routers.hubarr.middlewares=hubarr-strip
```

Traefik añade `X-Forwarded-Prefix` por sí solo cuando quita un prefijo. Con nginx: `location /hubarr/ { proxy_pass http://hubarr:7070/; proxy_set_header X-Forwarded-Prefix /hubarr; }`.

En ambos casos, la aplicación, su API, el flujo en tiempo real, la documentación (`/hubarr/docs/`), el feed iCal y la PWA funcionan bajo el prefijo. La cookie de sesión se limita al prefijo (`Path=/hubarr/`): no se envía a las demás aplicaciones del mismo dominio, y dos instancias de Hubarr en el mismo host mantienen sesiones separadas.

## Direcciones de confianza

`HUBARR_TRUST_PROXY` lista los proxies cuyas cabeceras `X-Forwarded-For`, `X-Forwarded-Proto` y `X-Forwarded-Prefix` acepta Hubarr: dirección IP real de los visitantes (limitación de intentos de inicio de sesión), HTTPS (cookie `Secure`) y prefijo. Por defecto: `loopback,linklocal,uniquelocal` (bucle local, enlace local y redes privadas, y por tanto las redes de Docker). Usa `false` si Hubarr está expuesto directamente, o una lista de direcciones y rangos (`10.0.0.2, 172.18.0.0/16`) para restringirlo.

::: warning Defínelo explícitamente
Con el valor por defecto, todos los dispositivos de tu red local y todos los contenedores de la misma red Docker se consideran proxies de confianza: cualquiera de ellos puede enviar una cabecera `X-Forwarded-For` y elegir la dirección IP que ve Hubarr, lo que debilita la limitación de intentos de inicio de sesión y falsea el registro de auditoría. Hubarr registra un aviso en cada arranque mientras la variable no esté definida. Detrás de un proxy inverso, indica su dirección (`HUBARR_TRUST_PROXY=172.18.0.2`, o su red Docker); sin proxy, usa `false`.
:::

## Insertar Hubarr en un iframe

Por defecto, Hubarr se niega a mostrarse dentro de la página de otro sitio. Para insertarlo en un portal (Homarr, Organizr…), lista los orígenes autorizados, separados por espacios:

```yaml
environment:
  HUBARR_FRAME_ANCESTORS: https://portal.example.com
```

## Autenticación delante de Hubarr

Un proxy de autenticación (Authelia, Authentik…) puede proteger Hubarr además de su propio inicio de sesión. Deja pasar `/api/health` sin autenticación si tu monitorización lo consulta. Para iniciar sesión en el propio Hubarr con el mismo proveedor, usa el [inicio de sesión único (OpenID Connect)](./usuarios.md#inicio-de-sesion-unico-openid-connect): su URI de redirección sigue `X-Forwarded-Proto`, `X-Forwarded-Host` y el prefijo de un proxy de confianza.
