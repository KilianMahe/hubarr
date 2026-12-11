# Alertas de reproducción

Hubarr vigila las reproducciones en curso en tus servidores multimedia y envía una notificación cuando cargan demasiado el servidor o la conexión: demasiadas transcodificaciones a la vez, ancho de banda total demasiado alto o un archivo 4K transcodificándose.

Los ajustes están en **Ajustes → Automatización → Alertas de reproducción** (`/admin/settings/automation/playback-alerts`, administradores). Se aplican a todas las cuentas.

## Fuentes

Cada minuto, mientras haya al menos una regla activada, Hubarr lee las reproducciones de cada servicio configurado entre [Plex](./plex.md), [Emby](./emby.md), [Jellyfin](./jellyfin.md), [Tautulli](./tautulli.md) y [Tracearr](./tracearr.md). Un servicio que no responde queda fuera de esa lectura.

Una reproducción vista por varias fuentes se **cuenta una sola vez**. Hubarr lee primero los servidores multimedia (Plex, Emby, Jellyfin), luego Tautulli y Tracearr, y descarta una reproducción que coincida con otra ya contada:

- misma sesión de Plex (Plex y Tautulli);
- o mismo título (sin tener en cuenta mayúsculas, acentos, puntuación ni código de episodio) visto por el mismo usuario o en el mismo reproductor.

## Reglas

| Regla                                          | Alerta cuando                                                                                           | Por defecto           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------- |
| **Demasiadas transcodificaciones simultáneas** | el número de reproducciones transcodificadas supera el límite (de 1 a 50)                               | desactivada, límite 3 |
| **Ancho de banda total superado**              | la tasa de bits combinada de las reproducciones supera el límite (de 1 a 10 000 Mbps)                   | desactivada, 100 Mbps |
| **Archivo 4K transcodificado**                 | se transcodifica el vídeo de un archivo 4K (se ignora la conversión solo del audio o de los subtítulos) | desactivada           |

La regla 4K necesita la resolución del archivo de origen: Plex, Emby y Jellyfin la dan siempre; Tautulli y Tracearr la dan en sus versiones recientes.

## Notificaciones

Las alertas se envían como evento **Alerta de reproducción** (activado por defecto) a los [canales de notificación](./notificaciones.md) que lo tienen marcado, y a los navegadores de los administradores que se han suscrito a él.

- Un límite se notifica **cuando se supera**: nada más mientras siga superado, y de nuevo cuando haya vuelto por debajo del límite y se supere otra vez, como máximo una vez por hora.
- Un archivo 4K transcodificado se notifica **una vez por reproducción**, con el usuario, el título y el reproductor.

## Última lectura

La tarjeta **Última lectura** muestra las reproducciones, las transcodificaciones, el ancho de banda total y los archivos 4K transcodificados encontrados en la última lectura, la hora, las fuentes leídas y las reglas superadas. **Comprobar ahora** realiza una lectura al instante, incluso con todas las reglas desactivadas: práctico para fijar los límites a partir de lo que tu servidor hace realmente.
