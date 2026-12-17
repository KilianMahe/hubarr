# Conectar Chaptarr

Hubarr controla un servidor [Chaptarr](https://github.com/Chaptarr/chaptarr) (API nativa v1) en una página **Libros**: libros y audiolibros en una sola biblioteca, páginas de autor y de libro, búsqueda y adición de libros, lanzamientos y cola de descargas.

## Añadir el servicio

1. En Chaptarr, copia la **clave de API** (_Settings → General → Security_).
2. En Hubarr, abre **Ajustes → Servicios → Chaptarr** e introduce la **URL** tal como la alcanza Hubarr (por ejemplo `http://chaptarr:8789` cuando ambos contenedores comparten una red Docker) y la clave de API.
3. **Probar** comprueba la conexión; guarda.

Chaptarr es un servicio único, no basado en instancias: la página está en `/livres`, bajo **Libros** en el menú lateral (en la página **Más** en móvil). El acceso se concede en **Ajustes → Usuarios** como para los demás servicios: acceso de lectura para consultar, acceso de escritura para monitorizar, buscar, añadir o eliminar.

::: tip Acceso de red
Hubarr llama a Chaptarr desde su propio contenedor: `localhost` designa al propio Hubarr. Usa el nombre del servicio Docker o la dirección de la máquina anfitriona.
:::

## Biblioteca

Chaptarr guarda una entrada por formato: el mismo título puede existir como **libro** (libro electrónico) y como **audiolibro**, cada uno con sus propios archivos y su propia monitorización. La página **Libros** muestra ambos en una sola lista, con una insignia en cada portada.

- Control segmentado **Tipo de medio** (**Todo**, **Libros**, **Audiolibros**), con recuentos.
- **Filtros** (todos, monitorizados, no monitorizados, faltantes, presentes) como chips con recuentos.
- **Buscar** por título, autor o serie (sin tener en cuenta los acentos), y **ordenar** por título, autor, fecha de adición, fecha de publicación o tamaño. Los criterios se guardan en la dirección de la página.
- **Portadas**: bajo cada portada, el punto de estado (presente, faltante, descargando, próximamente, no monitorizado) y el autor. El **marcador** monitoriza o deja de monitorizar el libro sin abrirlo.
- **Vistas**: **Cuadrícula**, **Muro** (portadas más pequeñas, sin leyenda), **Extendido** (una fila por libro con su autor, año, tamaño, estado, tipo de medio y el marcador) o **Tabla** (título, autor, año, tipo de medio, tamaño, estado), a elegir con los botones de icono tras el orden en un ordenador, o con el botón **Visualización** en el móvil. La página se abre en la vista elegida en tu **perfil** (**Perfil → Preferencias de visualización**; por defecto la cuadrícula, también en el móvil); una vista elegida en la página solo vale para la visita actual.
- **Añadir un libro** (botón en un ordenador, botón flotante **+** en móvil): elige **Libro** o **Audiolibro** y busca en el servidor de metadatos de Chaptarr por título, autor o ISBN (al menos dos letras). Un ejemplar del formato elegido que ya está en la biblioteca abre su página; otro resultado abre el formulario: carpeta raíz, perfil de calidad y perfil de metadatos de ese formato, **Monitorizar este libro** y **Buscar el libro ahora**.

Chaptarr puede responder a una adición de varias formas, que Hubarr muestra tal cual:

- **Añadido**: se abre la página del nuevo libro.
- **Pendiente**: Chaptarr todavía está preparando los metadatos. No es un fallo: el libro aparece en la biblioteca cuando está listo.
- **Varias ediciones posibles**: el título corresponde a varios ejemplares que Chaptarr ya conoce; Hubarr los lista (formato, narrador, archivos) y abre el que elijas.
- **Rechazado**: el servidor de metadatos rechaza este título (un ómnibus, por ejemplo). Se muestra el motivo y la adición no se reintenta.
- **Servidor de metadatos no disponible**: el servidor de metadatos de Chaptarr no responde por el momento; vuelve a intentarlo unos minutos después.

## Página de un libro

Al hacer clic en un libro se abre su página, en `/livres/<id>`: portada, estado, formato, autor (enlace a su página, también en la ruta de navegación), fecha de publicación, serie, número de páginas o duración, narrador, tamaño y géneros, y luego **Buscar este libro**, **Monitorizar** y **Eliminar el libro** (con o sin sus archivos, y opcionalmente añadido a la lista de exclusión de importación). Le sigue el resumen y después los archivos presentes con su ruta, calidad y tamaño. En móvil, una barra fija en la parte inferior lleva las acciones. En la página de un libro, **Seguir en Audible** sigue el libro o su serie en [Audible](./audible.md#seguir-desde-chaptarr) cuando ese servicio está activado.

## Autores

La pestaña **Autores** (`/livres/auteurs`) muestra todos los autores con su retrato, los libros presentes sobre los libros conocidos y su número de libros; un cuadro de búsqueda filtra la lista. La página de un autor (`/livres/auteurs/<id>`) muestra la biografía, los géneros y los enlaces, la monitorización de **cada formato** configurado para el autor (libros, audiolibros), **Buscar los libros monitorizados**, **Actualizar y analizar** y **Eliminar el autor** (todos sus libros, en ambos formatos), y luego sus libros del más reciente al más antiguo, cada uno con su formato, estado, búsqueda y monitorización. En la página de un autor, **Seguir en Audible** propone sus series encontradas en [Audible](./audible.md#seguir-desde-chaptarr).

Las pestañas **Autores** y **Series** ofrecen las mismas vistas que la biblioteca: **Cuadrícula**, **Muro**, **Extendido** (una fila por autor o serie, con su número de libros, su estado, su tipo de medio y los libros presentes) o **Tabla**, y se abren en la vista elegida para Chaptarr en tu **perfil**; una vista elegida en la página solo vale para la visita actual.

## Lanzamientos y cola

- **Lanzamientos** (`/livres/sorties`): libros monitorizados publicados en los últimos 14 días o previstos en los próximos 90, en dos bloques (**Próximamente** y luego **Recientes**) con su recuento, un libro por línea (portada, título y estado, y luego formato, autor y fecha). Un libro abre su página.
- **Cola** (`/livres/file-attente`): libros en descarga o en importación, con progreso, tiempo restante, cliente, calidad, formato y mensajes de Chaptarr, releídos cada 10 segundos. Una descarga cuya importación espera una confirmación en Chaptarr lo indica. Un libro abre su página; la papelera elimina la descarga, opcionalmente también del cliente y añadiendo la release a la lista de bloqueo.

## Administración

Los administradores gestionan parte de los ajustes de Chaptarr desde Hubarr, con las mismas pantallas que [Lidarr](lidarr.md#administracion) y [Radarr y Sonarr](administracion-arr.md). Se abren desde **Ajustes → Servicios → Chaptarr**, o desde el engranaje de la parte superior de la página **Libros**, cuyo botón **Volver a** lleva entonces de vuelta a la página.

- **Perfiles → Calidad**: perfiles de calidad, cada uno para un formato (**Libros** o **Audiolibros**, que se muestra en la columna **Formato**), con sus calidades permitidas, su límite y sus mejoras, y las definiciones de calidad (límites de tamaño por calidad). **Añadir** pide el formato y parte de la plantilla que Chaptarr proporciona para él; el formato de un perfil existente no cambia.
- **Perfiles → Perfiles de metadatos**: lo que Chaptarr conserva de un autor: el tipo de perfil (**General**, **Libros** o **Audiolibros**), la popularidad y el número de páginas mínimos, los idiomas permitidos (códigos ISO separados por comas, vacío para todos los idiomas), los términos ignorados y las ediciones que se omiten (sin fecha de publicación, ISBN o ASIN, ediciones ómnibus, partes y conjuntos, series secundarias). Añade un perfil (a partir de la plantilla de Chaptarr), edítalo o elimínalo; el tipo de un perfil existente no cambia.
- **General → Carpetas raíz**: las carpetas en las que Chaptarr guarda los libros. Una carpeta raíz de Chaptarr tiene un **nombre** (la última carpeta de la ruta por defecto), un **tipo** (**Libros**, **Audiolibros** o **Mixta**) y, para cada formato que recibe, el **perfil de calidad** y el **perfil de metadatos** asignados a los autores añadidos allí. Las bibliotecas de Calibre se muestran con una insignia **Calibre** y se pueden eliminar, pero se crean en Chaptarr.

Los demás ajustes de Chaptarr (indexadores, clientes de descarga, nombres, Calibre, copias de seguridad…) se quedan en la propia interfaz de Chaptarr.

## En otras partes de Hubarr

- **[Calendario](./calendario.md)**: publicaciones de libros y audiolibros, monitorizados o no, con el filtro **Libros**; un libro abre su página.
- **[Descargas bloqueadas](./descargas-bloqueadas.md)**: un elemento de la cola de Chaptarr con un aviso mientras se descarga aparece en **Pendiente** (autor · libro), con **Eliminar, añadir a la lista de bloqueo y buscar**.
- **[Archivos huérfanos](./archivos-huerfanos.md#libros-chaptarr)**: las carpetas raíz de Chaptarr (no las bibliotecas de Calibre) se recorren en busca de libros electrónicos y archivos de audio que ningún autor sigue; **Importar…** pasa a su importación manual los libros que Chaptarr identifica por sí mismo.
- **[Importación automática](./importacion-automatica.md#libros-chaptarr)**: las descargas atascadas en la importación en la cola de Chaptarr se importan cuando Chaptarr identifica por sí mismo el libro obtenido.

## Solución de problemas

- **«No se puede conectar con Chaptarr»**: la URL no es accesible desde el contenedor de Hubarr, o Chaptarr está detenido. El aviso de la página indica la causa.
- **Sin portada**: Hubarr muestra las imágenes que Chaptarr guarda en su caché (_MediaCover_); un libro recién añadido recibe sus imágenes cuando Chaptarr lo ha actualizado.
- **Biblioteca grande**: la lista se guarda en caché durante un minuto y se actualiza en segundo plano; un cambio hecho en Hubarr se ve de inmediato, un cambio hecho en Chaptarr en menos de un minuto.
