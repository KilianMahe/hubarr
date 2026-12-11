# Conectar qBittorrent

Hubarr controla [qBittorrent](https://www.qbittorrent.org) (4.x y 5.x): lista de torrents en directo, acciones individuales y en bloque, adición de enlaces y archivos `.torrent`, límites de velocidad y una tarjeta VPN con [Gluetun](./gluetun). Estas pantallas están reservadas a los administradores.

## Configurar el servicio

1. En qBittorrent, activa la **Web UI** (_Tools → Options → Web UI_) y anota el usuario y la contraseña.
2. En Hubarr, abre **Ajustes → Servicios → qBittorrent**, introduce la **URL** (por ejemplo `http://qbittorrent:8080`), el usuario y la contraseña.
3. **Probar** comprueba la conexión; guarda.

Detrás de un proxy que autentica en lugar de qBittorrent (o con «Bypass authentication for clients on localhost/whitelisted subnets»), deja vacío el usuario **o** la contraseña: Hubarr no abre entonces ninguna sesión.

## La página

- **Cabecera**: **Añadir**, y después **Pausar todo** y **Reanudar todo** como botones redondos.
- **Tarjeta de estadísticas**: velocidades de descarga y subida en grande con el punto de conexión, un botón **Límite de velocidad** (límites de velocidad alternativos; un botón redondo en el móvil), y después el espacio libre, el ratio, la sesión actual (volúmenes, duración) y, en pantallas grandes, los totales históricos y los picos de la sesión; la línea VPN va al final.
- **Filtros**: los estados con su número de torrents, en un panel izquierdo con las categorías y las etiquetas en pantallas de 1600 px de ancho o más, como chips encima de la lista (con campos de categoría y etiqueta) en las más pequeñas.
- **Lista**: actualizada cada 3 segundos, ordenada, filtrada (estado, categoría, etiqueta, búsqueda) y paginada. Cada torrent tiene una barra de progreso: azul mientras se descarga, verde cuando está completo o compartiendo, naranja en pausa, rojo en error. Tres vistas, en el menú **Visualización** como en Radarr y Sonarr: lista (una tarjeta por torrent), tabla (por defecto en un ordenador) y compacta; en el móvil, donde la búsqueda se abre desde un botón redondo junto al título, la vista de tabla muestra las tarjetas. La página se abre en la vista y el filtro de estado elegidos en tu **perfil** (por defecto, tabla y todos los torrents), igual para qBittorrent, Transmission y Deluge; una vista o un filtro elegido en la página solo dura la visita actual. El orden y el tamaño de página se recuerdan en el dispositivo.
- **Insignia de categoría**: una categoría de Radarr (`movies`, `films`, `radarr`) o de Sonarr (`tv`, `series`, `sonarr`…) es clicable y abre la película o la serie correspondiente en Hubarr, en todas las instancias.
- **Página de la release** (icono de flecha, también con acceso de **Lectura**): en un torrent de una categoría de Radarr o Sonarr, abre la página de la release en su indexador en una pestaña nueva (la _Info URL_ de Radarr y Sonarr), encontrada por el hash del torrent en las instancias que puedes leer. Ausente cuando Radarr o Sonarr no la conocen (torrent añadido a mano, historial borrado, torrent terminado capturado hace mucho).
- **Selección**: casillas (Mayús+clic para un rango), o **Modo selección** (con **Seleccionar todo**; en el móvil, un botón redondo o una pulsación larga, que muestra las casillas), y después reanudar, pausar, volver a comprobar, cambiar la categoría o eliminar (con o sin archivos).
- **Detalles del torrent**: propiedades, archivos (prioridad editable), trackers y pares; pausar o reanudar, volver a comprobar, volver a anunciar, eliminar. El panel **Más acciones** ofrece el inicio forzado, la descarga secuencial, las primeras y últimas piezas primero, renombrar, la categoría y los límites de velocidad por torrent.
- Con acceso de **Lectura** al cliente, los detalles solo muestran las pestañas **General** y **Archivos**, sin acciones; la prioridad de los archivos se muestra pero no se puede cambiar. Los trackers (sus direcciones llevan tu passkey) y los pares quedan ocultos.
- **Añadir**: enlaces magnet o URL de `.torrent` (uno por línea), archivos `.torrent` arrastrándolos y soltándolos, categoría, ruta de guardado (propuesta como en qBittorrent: su carpeta predeterminada, o la carpeta de la categoría elegida), iniciar ahora o en pausa. Las direcciones de metadatos de la nube se rechazan.
- **Límites de velocidad**: límites globales en MB/s (vacío = ilimitado) y el interruptor de los límites de velocidad alternativos.

## Solución de problemas

- **«No se puede contactar con qBittorrent»**: la URL no es accesible desde el contenedor de Hubarr, o la Web UI está desactivada.
- **Credenciales rechazadas**: qBittorrent bloquea una dirección tras varios fallos; comprueba las credenciales y espera a que expire el bloqueo.
- **Acción rechazada**: el mensaje de qBittorrent se muestra tal cual.
