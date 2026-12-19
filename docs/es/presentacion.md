# Presentación funcional

Esta página describe **qué hace Hubarr**: a quién va dirigido, los conceptos que maneja, lo que ofrece cada módulo y las reglas que rigen su uso. Para la instalación, consulta [Instalación](./instalacion.md); para el funcionamiento interno, consulta [Arquitectura técnica](./arquitectura.md).

## En una frase

Hubarr es una **aplicación web autoalojada (self-hosted)** que reúne, tras una única interfaz y un único inicio de sesión, las herramientas de una stack multimedia doméstica: bibliotecas de películas y series, indexadores, subtítulos, clientes de descarga, solicitudes, estadísticas de reproducción y descubrimiento de nuevos títulos.

## El problema que resuelve

Una stack multimedia típica ejecuta una docena de servicios (Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, SABnzbd, Seerr, Tautulli…), cada uno con su propia interfaz, contraseña, puerto y navegación. Seguir una película "de la solicitud a la reproducción" obliga a saltar de uno a otro, y la mayoría de estas interfaces son incómodas en un móvil.

Hubarr no sustituye a ninguno de estos servicios: los **controla** a través de sus API. Aporta:

- **un único punto de entrada**, una sola sesión, la misma navegación en todas partes;
- **una vista transversal**: el panel, el calendario, la búsqueda global y el estado de los servicios agregan todas las fuentes;
- **una interfaz pensada primero para móvil**, instalable como aplicación (PWA);
- **una exposición más segura**: el navegador solo habla con Hubarr, nunca directamente con los servicios, cuyas direcciones y claves se quedan en el servidor.

## Funciones de un vistazo

<!-- Même liste que la section « Features » de README.md : garder les deux à jour ensemble. -->

- **Bibliotecas**: varias instancias de Radarr y Sonarr, cuadrícula, lista o tabla con filtros y acciones en lote, páginas de detalle con archivos, historial y búsqueda interactiva de releases, añadido rápido desde cualquier pantalla; una página **Música** para Lidarr (artistas, álbumes, pistas, releases); una página **Libros** para Chaptarr (libros y audiolibros, autores, releases); administración completa de Radarr, Sonarr y Prowlarr, subtítulos de Bazarr. → [Administración de Radarr/Sonarr](./administracion-arr.md), [Lidarr](./lidarr.md), [Chaptarr](./chaptarr.md)
- **Descubrir y buscar**: tendencias, colecciones y personas de TMDB con el estado de cada título en tus bibliotecas, lista de seguimiento compartida, calendario de todas las instancias con un feed iCal, búsqueda global (`Ctrl+K`). → [Descubrir](./descubrir.md), [Calendario](./calendario.md)
- **Solicitudes**: aprueba o rechaza las solicitudes de Seerr y gestiona sus usuarios; un nivel de acceso **Solicitud** permite a una cuenta solicitar películas y series desde Descubrir. → [Seerr](./seerr.md)
- **Descargas**: una sola lista para todos los clientes torrent y Usenet, fichas de detalle, acciones en lote, límites de velocidad, estado de la VPN; detección de descargas bloqueadas e importación automática de las descargas que Radarr o Sonarr no pudieron importar. → [Descargas bloqueadas](./descargas-bloqueadas.md), [Importación automática](./importacion-automatica.md)
- **Actividad y estadísticas**: una única página Actividad que combina las reproducciones en directo y el historial de Plex, Emby, Jellyfin, Tautulli y Tracearr (una reproducción vista por varios de ellos cuenta una sola vez), filtro por servidor, resúmenes de visionado (espectadores, títulos y clientes más activos), seguir viendo y a continuación; las elecciones de audio y subtítulos siguen a cada usuario de Plex de un episodio al siguiente; alertas cuando las reproducciones transcodifican demasiado o usan demasiado ancho de banda. → [Actividad](./actividad.md), [Plex](./plex.md), [Idiomas automáticos](./idiomas-automaticos.md), [Alertas de reproducción](./alertas-de-reproduccion.md)
- **Mantenimiento de la biblioteca**: sugerencias de limpieza (títulos que nadie ve, o que todo el mundo ha visto, ordenados por el espacio que liberarían) y archivos huérfanos en disco. → [Limpieza](./limpieza.md), [Archivos huérfanos](./archivos-huerfanos.md)
- **Monitorización y notificaciones**: estado, latencia y disponibilidad de cada servicio, widgets de TrueNAS, alertas por ntfy, Discord, Pushover, un webhook firmado o notificaciones push del navegador. → [Monitorización](./monitorizacion.md), [Notificaciones](./notificaciones.md)
- **Página de inicio**: cada cuenta organiza sus propios widgets (estrenos, colas, solicitudes, actividad, caudal, accesos directos…) en una cuadrícula, bajo una lista **Pendiente** de lo que requiere atención. → [Panel](./panel.md)
- **Usuarios y acceso**: administradores y usuarios, acceso de lectura, solicitud o escritura por servicio y por instancia, inicio de sesión con Plex e importación de usuarios de Plex, registro de actividad. → [Usuarios y acceso](./usuarios.md)
- **Móvil y PWA**: interfaz pensada primero para móvil e instalable como aplicación, dock flotante, pulsación larga para seleccionar, deslizar para actualizar; temas oscuro y claro, inglés, francés, español, alemán, italiano y portugués europeo. → [Aplicación móvil](./aplicacion-movil.md)

## Usuarios y roles

| Rol               | Quién                                    | Qué puede hacer                                                                                                                                      |
| ----------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrador** | Creado por el asistente de configuración | Todo: configuración de los servicios, ajustes, administración de Radarr/Sonarr/Prowlarr/Bazarr/Seerr, clientes de descarga, añadidos y eliminaciones |
| **Usuario**       | Creado por un administrador              | Los servicios que el administrador le abre, en solo lectura, solicitud (Seerr) o lectura y escritura, por servicio y por instancia de Radarr/Sonarr  |

Las cuentas y sus accesos se gestionan en **Ajustes → Usuarios** ([Usuarios y acceso](./usuarios.md)). Cada cuenta gestiona su **perfil** (nombre visible, correo electrónico, contraseña, avatar) y sus **preferencias de visualización**: la vista con la que se abren las bibliotecas de Radarr y Sonarr y las páginas de libros (Chaptarr, BookOrbit, Audiobookshelf, Audible), la vista y el filtro de la lista de torrents, el orden de la página Descargas, la **frecuencia de actualización** y las entradas del **dock** móvil. Estas preferencias siguen a la cuenta en todos los dispositivos.

La **frecuencia de actualización** define cada cuánto se vuelven a leer los datos en directo de cada página:

| Frecuencia | Velocidades y colas | Sistema (TrueNAS) | En reproducción | Monitorización y estado |
| ---------- | ------------------- | ----------------- | --------------- | ----------------------- |
| **Eco**    | cada 9 s            | cada 30 s         | cada 30 s       | cada 90 s               |
| **Normal** | cada 3 s            | cada 10 s         | cada 10 s       | cada 30 s               |
| **Rápida** | cada segundo        | cada 2 s          | cada 5 s        | cada 15 s               |

Estos son los valores de las páginas principales (la lista de torrents, la página TrueNAS, la página Actividad, la página Monitorización): cada actualización de una familia sigue la misma regla (Eco: tres veces menos a menudo; Rápida: hasta el mínimo de la familia). Varias pestañas o cuentas en **Rápida** nunca hacen que Hubarr llame a un servicio más de una vez por segundo para los mismos datos. Una pestaña oculta durante más de 15 segundos deja de leer nada hasta que vuelve a mostrarse.

## Conceptos clave

| Concepto                 | Definición                                                                                                                                                                                                                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Servicio**             | Una aplicación de terceros controlada por Hubarr (17 en total, ver más abajo). Un servicio está _configurado_ (URL y credenciales guardadas), _activado_ o no, y _visible en el menú_ o no.                                                                          |
| **Instancia**            | Una instalación de un servicio. Radarr, Sonarr y Lidarr admiten **varias instancias** (por ejemplo "Películas" y "Películas 4K"); una de ellas es la instancia _por defecto_. Cada instancia tiene un **slug** usado en las direcciones (`/medias/movies-4k/films`). |
| **Biblioteca**           | Todas las películas (Radarr) o series (Sonarr) de una instancia, con su estado: monitorizada, descargada, faltante, por debajo del límite de calidad.                                                                                                                |
| **Cola**                 | Las descargas en curso tal como las ven Radarr o Sonarr, con sus problemas (importación bloqueada, fallo).                                                                                                                                                           |
| **Release**              | Una versión descargable de una película o de un episodio, encontrada por los indexadores, que puede capturarse manualmente.                                                                                                                                          |
| **Indexador**            | Una fuente de releases, gestionada por Prowlarr y sincronizada con Radarr y Sonarr.                                                                                                                                                                                  |
| **Cliente de descarga**  | qBittorrent, Transmission, Deluge (torrent) o SABnzbd, NZBGet (Usenet).                                                                                                                                                                                              |
| **Solicitud**            | Una solicitud de película o serie hecha en Seerr por un usuario del servidor multimedia, para aprobar o rechazar.                                                                                                                                                    |
| **Lista de seguimiento** | Una lista de títulos de TMDB que tener en cuenta, compartida por toda la instalación, con notas.                                                                                                                                                                     |
| **Estado**               | Si cada servicio e instancia es accesible, comprobado de forma continua.                                                                                                                                                                                             |

## Servicios compatibles

| Familia           | Servicios                                                            | Papel en Hubarr                                                                            |
| ----------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Bibliotecas       | **Radarr**, **Sonarr** (multiinstancia)                              | Películas y series: explorar, añadir, monitorizar, buscar, gestionar archivos, administrar |
| Indexadores       | **Prowlarr**                                                         | Indexadores, búsqueda manual, aplicaciones, sistema                                        |
| Subtítulos        | **Bazarr**                                                           | Subtítulos faltantes, búsqueda manual y automática, historial                              |
| Descargas torrent | **qBittorrent**, **Transmission**, **Deluge**, más **Gluetun** (VPN) | Lista, detalles, acciones en lote, añadir, límites, estado de la VPN                       |
| Descargas Usenet  | **SABnzbd**, **NZBGet**                                              | Cola, historial, pausar y reanudar, límite de velocidad, añadir NZB                        |
| Solicitudes       | **Seerr** (Jellyseerr / Overseerr)                                   | Solicitudes, usuarios, ajustes                                                             |
| Actividad         | **Tautulli** (Plex), **Tracearr**, **Emby**, **Jellyfin**, **Plex**  | Reproducciones activas, historial, estadísticas, gráficos                                  |
| Metadatos         | **TMDB**                                                             | Descubrir, detalles, tendencias, recomendaciones, lista de seguimiento                     |
| Infraestructura   | **TrueNAS**                                                          | CPU, memoria, red y pools ZFS, monitorización                                              |

## Módulos

### Panel

Página de inicio por defecto. Un banner (saludo, un título destacado), contadores y después secciones independientes: estrenos de los próximos 7 días, colas, solicitudes pendientes, estado de los servicios, actividad de reproducción, transferencias, lista de seguimiento, tendencias, añadidos recientemente. Cada sección se carga por su cuenta: un servicio que falla no impide que se muestren los demás. Cada cuenta organiza su propia página de inicio en widgets (posición, tamaño, visibilidad). Detalles: [Panel](./panel.md).

### Películas y series

Para cada instancia de Radarr o Sonarr: biblioteca filtrable y ordenable (cuadrícula, lista, tabla), página de detalle (archivos, historial, reparto, episodios por temporada para las series), búsqueda interactiva de releases, acciones en lote (monitorización, perfil de calidad, etiquetas, eliminación), páginas adicionales (cola, historial, faltantes, límite no alcanzado, lista de bloqueo, colecciones, calendario). Un administrador puede añadir un título desde cualquier pantalla (añadido rápido). La administración completa de Radarr y Sonarr (perfiles, formatos personalizados, indexadores, clientes, listas, notificaciones, nomenclatura, tareas, registros, copias de seguridad…) está integrada: consulta [Administración de Radarr/Sonarr](./administracion-arr.md). Para los administradores, la página **Limpieza** sugiere títulos que eliminar: no vistos desde hace meses, o vistos por todas las cuentas elegidas, según Plex y Tracearr, ordenados por el espacio que liberarían (consulta [Sugerencias de limpieza](./limpieza.md)). La página **Archivos huérfanos** lista los archivos de las carpetas raíz que ninguna aplicación usa (vídeos no seguidos, vídeos ausentes de Plex o Emby, extras sueltos, carpetas vacías), con importación y actualización del servidor multimedia (consulta [Archivos huérfanos](./archivos-huerfanos.md)).

### Descargas

La página **Descargas** (`/telechargements`) reúne todos los clientes en una sola lista, organizada como la página de un cliente: una tarjeta de estadísticas arriba con la velocidad de descarga y de subida, el espacio libre (con un indicador de la capacidad del disco cuando Radarr o Sonarr ven el disco de la carpeta de descargas), el ratio, la VPN y **Límite de velocidad**; después filtros por cliente (con recuentos; ocultos cuando solo hay un cliente configurado), estado (incluido **Activo**: algo se está enviando o recibiendo) y categoría, todos con recuentos, en un panel lateral izquierdo en pantallas de 1600 px de ancho o más, o como chips en caso contrario, y un orden (activos primero, añadidos recientemente, nombre, progreso, tamaño, velocidades, los que terminan antes); y luego una tabla (una tarjeta por elemento en móvil) con el nombre de la release, estado, cliente, progreso, tamaño, velocidades, tiempo restante y fecha de añadido (torrents y SABnzbd; NZBGet no la proporciona), un botón de pausa o reanudación por línea y, para una descarga capturada por Radarr o Sonarr (torrent, o elemento de SABnzbd), un botón que abre la página de la release en su indexador en una pestaña nueva (la _Info URL_ de Radarr y Sonarr, también con acceso de **Lectura**). El filtro de estado y el orden parten de las elecciones de tu **perfil** (filtro de estado de torrents, orden de descargas). Al hacer clic en un torrent se abre su ficha (archivos, trackers, pares, acciones, eliminación); en móvil, primero se abre un detalle a pantalla completa: nombre, progreso en tamaño grande con el estado, velocidades y tiempo restante, la película o serie vinculada (categoría de Radarr o Sonarr), tamaño, seeds y pares, ratio, categoría, fecha de añadido y carpeta, con una barra abajo para pausar o reanudar, forzar el inicio (qBittorrent), abrir la ficha completa y eliminar; **Añadir** (un botón flotante encima del dock en móvil, con elección de cliente cuando hay varios) y **Límite de velocidad** abren las mismas ventanas que en la página del cliente, para el cliente filtrado o uno elegido en un menú (**Añadir** también cubre SABnzbd y NZBGet: enlaces NZB y archivos `.nzb`, con una categoría); un elemento Usenet abre su ficha (estado, tamaños, progreso, velocidad, tiempo restante, motivo del fallo) con **Eliminar**; al añadir, la carpeta de destino se propone como en la interfaz web del cliente (su carpeta por defecto, o la carpeta de la categoría elegida). **Pausar todo** y **Reanudar todo** actúan sobre el cliente filtrado, o sobre todos los clientes. Cada cliente conserva su página, con una vista para los tres clientes torrent y otra para los dos clientes Usenet: contadores por estado, velocidades, lista paginada y filtrada en el servidor, selección múltiple, acciones en lote, ficha de detalle (archivos, trackers, pares), añadir por enlace o archivo, límites de velocidad. Un torrent vinculado a una película o serie enlaza con su página. La tarjeta VPN (Gluetun) muestra la IP pública y el puerto reenviado. En todas las páginas, la entrada **Descargas** del menú lateral muestra en verde la velocidad de descarga total de todos los clientes mientras algo se está descargando, enviada por el flujo en directo (sin peticiones adicionales).

### Indexadores y subtítulos

Prowlarr: lista de indexadores con estadísticas, pruebas, acciones en lote, búsqueda manual y captura, aplicaciones y ajustes. Bazarr: subtítulos faltantes, búsqueda por proveedor, descarga, historial.

### Solicitudes

Seerr: lista de solicitudes con aprobar, rechazar, reintentar y eliminar; gestión de usuarios (permisos, cuotas, importación); ajustes del servicio.

### Actividad

Una sola página para Tautulli, Tracearr, Emby, Jellyfin y Plex: reproducciones activas (calidad, transcodificación, ancho de banda), historial y estadísticas recalculados a partir de todas las fuentes, una reproducción vista por varias fuentes contada una sola vez, filtro por servidor; y después las pestañas propias de cada aplicación (tu progreso de visionado, usuarios, comparación, estadísticas detalladas de Tautulli). Consulta [Actividad](./actividad.md).

### Descubrir, calendario y búsqueda

- **Descubrir** (TMDB): secciones temáticas, filtros, detalles, colecciones, personas y, para cada título, su estado en tus bibliotecas. **Lista de seguimiento** compartida con notas.
- **Calendario**: estrenos de películas y fechas de emisión de episodios de todas las instancias, vistas de mes, semana y lista, y un feed iCal para importar en un calendario.
- **Búsqueda global** (`Ctrl+K`): primero tus bibliotecas de películas, series, música y libros, tolerante a erratas, con filtros de tipo, estado y año, y después TMDB, con historial de búsqueda.

### Ajustes

Solo para administradores: conexión y prueba de los servicios, instancias de Radarr/Sonarr, preferencias de visualización (página de inicio, formatos, zona horaria), disposición del panel, idiomas de los servicios, exportación e importación de la configuración. Detalles: [Ajustes](./ajustes.md).

## Recorridos típicos

**Añadir una película solicitada.** Llega una solicitud a Seerr → aparece en _Solicitudes pendientes_ del panel → el administrador la aprueba → Seerr se la pasa a Radarr → la descarga aparece en la _cola_ y en la vista del cliente → una vez importada, la película se une a _Añadidos recientemente_ y a la biblioteca.

**Sustituir una release defectuosa.** Página de la película → _Búsqueda interactiva_ → elige una release (calidad, tamaño, indexador, puntuación) → _Capturar_ → síguela en la cola; la release antigua puede añadirse a la lista de bloqueo.

**Diagnosticar una caída.** El icono de estado se vuelve naranja → el menú indica el servicio inaccesible → su página muestra un banner con la causa (tiempo de espera agotado, credenciales rechazadas…) y un botón _Reintentar_; la prueba de conexión en los ajustes da el diagnóstico completo.

## Reglas de funcionamiento

- **Configuración inicial**: mientras no exista el primer administrador, todas las páginas llevan al asistente. Una vez creada la cuenta, guía al administrador en la conexión de los servicios y las primeras preferencias, y después sus primeros pasos se cierran definitivamente.
- **Inicio de sesión**: 5 fallos en 15 minutos bloquean el inicio de sesión para esa cuenta y esa dirección IP hasta que termina la ventana; tras 10 intentos sobre una cuenta desde cualquier lugar, cada intento espera un retraso que se duplica, salvo desde las direcciones desde las que inició sesión recientemente. Una sesión dura 7 días después de la última visita.
- **Contraseña**: al menos 8 caracteres. Sin restablecimiento por correo electrónico: una herramienta de línea de comandos se encarga y cierra todas las sesiones de la cuenta.
- **Secretos**: una clave de API o una contraseña guardada nunca se devuelve al navegador; un campo que se deja vacío conserva el valor existente.
- **Direcciones de los servicios**: se rechazan los esquemas distintos de `http`/`https` y las direcciones link-local (metadatos de la nube); se aceptan las direcciones de la red local.
- **Servicios no disponibles**: un servicio no configurado o desactivado desaparece del menú y su página remite a los ajustes; un servicio inaccesible muestra un banner sin bloquear el resto de la aplicación.
- **Mutaciones**: cualquier acción que cambia el estado (añadir, eliminar, aprobar…) requiere una sesión válida y un token anti-CSRF.
- **Datos**: Hubarr solo almacena su propia configuración, las cuentas y la lista de seguimiento, además de una copia de los historiales de reproducción de Plex, Tautulli y Tracearr (365 días) para que solo se vuelvan a pedir las reproducciones recientes. Las bibliotecas, las colas y los demás historiales se quedan en los servicios y se leen (con una caché corta) en cada visita.

## Idiomas, tema y accesibilidad

La interfaz está disponible en **inglés**, **francés**, **español**, **alemán**, **italiano** y **portugués europeo**. Hubarr tiene un único tema, oscuro por defecto, con una variante clara: **Ajustes → Visualización** (administradores) ofrece **Claro**, **Oscuro** o **Automático** (sigue al sistema), el botón claro/oscuro de la parte inferior del menú lateral (la página **Más** en móvil) alterna entre ellos, y cada navegador recuerda la elección. Cada servicio se identifica con un pequeño cuadrado de color junto a su nombre. La interfaz usa Sora para los títulos y DM Sans para el texto y las cifras, con JetBrains Mono solo para el código (registros, rutas), todas servidas por el propio Hubarr. La interfaz puede usarse con el teclado y respeta las relaciones de contraste recomendadas.

## Origen

Hubarr se inspira en [Prismarr](https://github.com/Shoshuo/Prismarr), del que reutiliza y adapta algunos elementos. Se publica bajo la licencia AGPL-3.0-or-later; consulta el `NOTICE.md` del repositorio.

En qué se diferencia Hubarr de Prismarr y de StreamForge, otro proyecto del mismo tipo: consulta la [comparativa](./comparativa.md).
