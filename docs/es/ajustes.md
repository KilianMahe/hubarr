# Ajustes

La página **Ajustes** (`/admin/settings`, desde el menú de la cuenta o la parte inferior del menú lateral) está reservada a los administradores. Sus secciones se reparten en seis grupos, y cada sección tiene su propia dirección, práctica como marcador:

| Grupo              | Secciones                                                                                                                                                                                                                                                                           | Dirección                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Servicios**      | [Servicios externos](#servicios-externos)                                                                                                                                                                                                                                           | `/admin/settings/services`                                                                                                         |
| **Usuarios**       | [Usuarios](#usuarios)                                                                                                                                                                                                                                                               | `/admin/settings/users`                                                                                                            |
| **Interfaz**       | [Visualización](#visualizacion), [Idiomas](#idiomas)                                                                                                                                                                                                                                | `/admin/settings/interface/display`, `…/interface/languages`                                                                       |
| **Automatización** | [Tareas](#tareas-programadas), [Descargas bloqueadas](#descargas-bloqueadas), [Alertas de reproducción](#alertas-de-reproduccion), [Limpieza](#limpieza), [Archivos huérfanos](#archivos-huerfanos), [Idiomas automáticos](#idiomas-automaticos), [Monitorización](#monitorizacion) | `/admin/settings/automation/tasks`, `…/stalled`, `…/playback-alerts`, `…/cleanup`, `…/orphans`, `…/plex-languages`, `…/monitoring` |
| **Notificaciones** | [Notificaciones](#notificaciones)                                                                                                                                                                                                                                                   | `/admin/settings/notifications`                                                                                                    |
| **Sistema**        | [Copia de seguridad](#copia-de-seguridad), [Registro de actividad](#registro-de-actividad), [Registros](#registros)                                                                                                                                                                 | `/admin/settings/system/backup`, `…/audit`, `…/logs`                                                                               |

En un ordenador, los seis grupos son pestañas bajo el título de la página, y un grupo con varias secciones las muestra como chips bajo las pestañas; `/admin/settings` abre **Servicios externos**. El contenido mide como máximo 1000 px de ancho y los ajustes se muestran en filas (título y ayuda a la izquierda, control a la derecha). En el móvil, `/admin/settings` lista las secciones en tarjetas agrupadas por familia; cada una se abre como una página cuyo título la nombra y cuyo subtítulo nombra su grupo, con un botón para volver a la lista. Las direcciones antiguas (`/admin/settings#section-users`…) siguen llevando a su sección.

**Buscar en los ajustes** encuentra un ajuste por su nombre o su texto de ayuda, en el idioma de la interfaz, sin distinguir mayúsculas ni acentos: el campo está a la derecha del título en un ordenador, y encima de la lista de secciones en el móvil. Los resultados se agrupan por sección, las mejores coincidencias primero, e incluyen secciones y servicios por su nombre; los ajustes de un servicio no configurado quedan fuera. Usa las flechas y **Intro**, o haz clic en un resultado: se abre su sección, la página se desplaza hasta el ajuste, lo resalta un momento y le da el foco. **Escape** cierra la lista y después vacía el campo.

## Servicios externos

Los servicios se agrupan por categoría: multimedia (TMDb, Radarr, Sonarr, Lidarr, Chaptarr, Audible, BookOrbit, Audiobookshelf), indexadores y solicitudes (Prowlarr, Seerr), descargas (qBittorrent, Deluge, Transmission, SABnzbd, NZBGet, Gluetun), monitorización (Tautulli, Tracearr, Emby, Jellyfin, Plex, Bazarr) e infraestructura (TrueNAS, Glances, gpu-dashboard). Los servicios conectados aparecen primero, desplegados.

La sección **Servicios externos** muestra cuántos servicios están conectados junto a su título, con un campo de búsqueda a la derecha. Los servicios se agrupan por familia, una tarjeta por familia, y cada servicio es una línea que puedes desplegar (chevron); cada uno muestra su estado con un punto (**En línea**, **Inaccesible**, **No configurado**…). Para Radarr y Sonarr, cada instancia es una línea: su marca de color, su nombre y la insignia **Predeterminada**, la URL, el estado (o el resultado de la última prueba), **En el menú**, el interruptor de activación, **Probar**, **Editar** y un menú (definir como predeterminada, eliminar); en el móvil, **En el menú** es un interruptor junto a **Editar**, y la activación de la instancia pasa a su menú. **+ Añadir una instancia de Radarr** está debajo.

Para cada servicio:

- **URL** y **credenciales** (clave de API, o usuario y contraseña). Una clave o contraseña guardada nunca vuelve a mostrarse: deja el campo vacío para conservarla, escribe un valor nuevo para sustituirla.
- **Probar** comprueba la conexión con los valores escritos, incluso antes de guardar. Un fallo indica el motivo: servicio inaccesible, credenciales rechazadas, acceso denegado (403), URL incorrecta (404), error del servicio, o host rechazado por SABnzbd (`host_whitelist`).
- **Borrar** (usuario y contraseña de qBittorrent, Deluge, Transmission, NZBGet) vacía explícitamente la credencial, útil cuando un proxy se autentica en nombre del servicio.
- **Activado** desactiva un servicio sin perder su configuración: Hubarr deja de consultarlo y lo trata como no configurado.
- **Menú** lo muestra u oculta en el menú lateral (para Radarr y Sonarr se define por instancia: ver más abajo).
- **Quitar** borra toda su configuración, secretos incluidos.

Las URL `file://`, `gopher://`… y las direcciones de enlace local (`169.254.x.x`, metadatos de la nube) se rechazan. Las direcciones de tu red local (`192.168.x.x`, `10.x.x.x`) se aceptan.

### Administración de los servicios

Las tarjetas de Prowlarr y Seerr tienen un botón **Ajustes** junto a **Guardar**; para Radarr y Sonarr, es el icono del engranaje junto al botón de prueba de cada instancia activada. Abre una página dedicada a los ajustes del servicio en Hubarr, con dos filas de pestañas: los **grupos** (configuración, sistema…) y después las **páginas** del grupo (perfiles, indexadores, clientes, notificaciones, general, estado, tareas, registros, copias de seguridad, actualizaciones…). Cada página conserva su dirección y ofrece un botón **Volver a los ajustes**. En el móvil, los grupos son las pestañas bajo el título (un toque en un grupo lista sus páginas) y el título nombra el servicio y la página («Sonarr · Tareas»).

### Varias instancias de Radarr o Sonarr

Radarr y Sonarr admiten varias instancias (por ejemplo «Radarr» y «Radarr 4K»):

- la primera instancia pasa a ser la **instancia predeterminada**; puedes elegir otra;
- el **identificador de URL** (slug), derivado del nombre, aparece en las direcciones (`/medias/radarr-4k/films`): cambiarlo rompe los marcadores;
- una instancia **desactivada** sale del menú; desactivar o eliminar la última instancia activada oculta el servicio;
- **En el menú** muestra u oculta una instancia en el menú lateral (sustituye al interruptor **Menú** del servicio); el servicio sale del menú cuando ninguna de sus instancias está en él;
- cada línea muestra el estado de la instancia con su tiempo de respuesta (**En línea · 38 ms**), como los demás servicios;
- el **perfil de calidad predeterminado** se preselecciona en las adiciones rápidas.
- la **marca de color** se elige en una paleta de diez tonos legibles en ambos temas (o **Predeterminado**: el color del servicio para la primera instancia, después un tono rotativo); identifica la instancia en el menú lateral, los selectores de instancia, el calendario y los botones de añadir, y se conserva en las copias de seguridad.

## Estado de los servicios

Para los administradores, la entrada **Servicios** del menú lateral (la página **Más** en el móvil) cuenta los servicios configurados que responden y abre la página [**Monitorización**](./monitorizacion.md). Un servicio o una instancia inaccesible también recibe un punto rojo en el menú lateral. El estado se comprueba cada minuto; un servicio visto inaccesible no se vuelve a consultar durante 10 segundos. El detalle de las llamadas fallidas (estado, código de error de red, duración) está en la página [**Registros**](./solucion-de-problemas.md#pagina-registros).

Cuando un servicio no responde, su página muestra un aviso con el motivo; **Reintentar** vuelve a comprobarlo enseguida. La página de un servicio no configurado lleva a estos ajustes, la de un servicio desactivado a la página de inicio.

## Usuarios

Las cuentas que pueden iniciar sesión en Hubarr, su rol y su acceso a cada servicio: ver [Usuarios y acceso](./usuarios.md).

## Visualización

En un ordenador, las preferencias se agrupan en tarjetas (**General**, **Fecha y hora**, **Datos en directo**), con las opciones cortas como controles segmentados, las listas largas como desplegables y los ajustes de activar/desactivar como interruptores; los formatos de fecha y hora muestran una vista previa (**Vista previa: 21/04/2026**). En el móvil, son campos de una tarjeta **Preferencias**. Cada cambio en esta página se guarda y aplica al instante, sin botón de guardar (**Guardado** aparece junto al título); si el guardado falla, vuelve el valor anterior.

- **Tema**: **Claro**, **Oscuro** o **Automático**, propio de este navegador. **Automático** sigue el ajuste claro u oscuro de tu sistema y cambia cuando este cambia. El botón claro/oscuro del menú lateral fuerza el contrario del tema mostrado.
- **Página de inicio**: panel, búsqueda (TMDb), películas, series, qBittorrent o última página visitada. Si la página elegida no está disponible, Hubarr abre el primer servicio configurado.
- **Avisos emergentes**: desactivados, solo los errores siguen mostrando un aviso; las confirmaciones de tus acciones van entonces al [centro de notificaciones](./panel.md#centro-de-notificaciones).
- **Zona horaria**, **formatos de fecha y hora**; por defecto, la zona horaria del sistema (`TZ`).
- **Frecuencia de actualización** de qBittorrent, Transmission y Deluge (solo se muestra para los clientes configurados), **fuente de la actividad en directo** y **elementos por página**.
- **Insignias de subtítulos en las bibliotecas**: la insignia de Bazarr («Faltan n», «Subtítulos») en los pósteres de Radarr y Sonarr; las páginas de detalle siempre muestran los idiomas ([Bazarr](./bazarr.md#subtitulos-en-las-paginas-de-detalle)).
- **Menú lateral**: en un ordenador, un chip marcado por servicio y para el calendario, agrupados por familia, con el número de entradas visibles, **Ocultar todo** y **Mostrar todo**, y una **Vista previa del menú** que tacha las entradas que desmarcas; en el móvil, una línea por servicio con el nombre de su entrada de menú (**Películas** · Radarr), y un servicio no activado aparece en gris; Descubrir (con Explorador y Lista de seguimiento) y el calendario son pestañas de **Inicio**, ocultas junto con su entrada. Debajo, **En el dock** define las entradas de tu propio dock móvil (una preferencia de tu cuenta, también en tu perfil: ver [Primer inicio](./primer-inicio.md#en-movil)).
- **Disposición predeterminada del inicio**: orden (arrastra una sección por su asa, o usa los botones Subir/Bajar) y secciones visibles, para las cuentas que no han organizado su propia página de inicio ([disposición](./panel.md#diseno-widgets)).

::: tip Frecuencia de actualización y tiempo real
La frecuencia de actualización de un cliente torrent controla la vigilancia global en las páginas multimedia: número de descargas activas en el menú lateral y una notificación en el [centro de notificaciones](./panel.md#centro-de-notificaciones) cuando una descarga termina (o falla), una sola vez para todas las pestañas. `0` la desactiva. Las pantallas se actualizan mediante un flujo en tiempo real: Hubarr consulta cada servicio una vez por intervalo sea cual sea el número de pestañas abiertas, y pasa por sí solo a una consulta periódica cuando el flujo se corta (proxy, red).
:::

**Restablecer** devuelve todas las preferencias y la disposición del panel a sus valores predeterminados.

## Idiomas

El idioma de la interfaz de Hubarr y el idioma de los metadatos de TMDb, y después el idioma de la interfaz de cada servicio conectado: Radarr (interfaz e información de las películas, por instancia), Sonarr (interfaz, por instancia), Prowlarr y Seerr. Los idiomas propios de Hubarr se listan por su nombre nativo; los idiomas de los servicios se nombran en el idioma de la interfaz, sea cual sea el servicio. Un servicio inaccesible se señala; los demás se guardan igualmente.

## Tareas programadas

Tareas que Hubarr ejecuta por sí solo en el servidor, aunque nadie tenga la aplicación abierta. Están **desactivadas por defecto**. Para cada tarea, un administrador la activa o desactiva y elige su **programación**: **A intervalos regulares** (cada 15 o 30 minutos, cada hora, o cada 2, 3, 6, 12 o 24 horas), **Cada día a una hora fija** (hora y minuto) o **Cada semana** (día de la semana, hora y minuto); los cambios se guardan al instante. La tarjeta muestra la última ejecución y su resultado (con cualquier instancia inaccesible), y la próxima ejecución prevista. **Ejecutar ahora** lanza una ejecución de inmediato, incluso con la tarea desactivada.

Una tarea a intervalos regulares vuelve a ejecutarse un intervalo después de su ejecución anterior, o después de guardar sus ajustes; cuando Hubarr se reinicia, su primera ejecución llega un intervalo completo después del arranque. Una tarea diaria se ejecuta cada día a la hora elegida, en la hora local del servidor (la `TZ` del contenedor), cambios de horario incluidos (una hora que se salta al adelantar los relojes se ejecuta una hora más tarde); cuando Hubarr se reinicia, espera a la siguiente aparición de esa hora, sin recuperar una ejecución perdida. Una tarea semanal sigue las mismas reglas, una vez por semana el día elegido. Todas las tareas se ejecutan a intervalos regulares por defecto, salvo **Metadatos de los añadidos recientes de Plex**, cada día a medianoche, y **Episodios de Plex aún en TBA**, cada lunes a las 03:00.

| Tarea                                                | Qué hace                                                                                                                                                                                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Importaciones de Sonarr bloqueadas por un título TBA | Lanza **Refresh & Scan** en la serie de cada descarga que Sonarr se niega a importar porque el título del episodio sigue siendo «TBA» (ver [Sonarr](./sonarr.md#importaciones-bloqueadas-por-un-titulo-tba))                               |
| Importación automática de Radarr y Sonarr            | Importa las descargas completadas que Radarr o Sonarr no han podido importar, cuando la correspondencia es segura, en las instancias marcadas en la tarea (ver [Importación automática](./importacion-automatica.md))                      |
| Sugerencias de limpieza                              | Lista en la página Limpieza los títulos no vistos desde hace mucho tiempo, o vistos por todas las cuentas elegidas; no elimina nada (ver [Sugerencias de limpieza](./limpieza.md))                                                         |
| Archivos huérfanos                                   | Lista en la página Archivos huérfanos los archivos de las carpetas raíz de Radarr y Sonarr que ninguna aplicación usa; no elimina nada (ver [Archivos huérfanos](./archivos-huerfanos.md))                                                 |
| Metadatos de los añadidos recientes de Plex          | Actualiza los metadatos de cada película y episodio añadidos a Plex desde la última ejecución correcta, para corregir los elementos añadidos con un título «TBA» o sin resumen (ver [Plex](./plex.md#metadatos-de-los-anadidos-recientes)) |
| Episodios de Plex aún en TBA                         | Actualiza los metadatos de cada episodio de las bibliotecas de series de Plex cuyo título sigue siendo «TBA» o «TBD», sea cual sea su fecha de emisión (ver [Plex](./plex.md#episodios-aun-en-tba))                                        |

## Notificaciones

Envío de los eventos de Hubarr a canales (ntfy, Discord, Pushover, webhook firmado): cada canal con sus ajustes, los eventos y su prioridad, un mensaje de prueba por canal, la dirección pública usada en los enlaces, y el historial. Ver [Notificaciones](./notificaciones.md).

## Descargas bloqueadas

Plazo tras el cual una descarga que ya no avanza se señala en **Pendiente**, y sustitución automática opcional (eliminar, añadir a la lista de bloqueo y volver a buscar). Ver [Descargas bloqueadas](./descargas-bloqueadas.md).

## Alertas de reproducción

Reglas sobre las reproducciones en curso (demasiadas transcodificaciones simultáneas, ancho de banda total superado, archivo 4K transcodificado), sus límites y la última lectura, con **Comprobar ahora**. Ver [Alertas de reproducción](./alertas-de-reproduccion.md).

## Limpieza

Reglas de las sugerencias de limpieza (no visto desde hace N meses, visto por todas las cuentas elegidas), etiquetas protegidas, solicitudes de Seerr respetadas y títulos excluidos, usadas por la página Limpieza. Ver [Sugerencias de limpieza](./limpieza.md).

## Archivos huérfanos

Correspondencias de rutas entre los servidores multimedia (Plex, Emby, Jellyfin) y Radarr/Sonarr, detectadas cuando no hay ninguna definida, y rutas ignoradas, usadas por la página Archivos huérfanos. Ver [Archivos huérfanos](./archivos-huerfanos.md).

## Idiomas automáticos

Traslada la pista de audio y los subtítulos que un usuario de Plex elige en un episodio a los demás episodios de la serie: alcance, subtítulos, episodios nuevos, notificación, usuarios incluidos, y los últimos cambios. Ver [Idiomas automáticos](./idiomas-automaticos.md).

## Monitorización

Intervalo de comprobación, plazo antes de la notificación **Servicio inaccesible** y comprobación de actualizaciones en GitHub, usados por la página [Monitorización](./monitorizacion.md); su botón de ajustes lleva aquí. Ver [Ajustes de la monitorización](./monitorizacion.md#ajustes).

## Copia de seguridad

- **Exportar** descarga un archivo JSON con las preferencias, la disposición, la visibilidad del menú lateral, las URL y los nombres de usuario de los servicios, y las instancias de Radarr/Sonarr. **No incluye ninguna clave de API ni ninguna contraseña**.
- **Importar** vuelve a leer un archivo así (64 KB como máximo). La importación añade o actualiza, nunca elimina; una instancia o un servicio existente conserva sus secretos, salvo si el archivo cambia su esquema, su host o su puerto: su clave de API y su contraseña se borran entonces, para que un archivo manipulado no pueda enviarlos a otro servidor. Vuelve a escribir las claves y contraseñas después.

## Registro de actividad

Quién hizo qué en Hubarr, para los administradores. Cada cambio hecho a través de Hubarr se registra una vez realizado o rechazado: inicios de sesión (incluidos los intentos fallidos, con la dirección de correo escrita), cierres de sesión, películas y series añadidas, editadas o eliminadas, archivos eliminados, búsquedas manuales, releases capturadas, importaciones manuales, eliminaciones de la cola, acciones sobre torrents y descargas Usenet, solicitudes de Seerr, aprobaciones y rechazos, acciones sobre descargas bloqueadas, y cambios en los ajustes, las instancias y las cuentas. Las acciones automáticas del propio Hubarr (una descarga bloqueada sustituida automáticamente) aparecen como **Hubarr (automático)**. Cualquier otro cambio se muestra como **Otra acción**, con la petición de la que procede. Consultar páginas, probar una conexión y organizar la página de inicio no se registran.

Cada entrada muestra la fecha, la cuenta y su rol, la acción, su objetivo (título de la película o serie, cuenta, instancia), el servicio y la instancia, el resultado (**Correcto** o **Fallido**, con el código de error), la dirección IP y algunos detalles. Solo se conservan los campos que se sabe que son inofensivos (por ejemplo, qué campos de una cuenta se cambiaron, nunca sus valores): las contraseñas, las claves de API y los cuerpos de las peticiones nunca se registran.

- **Filtros**: cuenta (o Hubarr, o intentos anónimos), acción, servicio, resultado, periodo (24 horas, 7 o 30 días) y una búsqueda en el objetivo, la cuenta, la instancia y la dirección IP. **Descargar (.csv)** exporta las entradas filtradas (hasta 50.000).
- **Conservar durante**: 7, 30, 90 (por defecto), 180 o 365 días. Las entradas más antiguas se eliminan cada día, y al instante cuando se acorta la duración.

Cada cuenta ve sus propias acciones recientes en su **perfil** (**Mis acciones recientes**).

## Registros

Las últimas entradas de registro que guarda Hubarr, para diagnosticar un servicio que no responde: ver [Página de registros](./solucion-de-problemas.md#pagina-registros). La antigua dirección `/admin/logs` lleva a esta sección.
