# Arquitectura técnica

Esta página describe **cómo está construido Hubarr**: componentes, flujos, datos, seguridad y operación. Está pensada para quienes alojan Hubarr y quieren entender qué se ejecuta, y para quienes quieren contribuir (consulta también [Desarrollar Hubarr](./desarrollo.md)).

## Visión general

```
            Navegador (SPA Vue 3, PWA)
                       │  HTTPS (a través de tu proxy inverso)
                       ▼
   ┌───────────────── contenedor hubarr ────────────────┐
   │  Node.js 26 · Fastify 5                            │
   │  ├─ /            front compilado (Vite) + index.html │
   │  ├─ /docs        documentación (VitePress)          │
   │  ├─ /api/*       API JSON, flujo SSE /api/events    │
   │  ├─ caché SWR, cola de actualización, pollers       │
   │  └─ SQLite (better-sqlite3) ── /data/hubarr.db      │
   └──────────┬─────────────────────────────────────────┘
              │ HTTP(S), solo del lado del servidor
              ▼
   Radarr · Sonarr · Lidarr · Chaptarr · Prowlarr · Bazarr · Seerr · qBittorrent · Transmission
   Deluge · SABnzbd · NZBGet · Gluetun · Tautulli · Tracearr · Emby · Jellyfin · Plex · TMDB
```

Un **único proceso Node** sirve el front end, la documentación y la API. No hay base de datos externa, ni Redis, ni worker separado: la caché, la cola de actualización y el tiempo real viven en el proceso. El navegador nunca contacta directamente con un servicio; solo las imágenes de TMDB se cargan desde `image.tmdb.org`, las demás imágenes (Plex, Emby, Tracearr) pasan por un proxy de Hubarr.

## Pila de software

| Capa          | Elección                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Servidor      | Node.js 26, **Fastify 5**, **zod 4** (validación y serialización), **Drizzle ORM** + **better-sqlite3**, **argon2id** (contraseñas), undici (HTTP saliente) |
| Front end     | **Vue 3.5** + Vite, **Vuetify 4** (Material), Vue Router, Pinia, **TanStack Query**, vue-i18n con mensajes ICU (`intl-messageformat`)                       |
| Documentación | VitePress, multilingüe, integrada en la imagen                                                                                                              |
| Lenguaje      | TypeScript estricto en todas partes (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)                                                    |
| Empaquetado   | Imagen Docker única (`node:26-alpine`, `tini`, servidor bajo `PUID:PGID`, nunca root)                                                                       |

## Estructura del repositorio

Un monorepo **pnpm**:

```
apps/server         API Fastify, CLI, servicio del front end y de la documentación
  src/app.ts          ensamblaje: plugins, módulos, rutas
  src/plugins/        sesiones, CSRF, guardia de configuración, control de acceso, cabeceras
  src/modules/<x>/    un módulo por dominio (películas, series, torrents, seerr…)
  src/integrations/   un cliente por servicio, sobre una capa HTTP común
  src/cache/          caché SWR, cola de actualización, refrescadores
  src/live/           lecturas compartidas y pollers en tiempo real
  src/db/             esquema Drizzle, migraciones SQL, apertura y copia de seguridad
  src/cli/            comando `hubarr` (restablecer contraseña…)
apps/web            SPA Vue
  src/app/            arranque, router, cliente de API, stores, tema, i18n
  src/components/     componentes compartidos y sistema de diseño
  src/features/<x>/   una carpeta por pantalla o dominio
packages/shared     fuente única de los contratos: esquemas zod, tipos, i18n, tema
docs                documentación VitePress (EN en la raíz, los demás idiomas en /<código>/)
e2e                 servicios falsos (mocks) y pruebas Playwright
docker              Dockerfile multietapa y scripts de compilación
tools               conversión de traducciones, tipos OpenAPI, licencias, reglas ESLint
```

**`packages/shared` es la fuente única de los contratos**: cada endpoint declara sus esquemas zod (parámetros, cuerpo, respuesta) en `packages/shared/src/schemas`. El servidor los usa para validar la entrada y serializar la salida (una clave fuera del esquema nunca sale), y el front end para tipar sus llamadas y validar las respuestas. Un cambio de contrato rompe, por tanto, la compilación en ambos lados.

## Servidor

### Ciclo de vida de una petición

1. **`rewriteUrl`** elimina el prefijo de ruta opcional (`HUBARR_BASE_PATH`).
2. **Sesiones**: la cookie `hubarr_session` se resuelve en una sesión y un usuario.
3. **CSRF**: toda mutación exige la cabecera `x-csrf-token` de la sesión; se rechazan las peticiones `Sec-Fetch-Site` entre sitios o con una cabecera `Origin` ajena.
4. **Guardia de configuración**: mientras el asistente no esté completo, la API responde `409 SETUP_REQUIRED`.
5. **Control de acceso**: cada ruta declara su política; si no, el servidor se niega a arrancar: `config.access` es `public` (sin sesión), `user` (cualquier cuenta con sesión iniciada: rutas personales y páginas que agregan varios servicios y filtran por `request.access`), `admin` (fijado en un módulo entero por `guardAdminModule()`) o `service` (fijado por `guardServiceModule()`; una ruta que no declara ningún servicio queda reservada a los administradores), o la ruta declara `config.service`. El acceso se comprueba en `onRequest`, antes de la validación y antes del estado de configuración del servicio: una cuenta sin el derecho recibe un 403 y no averigua nada sobre el formato esperado, si el servicio está configurado o si existe un slug. `test/plugins/route-policies.test.ts` llama a todas las rutas: 401 sin sesión, 403 para una cuenta sin derechos, y la lista de rutas `user` está fijada.
6. **Guardia de servicio**: una ruta de un servicio no configurado o desactivado responde con un error explícito. Luego comprueba el derecho de la cuenta sobre el servicio (y sobre la instancia de Radarr/Sonarr): lectura para `GET`, escritura en los demás casos, salvo que la ruta declare `config.permission` (`read` para una búsqueda enviada como `POST`, `admin` para los ajustes de un servicio). Las páginas que agregan varios servicios (panel, calendario, búsqueda, Descubrir, temas en directo, bootstrap) solo leen lo que la cuenta puede leer (`request.access`).
7. **Ruta**: validación zod, llamada al servicio, respuesta serializada por su esquema.
8. **Registro de actividad**: una vez enviada la respuesta, toda mutación (`POST`, `PUT`, `PATCH`, `DELETE`) de una cuenta con sesión iniciada, y todo intento de inicio de sesión, se anota en `audit_log` (`plugins/audit.ts`). Una ruta nombra su acción con `config.audit` (`{ action, fields?, target? }`: `fields` es la lista de campos del cuerpo que se conservan, nunca el cuerpo en bruto) o `config.audit: false`; `auditModule()` da a las rutas de un módulo una acción predeterminada, y un handler puede precisar el objetivo con `auditTarget()`. Sin declaración, la entrada es `other` con la ruta declarada. Las acciones automáticas usan `app.audit.recordSystem()`.

Los errores siempre tienen la forma `{ code, message?, service?, details? }`; el front end traduce el `code`.

### Módulos y convenciones de la API

Cada dominio es un plugin de Fastify en `src/modules/<domain>`. La ruta de la API es `/api` seguido de la ruta de la página correspondiente (por ejemplo `/api/medias/films/films/7` para la página que se muestra en `/medias/films/films/7`). Así, las direcciones de las páginas siguen siendo legibles y estables.

### Integraciones

Cada servicio tiene su cliente en `src/integrations/<service>`, construido sobre una capa común (`integrations/http`):

- **tiempos de espera** de conexión y de respuesta por llamada;
- un **disyuntor por servicio y por instancia**: un fallo de conexión marca el servicio como inaccesible durante 10 s, y las llamadas siguientes fallan de inmediato en lugar de esperar al tiempo de espera;
- **estrategias de autenticación**: clave de API (cabecera o parámetro de consulta), autenticación Basic, token Bearer y sesiones propias de cada cliente (cookies de qBittorrent y Deluge, token de Transmission);
- una **protección SSRF**: se rechazan los esquemas distintos de `http(s)` y las direcciones de enlace local, también tras la resolución DNS, comprobado de nuevo en cada conexión (DNS rebinding);
- **errores tipados** (`UpstreamError`) asociados a códigos de la API (`SERVICE_UNREACHABLE`, `UPSTREAM_ERROR`…).

Los clientes de Radarr, Sonarr, Lidarr y Prowlarr se tipan a partir de sus especificaciones OpenAPI (`make openapi`); las demás respuestas se validan con zod. Los clientes de Radarr, Sonarr y Lidarr comparten `ArrClient` (`integrations/arr`), cuyos recursos comunes (comandos, etiquetas, perfiles de calidad, carpetas raíz, sistema, cola) se escriben una sola vez para la API v3 y se reescriben a `/api/v1/…` para Lidarr y Chaptarr (libros y audiolibros, solo API v1 nativa). La administración de Radarr, Sonarr, Lidarr y Chaptarr comparte un único módulo parametrizado por tipo de instancia (Lidarr y Chaptarr: solo calidad, perfiles de metadatos y carpetas raíz; su cliente HTTP reescribe las rutas comunes `/api/v3/…` a `/api/v1/…`; Chaptarr, servidor único, en `/api/livres` sin `:slug`, con perfiles por formato y sus propios perfiles de metadatos), y los tres clientes torrent comparten una sola vista gracias a adaptadores que declaran sus capacidades.

TrueNAS es la excepción al HTTP: `integrations/truenas` habla con su API WebSocket con dos transportes tras una misma interfaz —JSON-RPC 2.0 en `/api/current` (25.04+) y el protocolo antiguo en `/websocket` (24.10)—, probados en ese orden. `modules/truenas` mantiene una conexión abierta (reabierta con un retraso creciente), se suscribe a `reporting.realtime` y sirve él mismo la sonda de estado y la prueba de conexión.

### Caché y actualización

- **Caché stale-while-revalidate**: los datos costosos (bibliotecas, índice de Bazarr, vocabulario de búsqueda, idiomas de los archivos de episodios de cada instancia de Sonarr para el filtro **Idioma faltante**) se sirven desde la caché; los datos caducados se sirven al momento y se actualizan en segundo plano.
- **Cola de actualización en el proceso** (2 trabajos simultáneos, sin duplicados por clave): una actualización nunca se ejecuta dentro de la petición que la solicita.
- **Invalidación**: una mutación (añadir, eliminar, acción sobre un torrent…) invalida las entradas relacionadas para que la siguiente lectura muestre su efecto.
- **Historiales de reproducción guardados en la base de datos** (`modules/activity/history-store.ts`): los historiales de Plex, Tautulli y Tracearr (365 días) se copian en `activity_history`, una fila por reproducción identificada por su id en la fuente, con el estado de cada copia en `activity_history_sync`. La primera lectura copia todo el periodo; después, una lectura de la página Actividad, de los resúmenes de visionado o de la lista de usuarios solo pide a la fuente las reproducciones posteriores a la más reciente copiada, menos 24 horas (reproducciones que terminaron o se agruparon más tarde), como máximo una vez por minuto. Las duraciones de los títulos de Plex se leen una vez, al copiar una reproducción, y se guardan con ella. En segundo plano, cada fuente activada se lee entera una vez al día, lo que también elimina las reproducciones borradas en la fuente. Las reproducciones de más de 365 días se purgan; otra dirección de servidor o un nuevo formato de fila vacía la copia, que se vuelve a leer. Una fuente que no responde conserva su copia.

### Tiempo real

`GET /api/events?topics=…` abre un flujo **Server-Sent Events** multiplexado por pestaña. Cada tema (`downloads.qbittorrent`, `queue.radarr.films`…) tiene un **poller compartido** que solo funciona mientras existe un suscriptor y difunde cada lectura a todos ellos. Cinco pestañas abiertas en la misma página provocan, por tanto, una sola llamada al servicio por intervalo. Un fallo duplica el intervalo (hasta 2 minutos). Sin SSE, el front end recurre a un sondeo simple.

La **frecuencia de actualización** de la cuenta (`eco`, `normal`, `fast`, una preferencia de usuario) viaja con el flujo (`&rate=`): cada tema pertenece a una familia (descargas, sistema, reproducción, monitorización), y `refreshInterval()` de `@hubarr/shared` convierte su intervalo normal en el del suscriptor. Un poller sigue el intervalo más corto de sus suscriptores, nunca por debajo de un segundo, y un recién llegado más rápido adelanta la siguiente lectura. El navegador aplica la misma regla a su propio sondeo, reabre el flujo cuando cambia la frecuencia y lo cierra cuando la pestaña lleva 15 segundos oculta. Las lecturas compartidas de los datos más solicitados (torrents, cola Usenet, colas de Radarr/Sonarr, resumen de TrueNAS) son válidas durante un segundo, así que varias pestañas o cuentas en Rápida siguen haciendo como máximo una llamada por segundo a un servicio.

La **monitorización de servicios** (`modules/monitoring`) es la excepción: su poller funciona en segundo plano haya o no suscriptores. Reutiliza el estado compartido de los servicios (`ServiceHealthMonitor`, caché de 10 segundos, también detrás de la entrada de menú **Servicios**), guarda cada comprobación en `service_sample`, resume por hora las comprobaciones de más de 48 horas, lee las versiones y actualizaciones (API del servicio, o si no releases de GitHub, en caché 6 horas) y emite las notificaciones `service_down`, `service_up` y `update_available`. Una vez por hora también registra el nivel de llenado de los volúmenes (`modules/storage`: discos de las carpetas raíz de Radarr/Sonarr, pools de TrueNAS) en `storage_sample`, a partir del cual `GET /api/monitoring/storage` calcula una tendencia lineal de 30 días y la fecha estimada de llenado, y envía `storage_full` por debajo del umbral de alerta. Su comprobación de actualizaciones también ejecuta la del propio Hubarr (`modules/app-update`: última release del repositorio público con sus notas, notificación `hubarr_update`, `GET /api/a-propos/update` para los administradores).

El **resumen semanal** (`modules/weekly-digest`) tiene su propio temporizador, fijado en el día y la hora guardados con los ajustes de notificación (zona horaria del servidor): a esa hora, si un canal o un dispositivo suscrito ha marcado `weekly_digest`, lee el historial de importaciones de los últimos siete días (`/history/since` de cada instancia de Radarr, Sonarr y Lidarr y de Chaptarr) y un único resumen de visionado (Tracearr, o si no Tautulli, o si no Plex), y luego emite `weekly_digest` identificado por el día de la ocurrencia (el bus de notificaciones descarta las repeticiones, incluso entre reinicios). `GET /api/resume-semaine` construye el mismo resumen dentro del ámbito de acceso de la cuenta, compartido cinco minutos entre cuentas con los mismos derechos.

### Base de datos

SQLite en modo WAL en `HUBARR_DATA_DIR` (`/data/hubarr.db`). Tablas principales:

| Tabla                   | Contenido                                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`                  | Cuentas: correo electrónico, hash argon2id, rol, nombre, avatar, preferencias de visualización                                                                         |
| `user_permission`       | Accesos de una cuenta no administradora: servicio, instancia de Radarr/Sonarr, nivel (`read`, `write`)                                                                 |
| `session`               | Sesiones: hash SHA-256 del token, datos, caducidad deslizante                                                                                                          |
| `oidc_request`          | Cuentas de inicio de sesión único pendientes de aprobación por un administrador: emisor, sujeto, nombre, correo electrónico, último intento                            |
| `setting`               | Ajustes clave-valor en JSON validado (preferencias, panel, estado de la configuración)                                                                                 |
| `service_instance`      | Una fila por servicio o instancia: tipo, slug, nombre, URL, credenciales, opciones, predeterminada, activada, orden                                                    |
| `watchlist_item`        | Lista de seguimiento de TMDB y sus notas                                                                                                                               |
| `anime_mapping`         | Correspondencias AniList → TVDB guardadas desde la pestaña Temporada de anime (globales, todas las instancias de Sonarr), con títulos y temporada                      |
| `notification_channel`  | Canales de notificación (ntfy, Discord, Pushover, webhook): nombre, ajustes con sus secretos, eventos y prioridades                                                    |
| `notification_log`      | Notificaciones enviadas en los últimos 30 días, por canal (estado, motivo de un fallo)                                                                                 |
| `push_subscription`     | Suscripciones web push de los navegadores: cuenta, dirección push, claves del navegador, eventos marcados, último envío                                                |
| `service_sample`        | Comprobaciones de monitorización de las últimas 48 horas (objetivo, hora, éxito, latencia)                                                                             |
| `truenas_metric`        | Medidas de TrueNAS (CPU, memoria, temperatura), una por comprobación de monitorización, conservadas 7 días                                                             |
| `host_metric`           | Medidas de la máquina que ejecuta Hubarr (CPU, carga, memoria, temperatura, red, contenedor de Hubarr), una por comprobación de monitorización, conservadas 48 horas   |
| `host_metric_hourly`    | Medias horarias de `host_metric`, conservadas 30 días                                                                                                                  |
| `glances_metric`        | Medidas de la máquina leídas por Glances (CPU, carga, memoria, temperatura, red, todos los contenedores), una por comprobación de monitorización, conservadas 48 horas |
| `glances_metric_hourly` | Medias horarias de `glances_metric`, conservadas 30 días                                                                                                               |
| `gpu_metric`            | Medidas de cada tarjeta gráfica leída por gpu-dashboard (uso, vídeo, memoria, temperatura, consumo), una por comprobación de la monitorización, conservadas 48 horas   |
| `gpu_metric_hourly`     | Medias horarias de `gpu_metric`, conservadas 30 días                                                                                                                   |
| `audible_follow`        | Series y libros de Audible seguidos por cada cuenta: tipo, ASIN, mercado, título, última comprobación y su error                                                       |
| `audible_book`          | Volúmenes conocidos de cada seguimiento: ASIN, número, fecha de salida, portada, salida ya notificada                                                                  |
| `stalled_download`      | Descargas detectadas como bloqueadas: primera detección, notificada, ignorada, acción automática realizada                                                             |
| `storage_sample`        | Uso de los volúmenes (volumen, nombre, origen, bytes usados y totales), una lectura por hora, conservadas 90 días                                                      |
| `service_sample_hourly` | Comprobaciones de monitorización de más de 48 horas, resumidas por hora, conservadas 90 días                                                                           |
| `audit_log`             | Registro de actividad: cuenta, acción, objetivo, servicio, resultado, dirección IP, detalles permitidos (90 días)                                                      |

Las migraciones SQL (Drizzle) se ejecutan **al arrancar**, tras una copia `hubarr.db.bak`. El servidor se niega a arrancar con una base de datos más reciente que él (vuelta atrás de versión) o con una base de datos ajena.

## Front end

- **Arranque**: `GET /api/bootstrap` devuelve el usuario, el token CSRF, el idioma y el estado de la configuración. El tema es fijo (`packages/shared/src/theme/palette.ts`, una variante oscura y una clara): `public/theme-init.js` aplica la variante guardada por el navegador y `GET /api/theme.css` el fondo correspondiente antes del primer renderizado (sin destello de color).
- **Datos**: TanStack Query para todas las lecturas (caché, recargas, invalidación tras las mutaciones); el cliente de API añade el token CSRF, repite una vez una petición rechazada por un token caducado y traduce los errores.
- **Navegación**: las direcciones de las páginas son las que se muestran en la barra del navegador; las guardias del router gestionan la configuración, el inicio de sesión, el rol y los servicios no disponibles.
- **Interfaz**: Vuetify 4, mobile first. Menú lateral permanente en un ordenador, sin barra superior (entradas construidas por `app/drawer.ts`: Inicio, Descubrir, Calendario, Solicitudes, y luego los grupos Biblioteca y Pipeline; cada página lleva su título con `PageHeader`); en móvil, un dock flotante fuera del layout de Vuetify (`app/mobile-nav.ts`: Inicio, Películas y Series en la última instancia abierta, Calendario, Más; el contenido deja libre `--hb-dock-space` abajo, y una vista puede ocultar el dock con `useHideDock`), una página **Más** de tarjetas de navegación (`app/more.ts`, `components/NavCardList.vue`, contadores compartidos con el menú lateral en `app/nav-badges.ts`) y un botón de acción flotante redondo encima del dock; una ruta declara sus pestañas de página (`meta.tabs`, filtradas por una condición `visible` opcional, `app/route-tabs.ts`), mostradas bajo el título en móvil; los marcadores de color de las instancias usan por defecto el color del servicio, y luego `INSTANCE_COLORS`; tema único (oscuro por defecto, variante clara elegida por navegador) con un solo color de acento; los colores de servicio (`SERVICE_COLORS`) solo son marcadores junto a un nombre. Las fuentes Sora (títulos), DM Sans (texto y cifras tabulares) y JetBrains Mono (solo código: registros, rutas) van incluidas (`@fontsource`); los roles del tema, la escala tipográfica y las variables de espaciado están en `packages/shared/src/theme/palette.ts` y `app/theme/theme.css` (clases `.num` para cifras, `.code` para código, `.micro-label`); las medidas de los componentes están en `theme.css` (`--hb-radius-*`, `--hb-*-height`: botones píldora de 44 px en un ordenador y 48 px en móvil, campos de formulario de 48/52 px con radio de 14 px, campos de búsqueda píldora de 48 px, chips de filtro de 40 px, insignias de 24 px, interruptores de 46 × 28, casillas de 22 px dibujadas por `components/checkbox-icons.ts`, pestañas de 48 px con un subrayado de 3 px, diálogos con radio de 28 px sobre un velo al 60 %), aplicadas una sola vez para toda la aplicación mediante los defaults de Vuetify (`app/plugins/vuetify.ts`) y la capa `vuetify-overrides` de `components/ds/design-system.css` (botones, campos, interruptor, casilla, barras de progreso sobre el carril `track`, pestañas, tablas, diálogos, anillo de foco común). Los componentes base están en `components/ds` (`PageHeader`, `StatTile`, `SegmentedControl` para grupos de botones de elección única con `aria-pressed` y un tamaño `large`, `FilterChips` para filtros de elección única, `ToggleChips` para chips de elección múltiple, `StatusChip` para insignias de estado con un punto y una etiqueta, incluida una insignia `overlay` ligera sobre los pósteres, `PosterCard`, `ServiceDot` para marcadores de color, `StatusDot` para un punto de color seguido de su etiqueta, `progressColor()` para los rellenos de progreso): las pantallas los usan en lugar de variantes locales. Los iconos son **Material Symbols** (estilo Rounded, Apache-2.0): solo se conservan los trazados en uso en `apps/web/src/components/symbols.ts`, dibujados por un conjunto de iconos de Vuetify (`app/plugins/material-symbols.ts`) que también cubre los iconos propios de Vuetify. Para añadir un icono, copia el trazado de `rounded/<name>.svg` (o `<name>-fill.svg`) de `@material-symbols/svg-400` en ese archivo.
- **Traducciones**: un catálogo JSON por idioma (EN, FR, ES, DE, IT, PT-PT) en formato ICU en `packages/shared/src/i18n`, cargados por idioma. Una regla de ESLint prohíbe el texto en duro en los componentes.
- **Caché persistente**: una lista permitida de consultas de TanStack Query (panel, Descubrir, calendario, bibliotecas y páginas de Radarr/Sonarr) se guarda en IndexedDB (`app/query-persist.ts`, `@tanstack/query-persist-client-core`) y se restaura antes del montaje, y luego se revalida; una barra fina en la parte superior muestra la actualización. La clave de caché combina `HUBARR_VERSION` y el id del usuario, con una antigüedad máxima de 24 horas; se borra de la memoria y del almacenamiento en cuanto la sesión termina o cambia de usuario. Los registros, los ajustes, el perfil y los flujos en tiempo real nunca se guardan; las imágenes no se almacenan (solo sus URL: las públicas de TMDB o el proxy de imágenes de Hubarr), y no se conserva ninguna dirección de los servicios del usuario.
- **PWA**: manifiesto, iconos y un service worker (`public/sw.js`) que solo almacena en caché el shell de la aplicación, nunca datos. También muestra las notificaciones web push (cifradas según la RFC 8291 y firmadas con VAPID por el servidor, solo con `node:crypto`). En desarrollo (`make dev`), el worker se registra como versión `dev`: no almacena nada en caché y solo gestiona las notificaciones.

## Seguridad

- **Contraseñas** con hash argon2id; las **sesiones** usan un token aleatorio de 256 bits del que solo se guarda el hash; cookie `HttpOnly`, `SameSite=Lax`, `Secure` sobre HTTPS, cuya ruta se limita al prefijo de ruta. Los derechos se vuelven a leer en cada petición, y los flujos de actualización en directo se cierran al cerrar sesión o cuando cambian los derechos de la cuenta.
- **CSRF**: token sincronizador en cada mutación, inicio de sesión incluido, más comprobaciones de `Sec-Fetch-Site` y `Origin`.
- **Limitación de inicios de sesión**: 5 intentos en 15 minutos por cuenta e IP, 25 por IP y 50 por cuenta sea cual sea la IP (un cliente de confianza como proxy puede cambiar su `X-Forwarded-For` a voluntad). Una dirección IP desde la que la cuenta ha iniciado sesión en los últimos 30 días queda exenta de este último límite, para que los intentos desde otros lugares no puedan bloquear la cuenta. La comprobación de la contraseña actual desde el perfil tiene el mismo límite de 5 intentos.
- **Inicio de sesión con un servidor multimedia** (Plex, Emby, Jellyfin): solo pueden iniciar sesión las cuentas vinculadas a un usuario del servidor; el token que emite el servidor nunca se guarda (las sesiones de Emby y Jellyfin se cierran al momento), la contraseña solo va al servidor multimedia, y todo rechazo de un nombre de usuario y contraseña recibe la misma respuesta `INVALID_CREDENTIALS` tras la misma llamada al servidor, con la misma limitación que el inicio de sesión con contraseña.
- **Cabeceras**: CSP estricta (`script-src 'self'`, ningún script en línea en la aplicación), `frame-ancestors` configurable (`HUBARR_FRAME_ANCESTORS`), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy`.
- **Secretos de los servicios** guardados del lado del servidor y nunca devueltos al navegador; una importación que cambia el origen (esquema, host, puerto) de un servicio borra sus secretos guardados, y un secreto enmascarado de un indexador, una aplicación o un cliente solo se conserva si su destino no cambia.
- **Vinculación de cuentas**: el inicio de sesión único, el inicio de sesión con un servidor multimedia y los vínculos de Tracearr nunca se apropian de una cuenta protegida (administrador, o cuenta con contraseña); esos vínculos se hacen desde el perfil de una cuenta con sesión iniciada, o los hace un administrador; una cuenta de Tracearr solo la vincula un administrador.
- **Tamaños**: los cuerpos de petición JSON están limitados a 1 MiB (salvo subidas de archivos), y las respuestas de los servicios se leen hasta un límite fijo.
- **Peticiones salientes y errores**: las suscripciones web push solo llegan a direcciones públicas de Internet; los mensajes de error enviados al navegador no contienen ninguna URL ni dirección interna (los detalles van al registro del servidor).
- **Archivos de datos**: los archivos de `/data` no los pueden leer otros usuarios del host (la base de datos y sus copias de seguridad son privadas de la cuenta que ejecuta Hubarr).
- **Proxy de imágenes** restringido a las rutas esperadas de cada servicio.
- **Proxy inverso**: solo se confía en `X-Forwarded-*` y `X-Forwarded-Prefix` procedentes de las direcciones de `HUBARR_TRUST_PROXY`.

## Imagen Docker y operación

El `docker/Dockerfile` multietapa produce la imagen final:

1. **build**: instala las dependencias bloqueadas, compila el front end (Vite), el servidor (tsup) y la documentación (VitePress);
2. **prune**: `pnpm deploy --prod` conserva solo las dependencias de ejecución; los binarios nativos (SQLite, argon2) se cargan durante la compilación, que falla si faltan;
3. **runtime**: `node:26-alpine`, `tini`, volumen `/data`, puerto 7070, `HEALTHCHECK` en `/api/health`. El entrypoint entrega `/data` a `PUID:PGID` (1000 por defecto) y luego arranca Hubarr con esa identidad mediante `su-exec`: el servidor nunca se ejecuta como root, y el código de la aplicación pertenece a root, en solo lectura para el servidor.

La imagen se publica en GitHub Container Registry (`ghcr.io/kilianmahe/hubarr`) como manifiesto multiarquitectura, **amd64** y **arm64**; `make build` la compila desde el código fuente para la arquitectura de la máquina. El JavaScript se compila una vez en la plataforma de la máquina de compilación; better-sqlite3 y argon2 incluyen binarios musl precompilados para ambas arquitecturas, y la imagen solo conserva los del destino, así que arm64 nunca compila nada bajo emulación. Toda la configuración pasa por variables de entorno (consulta [Instalación](./instalacion.md#variables-de-entorno)). Los registros van a la salida estándar (nivel `HUBARR_LOG_LEVEL`), con los secretos enmascarados; las 1000 últimas entradas también se conservan en memoria para la página **Registros** (`GET /api/admin/logs`, nivel `HUBARR_LOG_BUFFER_LEVEL`).

**Copia de seguridad**: todo el estado de Hubarr vive en la carpeta montada en `/data` (base de datos, copia de seguridad automática, avatares). La exportación JSON de los ajustes también traslada la configuración de los servicios a otra instalación.

## Calidad

- **Vitest** para el servidor (servicios, clientes HTTP contra agentes simulados, caché, rutas mediante `fastify.inject`) y el front end (componentes, composables).
- **Playwright** contra la imagen de producción real y un servidor de **servicios falsos** (`e2e/mocks`), en escritorio y móvil, con comprobaciones de accesibilidad.
- **ESLint** (reglas con información de tipos, cabecera de licencia SPDX, sin texto en duro), **Prettier**, `vue-tsc` y comprobaciones de licencias de las dependencias.
- Estas comprobaciones se ejecutan en Docker mediante `make check` y `make e2e`, y un hook de git ejecuta el lint y las comprobaciones de tipos antes de cada commit.
