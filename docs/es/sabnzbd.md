# Conectar SABnzbd

Hubarr controla [SABnzbd](https://sabnzbd.org): cola de descargas en directo, acciones, límite de velocidad, añadido de NZB e historial. Estas pantallas están reservadas a los administradores.

## Configurar el servicio

1. En SABnzbd, copia la **clave de API** (_Config → General → Security_).
2. En Hubarr, abre **Ajustes → Servicios → SABnzbd**, introduce la **URL** (por ejemplo `http://sabnzbd:8080`) y la clave de API.
3. **Probar** comprueba la conexión; guarda.

## La página

- **Cabecera**: **Añadir NZB**, y después **Pausar todo** y **Reanudar todo** como botones redondos; una insignia **En pausa** bajo el título mientras la cola está en pausa.
- **Tarjeta de estadísticas**: velocidad de descarga en tamaño grande, descargas activas y en cola, tiempo restante, espacio libre y el campo **Límite de velocidad** en MB/s (vacío = sin límite).
- **Cola**: actualizada cada 3 segundos, filtrada por estado (un panel lateral izquierdo con recuentos en pantallas de 1600 px de ancho o más, chips en caso contrario) y por nombre, ordenada; vistas de lista (una tarjeta por descarga), tabla (solo en ordenador) y compacta, en el menú **Visualización**, con la misma barra de progreso de colores que los clientes torrent. Pausa, reanuda y elimina un elemento (se borran los archivos parciales), o varios tras seleccionarlos (**Modo selección**). Un NZB que se está obteniendo muestra su tiempo de espera.
- **Detalles**: estado, categoría, tamaños, progreso, velocidad, tiempo restante, identificador y motivo del fallo.
- **Añadir NZB**: URL (una por línea) o archivos `.nzb`, categoría opcional.
- **Historial reciente**: las últimas 15 descargas, y **Ver todo** para el historial completo, 50 por página.

## Solución de problemas

- **"Host not allowed"**: añade el nombre de host de SABnzbd, tal como lo usa Hubarr, a _Config → Special → host_whitelist_.
- **Clave de API rechazada**: vuelve a copiar la clave de API (no la clave NZB).
