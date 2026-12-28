# Conectar BookOrbit

[BookOrbit](https://github.com/bookorbit/bookorbit) es un servidor de lectura autoalojado para ebooks y audiolibros. Hubarr lo lee para recorrer tus bibliotecas en sus páginas de **Libros**, para mostrar tus últimos libros y tus lecturas en curso en la [página de inicio](./panel.md), y sigue su estado y sus actualizaciones en la página [Monitorización](./monitorizacion.md). Su página en **Solicitudes** lista las solicitudes de libros de tus usuarios de BookOrbit y te permite aprobarlas o rechazarlas: es el único cambio que Hubarr hace en BookOrbit. Se admite BookOrbit **3.13 y posteriores**. Con su propia clave de API personal, cada cuenta ve sus estadísticas de lectura, sus libros en curso y su historial en la pestaña **Mi BookOrbit** de la página [Actividad](./actividad.md#una-pagina-datos-fusionados).

## Configurar el servicio

1. En BookOrbit, crea una **clave de API** (empieza por `bok_`). Basta con una clave **de solo lectura**, que puede limitarse a algunas bibliotecas: Hubarr solo verá esas. Para las [solicitudes de libros](#solicitudes-de-libros), da a la clave el permiso **Manage book requests**; para aprobar y rechazar solicitudes desde Hubarr, la clave también debe ser **de lectura y escritura**.
2. En Hubarr, abre **Ajustes → Servicios → BookOrbit** e introduce la **URL** tal como la alcanza Hubarr (por ejemplo `http://bookorbit:3000` cuando ambos contenedores comparten una red Docker) y la clave de API.
3. **Probar** comprueba la clave; guarda.

La prueba avisa, sin rechazar la clave, cuando concede más derechos de los necesarios:

- **acceso de escritura**: la clave puede cambiar tu progreso de lectura y tus libros, pero no gestionar las solicitudes de libros, lo único que Hubarr escribe; basta con una clave de solo lectura;
- **clave de administrador**: la clave abre la administración de BookOrbit.

El acceso se concede en **Ajustes → Usuarios** como para los demás servicios: **Lectura** muestra las páginas, los widgets y el mosaico de BookOrbit, así como las solicitudes de libros; **Escritura** permite además aprobar y rechazar las solicitudes.

## Página de inicio

Dos widgets, en el grupo **Libros** de **Añadir un widget** (no forman parte del diseño por defecto):

- **Libros recientes**: los 20 últimos libros añadidos a BookOrbit, del más reciente al más antiguo, en una fila de portadas con el autor y el formato (ebook o audiolibro);
- **Leyendo ahora**: los ebooks que lees y los audiolibros que escuchas, el último leído primero, con una barra de progreso bajo cada portada.

El widget **Indicadores** gana también un mosaico **Libros**: el número de libros de tus bibliotecas, repartido entre ebooks y audiolibros. Un libro cuenta como audiolibro cuando su archivo principal es un archivo de audio (M4B, MP3, M4A, Opus, Ogg, FLAC).

Algunos detalles:

- los widgets y el mosaico siguen al usuario de BookOrbit dueño de la clave de API: sus bibliotecas y sus lecturas;
- se omite un libro cuyos archivos han desaparecido del disco;
- las portadas las sirve Hubarr, nunca BookOrbit directamente; un libro sin portada muestra un icono de libro o de auriculares;
- una portada abre la página BookOrbit del libro;
- BookOrbit se lee como mucho una vez por minuto; **Leyendo ahora** se actualiza cada minuto mientras la página está abierta;
- un widget sin nada que mostrar (ningún libro, ninguna lectura en curso) se oculta.

## Páginas de BookOrbit

En el menú, **Libros** funciona como las instancias de Radarr: si [Chaptarr](./chaptarr.md) también se muestra, es un grupo con una fila **Chaptarr** y una fila **BookOrbit**; con solo uno de los dos, **Libros** lo abre directamente. En las páginas de BookOrbit (`/livres/bookorbit`), un selector junto a **Libros** en la cabecera cambia a Chaptarr; en el móvil, el título es **Libros** y el selector va debajo.

BookOrbit tiene cinco pestañas (en el móvil, en la fila de pestañas bajo el título):

- **Libros** (`/livres/bookorbit`): tus bibliotecas de BookOrbit, 48 libros por página, con un campo de búsqueda (título o autor; arriba de la pantalla en el móvil), el **estado de lectura** (**Todos**, **No leídos**, **En curso**, **Por leer**, **Terminados**), el **tipo de medio** (**Todos**, **Libros** para los ebooks, **Audiolibros**), la **biblioteca** cuando BookOrbit tiene varias, y el **orden** (**Añadidos recientemente**, **Título**, **Autor**, **Última lectura**). Cuatro vistas: **Cuadrícula**, **Muro** (portadas más pequeñas, sin leyenda), **Extendido** (una fila por libro con sus autores, año, serie y número, tipo de medio, estado de lectura y progreso) o **Tabla**; la pestaña se abre en la vista elegida en tu **perfil** (**Perfil → Preferencias de visualización**; por defecto la cuadrícula, también en el móvil), y una vista elegida en la página solo vale para la visita actual;
- **Lectura** (`/livres/bookorbit/lecture`): tres estantes, **Leyendo** (con el progreso bajo cada portada), **Siguiente de la serie** y **Por leer**;
- **Autores** (`/livres/bookorbit/auteurs`): todos los autores, con su retrato cuando BookOrbit tiene uno (si no, la portada de uno de sus libros) y su número de libros;
- **Series** (`/livres/bookorbit/series`): todas las series, con sus autores, su número de libros y cuántos has leído. El **tipo de medio** (**Todos**, **Libros**, **Audiolibros**) conserva las series que contienen al menos un libro de ese tipo, y entonces solo cuenta esos libros: una serie que mezcla libros y audiolibros aparece en ambos;
- **Descubrir** (`/livres/bookorbit/decouvrir`): libros que aún no tienes, sugeridos a partir de tus propias lecturas (consulta [Descubrir](#descubrir)).

**Autores** y **Series** tienen un campo de búsqueda y tres órdenes: **Nombre**, **Más libros**, **Añadidos recientemente**. Los criterios de cada pestaña se guardan en la dirección: una lista filtrada se puede guardar en marcadores o compartir. Las dos pestañas ofrecen las mismas vistas que la pestaña **Libros** (**Cuadrícula**, **Muro**, **Extendido**, **Tabla**) y se abren en la vista elegida para BookOrbit en tu **perfil**.

Un libro abre su página (`/livres/bookorbit/<id>`): portada, autores, serie y número del tomo, año, duración (audiolibros) o páginas, narradores, luego su descripción, una tarjeta **Lectura** (progreso, fechas de inicio y fin) y una tarjeta **Información** (biblioteca, formatos, archivos, tamaño, editorial, idioma, ISBN, géneros, etiquetas, fecha de alta). La serie abre su página (`/livres/bookorbit/series/<id>`) con sus libros en el orden de la serie y cuántos has leído; una serie que mezcla libros y audiolibros los muestra en dos tarjetas, **Libros** y **Audiolibros**, cada una en el orden de la serie y con cuántos has leído; un autor abre la suya (`/livres/bookorbit/auteurs/<id>`) con su retrato, su descripción y sus libros (hasta 100 libros por página).

Aparte de las solicitudes, Hubarr solo lee BookOrbit: leer, cambiar el progreso o un estado sigue haciéndose en BookOrbit. Las rutas de los archivos en el servidor de BookOrbit nunca se muestran.

### Descubrir

La pestaña **Descubrir** muestra las sugerencias de la función Discover de BookOrbit: libros que faltan en tu biblioteca, encontrados en Audible y, si el administrador de BookOrbit lo ha activado, en Goodreads. **Para ti** parte de los libros que has valorado, terminado o que tienes; **Lanzamientos** muestra los audiolibros próximos y recientes de tus autores (solo Audible). Una fila abre la descripción, los motivos y un enlace al libro en cada sitio.

BookOrbit solo consulta los sitios cuando haces clic en **Buscar** o **Más sugerencias**; antes, la pestaña muestra las sugerencias ya guardadas. La página de un libro de BookOrbit también tiene una tarjeta **Libros similares**. La pestaña ofrece las mismas vistas que **Libros**, una búsqueda, filtros (tipo, fecha de salida, nota mínima) y un orden; se aplican a las sugerencias ya cargadas.

Requisitos: **BookOrbit 3.14 o posterior**, con Discover activado y sin filtros de contenido en tu cuenta; **tu clave de API personal** en tu perfil, con el permiso **Discover** (basta una clave de solo lectura); y el aviso de BookOrbit aceptado una vez en su página Discover, ya que BookOrbit envía los títulos y autores de tus libros a los sitios consultados. Si falta algo, la pestaña lo indica.

## Solicitudes de libros

En el menú, **Solicitudes** funciona como **Libros**: si [Seerr](./seerr.md) también se muestra, es un grupo con una fila **Seerr** y una fila **BookOrbit**; con solo uno de los dos, **Solicitudes** lo abre directamente. La página de solicitudes de BookOrbit (`/demandes/bookorbit`) se titula **Solicitudes**, con BookOrbit y el número de solicitudes por atender bajo el título, como las solicitudes de Seerr; cuando ambos se muestran, un selector cambia ahí entre Seerr y BookOrbit (en el móvil, bajo el título).

Las solicitudes se activan en cuanto BookOrbit está configurado. Para ocultarlas, desmarca **Solicitudes de libros** en **Ajustes → Servicios → BookOrbit** y guarda: BookOrbit sale del menú y del selector **Solicitudes**, su página de solicitudes ya no se abre, y sus solicitudes dejan de comprobarse y notificarse. Las demás páginas y widgets de BookOrbit siguen disponibles.

La página muestra la cola de aprobación de BookOrbit en cuatro secciones, cada una con su número de solicitudes: **Por atender** (solicitudes pendientes, la más antigua primero, solicitudes aprobadas aún no buscadas y solicitudes fallidas o que hay que revisar en BookOrbit), **En curso** (búsqueda, descarga con su progreso, importación), **Disponibles** y **Cerradas** (rechazadas o canceladas); las tres últimas muestran la más reciente primero. Un campo de búsqueda (título o autor; arriba de la pantalla en el móvil) y el **tipo de medio** (**Todos**, **Libros**, **Audiolibros**) acotan la lista, 20 solicitudes por página.

Cada solicitud muestra su título, sus autores, su serie, su año, su formato, quién la hizo y cuándo, y la nota del solicitante. Una solicitud que ha llegado a tu biblioteca abre la página del libro.

Para una solicitud pendiente, una cuenta con acceso de **Escritura** a BookOrbit dispone de:

- un selector de **Biblioteca**, ajustado a la que eligió el solicitante (o a tu única biblioteca); si se deja vacío, BookOrbit usa su destino por defecto, y pide elegir una biblioteca si no tiene ninguno;
- **Aprobar**: BookOrbit busca entonces el libro y lo descarga en esa biblioteca;
- **Rechazar**: una ventana de confirmación admite una nota opcional, que se muestra al solicitante en BookOrbit.

Cada decisión queda registrada en el [registro de actividad](./ajustes.md#registro-de-actividad). Las solicitudes solo se crean en BookOrbit.

La página necesita una clave de API con el permiso **Manage book requests**: sin él, la página explica cómo corregir la clave. Con una clave de solo lectura, las solicitudes se listan pero las decisiones siguen en BookOrbit, como indica la página encima de la lista. Las portadas solo vienen de tu biblioteca: una solicitud cuyo libro aún no está en BookOrbit muestra un icono, nunca una imagen de otro sitio.

Dos eventos de [notificación](./notificaciones.md), desactivados por defecto, siguen las solicitudes, comprobadas cada 2 minutos: **Nueva solicitud de libro (BookOrbit)** por cada nueva solicitud pendiente (enviado a las cuentas con acceso de **Escritura** a BookOrbit para las notificaciones del navegador), y **Libro solicitado disponible (BookOrbit)** cuando una solicitud llega a tu biblioteca. Al pulsarlos se abre la página de solicitudes de BookOrbit.

## Estadísticas de lectura

La pestaña **Mi BookOrbit** de la página [Actividad](./actividad.md) (`/activite/mon-bookorbit`) muestra tus propias estadísticas de lectura y de escucha, leídas de BookOrbit con **tu clave de API personal**, sobre las bibliotecas de esa clave. La clave indicada en **Ajustes → Servicios → BookOrbit** sigue siendo la de los widgets, las páginas y las solicitudes: no se usa aquí.

Para añadir tu clave, crea una clave de API en BookOrbit con la sesión iniciada en **tu propia** cuenta de BookOrbit (basta con una clave **de solo lectura**), pégala en la tarjeta **BookOrbit** de tu **perfil** y haz clic en **Guardar**. Hubarr la comprueba antes con BookOrbit: una clave que BookOrbit rechaza no se guarda. La tarjeta muestra entonces la cuenta de BookOrbit de la clave; la clave en sí no vuelve a mostrarse nunca. **Quitar la clave** la elimina, y la pestaña y el widget desaparecen.

La pestaña muestra primero dónde estás ahora:

- seis mosaicos: el tiempo de lectura de hoy y de los últimos 7 días (con la evolución respecto a los 7 días anteriores), la racha actual de días de lectura (con la más larga del año), el número de días de lectura del año, los libros terminados (con los libros en curso) y el progreso medio de los libros abiertos;
- el tiempo de lectura por día de los últimos 30 días.

Después, en **En el periodo**, un selector elige los **últimos 12 meses** (por defecto) o uno de los años en que leíste en BookOrbit, y el resto de la pestaña lo sigue:

- cuatro mosaicos de balance: el tiempo de lectura (con la evolución respecto al periodo anterior, de la misma duración), los libros terminados (con tu objetivo de lectura de BookOrbit, o el día en que lo alcanzaste), los días de lectura sobre los días del periodo y la racha más larga de días de lectura (con el día en que terminó);
- un calendario del periodo, una casilla por día, más oscura cuanto más se leyó ese día; al pasar sobre un día se ven su tiempo de lectura y su número de sesiones;
- **Ritmo de lectura**: una fila por día de la semana y una casilla por hora, más oscura cuanto más lees a esa hora, con tu momento de más lectura;
- **Duración de las sesiones**: tu sesión típica (la mitad de tu tiempo de lectura se pasó en sesiones de esa duración o menos), tus sesiones por duración (menos de 15 min, de 15 a 30 min, de 30 min a 1 h, 1 h o más) y la sesión típica de cada semana;
- **Géneros y autores**: los seis géneros que más lees (cada libro cuenta en su género principal), su parte de tu tiempo de lectura y sus autores principales;
- **Dónde se detienen tus libros**: de los libros empezados en el periodo, cuántos pasaron del 25, el 50 y el 75 % y cuántos terminaste, para todos tus libros, la lectura o la escucha, junto al periodo anterior.

Estas cifras vienen de BookOrbit, que cuenta los días en tu zona horaria de BookOrbit.

La pestaña también lista tus libros, leídos con la misma clave:

- **En curso**, bajo los mosaicos: los cinco libros leídos más recientemente, y luego todos (25 como máximo; BookOrbit muestra los demás), con su avance, el tiempo restante estimado a tu ritmo, su última lectura, lectura o escucha, y **Abandonado por ahora** para un libro sin abrir desde hace más de 14 días;
- **Continuar las series**: el tomo siguiente de cada serie empezada, en una fila de portadas;
- **Historial**, al final: tus lecturas finalizadas, de todos los años o de uno, con un balance (lecturas terminadas y tu objetivo de lectura de BookOrbit o tus relecturas, tiempo de lectura, páginas leídas, nota media) y un filtro según el final de la lectura (**Terminadas**, **Hojeadas**, **Abandonadas**, con su número). Las lecturas se agrupan por mes, 50 cada vez (**Cargar más** para las siguientes), con sus fechas, su número si es una relectura, el avance de una lectura interrumpida, su duración, sesiones y nota.

Hubarr sirve las portadas con tu clave. Con acceso de **Lectura** a BookOrbit, un libro abre su página de BookOrbit en Hubarr; un libro retirado de tu biblioteca desde entonces conserva su línea, sin portada.

Un widget **Estadísticas de lectura**, en el grupo **Libros** de **Añadir un widget**, muestra la racha actual, el tiempo de lectura de los últimos 7 días y la lectura por día en 30 días (solo el gráfico en un widget de una fila); su enlace abre la pestaña.

Algunos detalles:

- la tarjeta **BookOrbit** del perfil se ofrece a las cuentas con al menos el nivel de acceso [**Personal**](./usuarios.md#niveles-de-acceso) en BookOrbit; la pestaña y el widget solo aparecen una vez guardada una clave personal. **Personal** no da nada más: las páginas **Libros** y **Solicitudes** de BookOrbit requieren acceso de **Lectura**. Si es la única pestaña, la página **Actividad** la muestra sola;
- los días siguen el calendario de BookOrbit; la racha actual cuenta desde hoy, o desde ayer mientras no se haya leído nada hoy;
- BookOrbit se lee como mucho una vez por minuto, salvo el historial, que se lee al abrirlo y con cada «Cargar más»;
- sin ninguna lectura en el año, la pestaña lo indica en lugar de mostrar gráficos vacíos.

## Monitorización

BookOrbit aparece en la página [Monitorización](./monitorizacion.md): su estado (la comprobación valida la clave de API), su versión y las actualizaciones publicadas en GitHub.
