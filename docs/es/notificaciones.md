# Notificaciones

Hubarr puede enviar sus eventos a uno o varios **canales**:

- [ntfy](https://ntfy.sh): la aplicación ntfy (Android, iOS, web, escritorio) los muestra en tu teléfono u ordenador, a través del servicio público `ntfy.sh` o de tu propio servidor;
- **Discord**: un mensaje en un canal de tu servidor, a través de un webhook;
- [Pushover](https://pushover.net): la aplicación Pushover (Android, iOS, escritorio);
- **Webhook**: una petición JSON firmada enviada a tu propia dirección (domótica, scripts…).

El ajuste es global y está reservado a los administradores: **Ajustes → Notificaciones**. Cada canal tiene sus propios eventos y prioridades, y es independiente de los demás: una caída de Discord no retrasa ni impide las notificaciones de ntfy. Cada cuenta también puede recibir [notificaciones en su navegador](#notificaciones-del-navegador-web-push), desde su perfil.

## Canales

**Añadir un canal** ofrece los cuatro tipos. Cada canal tiene un **Nombre** (que se muestra en la lista y en el historial) y un interruptor **Activo**, que detiene los envíos sin perder su configuración. La lista muestra el tipo de cada canal, el número de eventos marcados y su estado: **Activo**, **Desactivado** o **Incompleto** cuando falta un campo obligatorio.

Igual que con los servicios, los secretos nunca vuelven al navegador: una vez guardado, el campo queda vacío con **Guardado, déjalo vacío para conservarlo**. No forman parte de la exportación de la configuración.

### ntfy

| Campo                      | Uso                                                                                                                                                                                                                                     |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dirección del servidor** | `https://ntfy.sh` por defecto, o la dirección de tu propio servidor ntfy.                                                                                                                                                               |
| **Tema**                   | El tema al que se suscribe tu aplicación ntfy: letras, cifras, `-` y `_`, 64 caracteres como máximo. En `ntfy.sh`, cualquiera que conozca el tema puede leerlo: elige un nombre difícil de adivinar o protégelo con un token de acceso. |
| **Autenticación**          | **Ninguna**, **Token de acceso** (un token de ntfy, `tk_…`) o **Usuario y contraseña**. **Borrar la credencial guardada** elimina un token o una contraseña guardados.                                                                  |

### Discord

En Discord, abre los ajustes del canal, luego **Integraciones → Webhooks → Nuevo webhook**, y **Copiar URL del webhook**. Pégala en **Dirección del webhook**: contiene el token del webhook, así que Hubarr deja de mostrarla una vez guardada.

Cada notificación es un embed con el título, el mensaje, un enlace a la página de Hubarr correspondiente y un color según la gravedad del evento (rojo para un servicio inaccesible o una alerta de TrueNAS, naranja para una descarga bloqueada o una alerta de reproducción, verde para un servicio que vuelve o una descarga terminada, azul en los demás casos). Discord no tiene prioridad. Las menciones como `@everyone` en un nombre nunca se activan.

### Pushover

Crea una aplicación en [pushover.net](https://pushover.net/apps/build) y rellena su **Token de la aplicación** (API Token) y tu **Clave de usuario o de grupo** (ambos de 30 letras y cifras). **Dispositivos** es opcional: nombres de dispositivos separados por comas, o vacío para todos. Las prioridades siguen la escala de ntfy: **Mínima** es silenciosa (Pushover -2), **Baja** es discreta (-1), **Normal** es normal (0), **Alta** y **Urgente** son altas (1). Hubarr nunca usa la prioridad de emergencia de Pushover, que exige una confirmación.

### Webhook

Hubarr envía una petición `POST` con un cuerpo JSON a la **Dirección de recepción** por cada notificación. Hubarr genera el **secreto de firma** al guardar el canal y lo muestra **una sola vez**: cópialo en ese momento y guárdalo junto al receptor. **Regenerar el secreto** da uno nuevo; el anterior deja de funcionar al instante.

```json
{
  "version": 1,
  "id": "9b2f6c1e-5d1a-4c55-a0e4-0c8f3a7d2b61",
  "event": "service_down",
  "severity": "error",
  "priority": 4,
  "title": "Radarr unreachable",
  "message": "Radarr has not answered for 5 minutes.",
  "url": "https://example.com/hubarr/",
  "image": null,
  "timestamp": "2026-12-01T12:00:00.000Z"
}
```

| Campo       | Contenido                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`   | Versión del cuerpo, `1`. Solo cambia si se elimina un campo o cambia su significado.                                                                                                                                                                                                                                                                                                        |
| `id`        | Identificador único del envío, para ignorar un duplicado.                                                                                                                                                                                                                                                                                                                                   |
| `event`     | `service_down`, `service_up`, `update_available`, `hubarr_update`, `download_stalled`, `auto_action`, `truenas_alert`, `host_alert`, `gpu_alert`, `seerr_request`, `bookorbit_request`, `bookorbit_request_available`, `download_completed`, `media_imported`, `playback_alert`, `storage_full`, `weekly_digest`, `oidc_pending`, `audible_release` o `test` (botón **Enviar una prueba**). |
| `severity`  | `error`, `warning`, `success` o `info`.                                                                                                                                                                                                                                                                                                                                                     |
| `priority`  | De `1` (mínima) a `5` (urgente), según lo elegido para el evento.                                                                                                                                                                                                                                                                                                                           |
| `url`       | La página de Hubarr correspondiente, o `null` sin dirección pública.                                                                                                                                                                                                                                                                                                                        |
| `image`     | Imagen pública de la película, serie, álbum o libro importado (póster de TMDB, portada) para **Medio importado**, o la portada del libro para **Lanzamiento en Audible**, `null` en otro caso.                                                                                                                                                                                              |
| `timestamp` | Hora del evento (ISO 8601).                                                                                                                                                                                                                                                                                                                                                                 |
| `link`      | Solo para **Lanzamiento en Audible**: `{ "label": "Abrir en Audible", "url": "https://www.audible.es/pd/…" }`.                                                                                                                                                                                                                                                                              |

Cabeceras:

- `X-Hubarr-Event`: el evento, como en el cuerpo;
- `X-Hubarr-Timestamp`: hora del envío, en segundos Unix;
- `X-Hubarr-Signature`: `sha256=` seguido del HMAC-SHA256 en hexadecimal, con el secreto como clave, de `<timestamp>.<raw body>`.

#### Verificar una firma

El receptor vuelve a calcular la firma sobre el **cuerpo en bruto** (tal como se recibe, antes de cualquier análisis JSON), la compara en tiempo constante y rechaza una marca de tiempo antigua, que es la que llevaría una petición repetida. En Node.js:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_SECONDS = 5 * 60;

export function verifyHubarr(secret, rawBody, headers) {
  const timestamp = headers['x-hubarr-timestamp'];
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const expected = `sha256=${createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  const received = String(headers['x-hubarr-signature'] ?? '');
  return (
    received.length === expected.length &&
    timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  );
}
```

En Python:

```python
import hashlib, hmac, time

def verify_hubarr(secret: str, raw_body: bytes, headers) -> bool:
    timestamp = headers.get("X-Hubarr-Timestamp", "")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300:
        return False
    digest = hmac.new(secret.encode(), timestamp.encode() + b"." + raw_body, hashlib.sha256)
    expected = "sha256=" + digest.hexdigest()
    return hmac.compare_digest(expected, headers.get("X-Hubarr-Signature", ""))
```

## Envío y reintentos

Hubarr envía un evento a todos los canales activos que lo tienen marcado, todos a la vez. Un fallo temporal (red, tiempo de espera agotado, límite de peticiones, error del servidor `5xx`) se reintenta dos veces, a los 2 segundos y luego a los 10 segundos; un rechazo (token incorrecto, webhook eliminado…) no. **Enviar una prueba** nunca se reintenta, para que su resultado se muestre al instante.

**Enviar una prueba** (en la lista o en la ventana del canal) envía un mensaje de prueba con los ajustes guardados (los cambios en curso se guardan antes), incluso si el canal o sus eventos están desactivados; el resultado se muestra al instante y en el historial.

## Enlace de las notificaciones

**Dirección pública de Hubarr** es opcional y común a todos los canales: la dirección con la que abres Hubarr desde fuera, prefijo de ruta incluido (por ejemplo `https://example.com/hubarr`). Al hacer clic en una notificación (o en el título de un embed de Discord, o en el enlace de un mensaje de Pushover) se abre entonces la página correspondiente; un webhook la recibe en `url`.

El enlace lleva al propio elemento siempre que Hubarr sabe cuál es:

| Evento                                                             | Página abierta                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medio importado                                                    | La página de la película, la serie, el álbum o el libro                                                                                                                                                                                             |
| Acción automática (importación automática)                         | La página de la película, la serie, el álbum o el libro importado; **Ajustes → Automatización → Tareas** cuando una descarga contenía varios                                                                                                        |
| Descarga terminada                                                 | La página de la película o la serie cuando la descarga viene de Radarr o Sonarr (categoría del torrent o del elemento de SABnzbd, encontrado en el historial de grabs de la instancia); si no, **Descargas**                                        |
| Descarga bloqueada, Acción automática (descarga bloqueada)         | La página de la película, la serie, el álbum o el libro que sigue el elemento de la cola; si no, **Descargas**                                                                                                                                      |
| Alerta de reproducción                                             | **Actividad → En reproducción**                                                                                                                                                                                                                     |
| Nueva solicitud de Seerr                                           | Las solicitudes de Seerr (pendientes primero, con los botones de aprobación)                                                                                                                                                                        |
| Nueva solicitud de libro, Libro solicitado disponible (BookOrbit)  | **Solicitudes → BookOrbit**                                                                                                                                                                                                                         |
| Servicio inaccesible, Servicio de vuelta, Actualización disponible | **Monitorización**, que muestra el estado, el historial y la actualización de cada servicio                                                                                                                                                         |
| Almacenamiento casi lleno                                          | **Monitorización**                                                                                                                                                                                                                                  |
| Otros eventos                                                      | Su propia página: **TrueNAS**, **Host**, **Audible**, **Resumen semanal**, **Acerca de** (nueva versión de Hubarr), **Ajustes → Usuarios** (cuenta pendiente de aprobación), **Ajustes → Automatización → Idiomas automáticos** (acción automática) |

Abierto sin sesión (teléfono sin sesión iniciada, sesión caducada), el enlace pasa por la pantalla de inicio de sesión y luego abre la página pedida, sea cual sea el método de inicio de sesión (contraseña, Plex, Emby, Jellyfin o inicio de sesión único).

## Eventos

En la pestaña **Eventos** de cada canal, cada tipo de evento se marca o no, con su prioridad (de **Mínima** a **Urgente**; Discord no tiene). El mismo evento (mismo servicio, misma descarga…) no se envía una y otra vez a un canal: solo se vuelve a enviar tras su plazo de repetición, aunque Hubarr se reinicie entretanto. Un canal añadido más tarde sigue recibiendo los eventos ya enviados a otros.

| Evento                                  | Por defecto         | Plazo de repetición     |
| --------------------------------------- | ------------------- | ----------------------- |
| Servicio inaccesible                    | activado, alta      | 6 horas                 |
| Servicio de vuelta                      | activado, normal    | 5 minutos               |
| Actualización disponible                | activado, baja      | una vez por versión     |
| Nueva versión de Hubarr                 | activado, normal    | una vez por versión     |
| Descarga bloqueada                      | activado, normal    | 12 horas                |
| Acción automática                       | activado, normal    | 5 minutos               |
| Alerta de TrueNAS                       | activado, alta      | 6 horas                 |
| Alerta del host                         | activado, alta      | 6 horas                 |
| Alerta de la tarjeta gráfica            | activado, alta      | 6 horas                 |
| Nueva solicitud de Seerr                | desactivado, normal | una vez por solicitud   |
| Nueva solicitud de libro (BookOrbit)    | desactivado, normal | una vez por solicitud   |
| Libro solicitado disponible (BookOrbit) | desactivado, baja   | una vez por solicitud   |
| Descarga terminada                      | desactivado, baja   | una vez por descarga    |
| Medio importado                         | desmarcado, baja    | una vez por importación |
| Alerta de reproducción                  | activado, normal    | 1 hora                  |
| Almacenamiento casi lleno               | activado, alta      | 1 semana por volumen    |
| Resumen semanal                         | desactivado, baja   | una vez por semana      |
| Cuenta pendiente de aprobación          | activado, normal    | una vez por cuenta      |

Los eventos los producen las funciones que los vigilan, a medida que están disponibles: la [monitorización de servicios](./monitorizacion.md) envía **Servicio inaccesible** (tras el plazo de alerta definido en **Ajustes → Automatización → Monitorización**, 5 minutos por defecto), **Servicio restablecido** y **Actualización disponible**, y **Nueva versión de Hubarr** cuando se publica una nueva versión de Hubarr ([Aviso de nueva versión](./primer-inicio.md#aviso-de-nueva-version)); las [descargas bloqueadas](./descargas-bloqueadas.md) envían **Descarga bloqueada** y, para las sustituciones automáticas, **Acción automática**; la importación automática de las descargas de Radarr y Sonarr envía **Acción automática**; los clientes de descarga (qBittorrent, Transmission, Deluge, SABnzbd, NZBGet) envían **Descarga terminada** cuando una descarga llega al 100 %, comprobado cada 2 minutos; [Seerr](./seerr.md) envía **Nueva solicitud de Seerr** por cada nueva solicitud, comprobado cada 2 minutos; [BookOrbit](./bookorbit.md#solicitudes-de-libros) envía **Nueva solicitud de libro (BookOrbit)** por cada nueva solicitud pendiente y **Libro solicitado disponible (BookOrbit)** cuando una solicitud llega a la biblioteca, comprobado cada 2 minutos; [TrueNAS](./truenas.md) envía **Alerta de TrueNAS** (pool en mal estado, alerta crítica, CPU o memoria por encima de su umbral); la página [Host](./host.md) envía **Alerta del host** (CPU, memoria o temperatura por encima de su umbral, volumen casi lleno); la página [Tarjeta gráfica](./gpu-dashboard.md) envía **Alerta de la tarjeta gráfica** (temperatura por encima de su umbral); las [alertas de reproducción](./alertas-de-reproduccion.md) envían **Alerta de reproducción** (demasiadas transcodificaciones, ancho de banda superado, archivo 4K transcodificado); la [previsión de almacenamiento](./monitorizacion.md#prevision-de-almacenamiento) envía **Almacenamiento casi lleno** cuando un disco o un pool se llenará antes que la alerta de almacenamiento (30 días por defecto); el [resumen semanal](./resumen-semanal.md) envía **Resumen semanal** una vez por semana, el día y a la hora definidos en la tarjeta **Resumen semanal** de **Ajustes → Notificaciones** (lunes, 9:00 por defecto); el [inicio de sesión único](./usuarios.md#aprobar-cuentas) envía **Cuenta pendiente de aprobación** cuando una persona desconocida inicia sesión a través del proveedor OpenID Connect. La página [Audible](./audible.md) envía **Lanzamiento en Audible** para las series y libros que sigue cada cuenta (solo los seguimientos de los administradores llegan a los canales).

Para estos eventos, Hubarr recuerda lo que ya ha visto: la primera comprobación de un cliente, de Seerr o de BookOrbit solo registra la situación actual, no se envía nada del pasado, y tras un reinicio las solicitudes y descargas terminadas mientras Hubarr estaba detenido se envían una vez, sin una avalancha de antiguas. Un torrent añadido sobre datos ya presentes (cross-seed, por ejemplo) no es una descarga terminada. Mientras un cliente, Seerr o BookOrbit está inaccesible, no se envía nada y no se olvida nada.

## Importaciones

**Medio importado** avisa de que Radarr, Sonarr, Lidarr o Chaptarr ha importado una película, un episodio, un álbum o un libro, comprobado cada 2 minutos. Se ajusta en dos niveles, que se suman (una importación solo se envía una vez por canal y por dispositivo):

- **Por instancia**: una vez marcado el evento en un canal (**Ajustes → Notificaciones**, pestaña **Eventos**) o en un dispositivo (**Perfil → Notificaciones**), aparece debajo la lista **Instancias de las importaciones**: se envía cada importación de las instancias marcadas. Un canal o un dispositivo nuevo empieza con todas las instancias marcadas.
- **Por elemento**: el botón de campana **Notificarme de los lanzamientos** de la página de una película, una serie, un artista, un álbum o un libro sigue solo ese elemento, para tu cuenta: la película en cuanto está disponible, cada episodio nuevo de la serie, cada álbum nuevo del artista, el álbum o el libro en cuanto se importa. En el teléfono, el botón está en el menú **Más** de la barra de acciones. Se envía a todos tus dispositivos suscritos, aunque el evento o la instancia no estén marcados en ellos: activa primero las notificaciones de un dispositivo (**Perfil → Notificaciones**). **Dejar de notificarme**, en el mismo botón o en la tarjeta **Elementos seguidos** de tu perfil, lo detiene. Los elementos seguidos por un administrador también se envían a los canales que marcaron **Medio importado**.

Los episodios de una misma descarga (una temporada completa) dan una sola notificación («Nuevos episodios: Severance», «3 episodios, temporada 2»), y las pistas de un álbum también: una notificación por álbum. Las mejoras de calidad también se notifican, indicadas como tales. El mensaje indica la calidad y la instancia, y un clic abre la página del elemento. ntfy, Discord y los webhooks muestran además el póster o la portada: una imagen pública (TMDB…), nunca la dirección de tus propios servicios.

Como con las descargas, la primera comprobación de una instancia solo registra el estado; tras un reinicio, las importaciones hechas mientras Hubarr estaba detenido se envían una vez (las de las últimas 24 horas). Una cuenta solo recibe las importaciones de las instancias que puede leer. Un elemento seguido cuya instancia se eliminó, o que se retiró de su instancia, se olvida automáticamente (comprobado una vez al día).

## Notificaciones del navegador (web push)

Además de los canales, **cada cuenta** puede recibir notificaciones directamente en su navegador, en un ordenador o un teléfono, incluso con Hubarr cerrado: **Perfil → Notificaciones → Activar en este dispositivo**. El navegador pide permiso y luego el dispositivo aparece con su propia lista de eventos para marcar. **Enviar una prueba** comprueba que funciona; **Desactivar** cancela su suscripción. Los demás dispositivos suscritos de la cuenta se listan debajo, cada uno con un botón para cancelar su suscripción (un teléfono perdido, un navegador antiguo). **Cerrar sesión** también cancela la suscripción del dispositivo, para que la siguiente persona que use un ordenador compartido no reciba tus notificaciones; vuelve a activarlas tras iniciar sesión de nuevo.

Una cuenta solo recibe los eventos que su acceso permite, comprobado de nuevo en cada envío (un acceso retirado detiene al instante las notificaciones correspondientes):

| Evento                                         | Quién puede recibirlo                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| Servicio inaccesible, de vuelta, actualización | administradores                                                          |
| Acción automática, alerta de reproducción      | administradores                                                          |
| Almacenamiento casi lleno, resumen semanal     | administradores                                                          |
| Alerta del host                                | administradores                                                          |
| Alerta de la tarjeta gráfica                   | administradores                                                          |
| Descarga bloqueada, descarga terminada         | acceso a al menos un cliente de descarga                                 |
| Medio importado                                | acceso de **lectura** a la instancia (Radarr, Sonarr, Lidarr o Chaptarr) |
| Alerta de TrueNAS                              | acceso a TrueNAS                                                         |
| Nueva solicitud de Seerr                       | acceso de **Escritura** a Seerr (quienes aprueban las solicitudes)       |
| Nueva solicitud de libro (BookOrbit)           | acceso de **Escritura** a BookOrbit (quienes aprueban las solicitudes)   |
| Libro solicitado disponible (BookOrbit)        | acceso a BookOrbit                                                       |
| Lanzamiento en Audible                         | acceso a Audible (seguimientos de la propia cuenta)                      |

Requisitos:

- Hubarr debe abrirse por **HTTPS** (o en `localhost`): los navegadores rechazan las notificaciones en una dirección `http` sin cifrar. Detrás de un [proxy inverso](./reverse-proxy.md), usa su dirección HTTPS.
- En **iPhone y iPad** (iOS 16.4 o posterior), primero [añade Hubarr a la pantalla de inicio](./aplicacion-movil.md) y luego activa las notificaciones desde la aplicación instalada.
- Hubarr debe poder llegar al servicio push del navegador (Google para Chrome, Edge y Android, Mozilla para Firefox, Apple para Safari) por HTTPS. El mensaje va cifrado de extremo a extremo para el navegador: el servicio push no puede leerlo. Solo se aceptan servicios push de la Internet pública: se rechaza una suscripción que apunte a una dirección de la red local.

El mismo evento no se repite dentro de su plazo, igual que con los canales. Al hacer clic en una notificación se abre la página de Hubarr correspondiente (no hace falta dirección pública). El historial de **Ajustes → Notificaciones** muestra una línea **Web push** por envío, correcta cuando al menos un dispositivo la ha recibido; un dispositivo cuya suscripción ha caducado o ha sido revocada por el navegador se elimina solo. Hubarr conserva hasta 10 dispositivos por cuenta: suscribir un undécimo sustituye al más antiguo.

## Historial

**Últimos envíos** lista las notificaciones de los últimos 30 días, de la más reciente a la más antigua: fecha, evento, canal, título y, en caso de fallo, su motivo (canal inaccesible, token rechazado, límite de peticiones, error HTTP…). El historial de un canal eliminado se conserva hasta que caduca. Las entradas más antiguas se eliminan automáticamente.
