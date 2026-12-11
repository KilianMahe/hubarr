# Descargas bloqueadas

Hubarr detecta las descargas que dejan de avanzar y las coloca en el bloque **Pendiente** del [panel](./panel.md#pendiente), con lo que necesitas para resolverlas.

## Qué se considera bloqueado

Hubarr comprueba los clientes de descarga y las colas de Radarr, Sonarr, Lidarr y Chaptarr cada 2 minutos, en segundo plano:

- **qBittorrent**: un torrent que el propio qBittorrent indica como bloqueado (`stalledDL`);
- **Transmission y Deluge**: un torrent que se está descargando, incompleto, sin ninguna fuente y sin velocidad;
- **Radarr, Sonarr, Lidarr y Chaptarr**: un elemento de la cola con un aviso mientras se descarga (para Lidarr, la línea muestra el artista y el álbum; para Chaptarr, el autor y el libro). Las importaciones bloqueadas después de la descarga siguen en su propia línea de **Pendiente** (**Abrir la cola**).

Un torrent y el elemento de la cola que lo sigue (misma descarga) aparecen como una sola línea. Los fallos de Usenet los gestionan los propios Radarr, Sonarr, Lidarr y Chaptarr (gestión de descargas fallidas).

Una descarga pasa a estar **bloqueada** tras **30 minutos** sin progreso (ajustable). La primera vez que Hubarr la vio se guarda en la base de datos: el retraso sobrevive a un reinicio. Una línea desaparece sola en cuanto la descarga vuelve a moverse. Mientras un cliente o una instancia no responde, sus líneas se conservan tal como estaban.

## En Pendiente

Cada línea muestra la descarga, su progreso, el cliente o la instancia, hace cuánto tiempo se bloqueó y, cuando lo hay, el aviso de Radarr, Sonarr, Lidarr o Chaptarr. Su menú ofrece, según tus derechos:

| Acción                                              | Efecto                                                                                                                                                                                                                   | Derecho necesario                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| **Reintentar**                                      | Pide al cliente que vuelva a contactar con los trackers (reannounce). El retraso vuelve a empezar.                                                                                                                       | Escritura en el cliente torrent                                |
| **Eliminar, añadir a la lista de bloqueo y buscar** | Para una descarga seguida por Radarr, Sonarr, Lidarr o Chaptarr: la quita del cliente, añade la release a la lista de bloqueo y lanza una nueva búsqueda. Antes se pide una confirmación (el foco está en **Cancelar**). | Escritura en la instancia de Radarr, Sonarr o Lidarr, Chaptarr |
| **Ignorar**                                         | Oculta la línea hasta que la descarga deja de estar bloqueada.                                                                                                                                                           | Uno de los dos derechos anteriores                             |

Una cuenta solo ve las líneas de los clientes o instancias que puede leer.

## Ajustes

**Ajustes → Automatización → Descargas bloqueadas** (administradores):

| Ajuste                        | Por defecto | Uso                                                                                                                                                                                                           |
| ----------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bloqueada tras**            | 30 min      | Tiempo sin progreso antes de que se notifique la descarga (de 1 a 1.440 minutos).                                                                                                                             |
| **Sustituir automáticamente** | desactivado | Para una descarga seguida por Radarr, Sonarr, Lidarr o Chaptarr: quitar, añadir a la lista de bloqueo y volver a buscar por su cuenta, tras el retraso adicional. Cada sustitución se registra y se notifica. |
| **Plazo adicional**           | 60 min      | Tiempo que se deja tras el aviso antes de la sustitución automática (de 15 a 1.440 minutos).                                                                                                                  |

**Comprobar ahora** ejecuta una comprobación al instante.

## Notificaciones

Con las [notificaciones](./notificaciones.md) configuradas, una descarga se notifica una vez cuando pasa a estar bloqueada (**Descarga bloqueada**), y cada sustitución automática se envía como una **Acción automática**.
