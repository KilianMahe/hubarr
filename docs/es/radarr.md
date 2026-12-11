# Conectar Radarr

Hubarr controla una o varias instancias de [Radarr](https://radarr.video) (v4 o v5, API v3): biblioteca de películas, páginas de película, búsquedas, cola de descargas y páginas de seguimiento. Estas pantallas son solo para administradores.

## Añadir la instancia

1. En Radarr, copia la **clave de API** (_Settings → General → Security_).
2. En Hubarr, abre **Ajustes → Servicios → Radarr** y haz clic en **Añadir una instancia**.
3. Rellena un **nombre** ("Radarr", "Radarr 4K"…), la **URL** tal como la alcanza Hubarr (por ejemplo `http://radarr:7878` cuando ambos contenedores comparten una red Docker) y la clave de API.
4. **Probar** comprueba la conexión; guarda.
5. Opcional: elige el **perfil de calidad por defecto**, que se propone cada vez que añades una película.

El identificador de URL de la instancia (slug) aparece en las direcciones: `/medias/<slug>/films`. Con varias instancias, cada una tiene su propia línea bajo **Películas** en el menú lateral, con su cuadrado de color. El menú lateral también muestra cuántas películas contiene cada instancia, actualizado cada cinco minutos desde la caché de la biblioteca (sin llamadas adicionales mientras la lista está al día).

::: tip Acceso de red
Hubarr consulta Radarr desde su propio contenedor: `localhost` designa al propio Hubarr. Usa el nombre del servicio Docker o la dirección del host. Se aceptan las direcciones de tu red local.
:::

## Biblioteca

En un ordenador, la cabecera de la página **Películas** muestra el logotipo de Radarr, **Películas** encima del nombre de la instancia, y después el número de películas, el tamaño de la biblioteca, la versión de Radarr, la carpeta raíz (**+N** cuando hay varias), su espacio libre y **Activo** (o **Inaccesible**, en rojo); **Añadir**, un menú **⋮** (actualizar todo, sincronización RSS) y los ajustes de la instancia están a la derecha. En móvil, el título **Películas** lleva el número de películas, con botones redondos para buscar, cambiar la vista, abrir el menú **⋮** (que también contiene **Modo selección**) y los ajustes. Con varias instancias, el selector junto a **Películas** (un control segmentado en móvil) cambia de instancia en la misma página. La página muestra después la **cola de descargas** (plegable, actualizada cada dos segundos) y los avisos de Radarr (ningún indexador activo, problemas de estado, importaciones bloqueadas). Cada aviso puede cerrarse con su cruz: permanece oculto en este dispositivo mientras su texto no cambie. Los avisos solo se muestran con acceso de **Escritura** a la instancia.

- **Chips de estado** (todas, monitorizadas, descargadas, faltantes, no monitorizadas), con los recuentos que proporciona Radarr; el recuento de faltantes está en naranja y el chip seleccionado aparece invertido. **Límite de calidad** y **Colecciones** cierran la fila y abren esas páginas de la instancia. Siguen al campo de búsqueda y a **Filtros** en una pantalla ancha, y ocupan su propia fila en pantallas más pequeñas y en móvil, donde puedes desplazarlos.
- **Búsqueda y filtros**: calidad, género, idioma y orden están en un panel que se abre con **Filtros** (su insignia cuenta los filtros activos; se abre solo cuando hay un filtro activo). En móvil, el campo de búsqueda se abre desde el botón redondo de búsqueda junto al título, y el botón flotante **Filtrar · Ordenar** encima del dock abre los filtros (con el número de filtros activos). Cada filtro activo aparece como un chip bajo la barra de herramientas (**Calidad: Bluray-1080p**…), que se quita con su cruz; **Borrar todo** los quita todos a la vez. Los criterios se guardan en la dirección de la página: un marcador devuelve la misma selección.
- **Idioma faltante**: elige un idioma (el idioma de tu interfaz aparece primero) para listar las películas cuyo archivo no lo tiene; **Falta en** elige **Ni audio ni subtítulos** (por defecto: películas que sustituir o subtitular), **Audio** o **Subtítulos**. Hubarr lee las pistas que Radarr encontró en cada archivo: idiomas de audio y subtítulos incrustados, más los subtítulos externos (`.srt`) que conoce Bazarr cuando cubre tu única instancia de Radarr. En caso contrario, una nota bajo los filtros indica que no se tienen en cuenta los subtítulos externos. Se excluyen las películas sin archivo, los archivos que Radarr aún no ha analizado y, para un criterio de audio, los archivos cuyo idioma de audio no está definido. El filtro activo aparece como un chip (**Idioma faltante: francés (ni audio ni subtítulos)**) y las acciones del filtro se aplican a él. Este filtro es distinto de **Idioma**, que es el idioma de la release anunciado por Radarr.
- **Vistas**: cuadrícula, muro de pósteres, lista detallada, tabla o estanterías por estado, elegidas con los botones de icono antes de **Modo selección** en un ordenador, o con el botón **Visualización** junto al título en móvil. La página se abre en la vista elegida en tu **perfil** (por defecto, cuadrícula en ordenador y lista detallada en móvil); una vista elegida desde el menú solo dura la visita actual.
- **Pósteres**: pósteres grandes y redondeados (siete por fila en una pantalla de 1920 px, dos en móvil), con la insignia de estado en la esquina superior izquierda y el botón de monitorización en la esquina superior derecha, y después el título y el año; en móvil, el año va seguido de la calidad, o de **Faltante** cuando no hay archivo. La calidad también aparece en la información emergente.
- **Marcador** en un póster: monitoriza o deja de monitorizar la película sin abrirla.
- **Añadir**: busca una película por título. Cada resultado ofrece **Ver** (su página de TMDB, o su página de Hubarr cuando la película ya está en Radarr) y **Añadir**, que abre el formulario: la película arriba, y después sus ajustes en dos grupos, **Biblioteca** (carpeta raíz, perfil de calidad) y **Monitorización** (búsqueda automática). El resultado del añadido permanece a la vista, con **Ver** para abrir la página de la película. **Atrás** vuelve a los resultados conservando tu búsqueda; la cruz cierra la ventana. Tras añadir, Hubarr sigue la búsqueda de Radarr durante un minuto. Antes de que escribas, la ventana sugiere las películas en tendencia de la semana (cuando TMDB está configurado): un clic busca el título y abre su formulario. El botón **Añadir** de una página de TMDB abierta con **Ver** también lleva al formulario.
- **Modo selección**: edita (monitorización, perfil, disponibilidad, carpeta raíz), etiqueta, renombra archivos o elimina varias películas a la vez. En escritorio, Mayús+clic selecciona un intervalo.
- **Acciones del filtro**: actualiza las películas filtradas, o busca las películas faltantes del filtro.
- **Actualizar todo** y **Sincronización RSS**, seguidas hasta que terminan.

### Cola de descargas

La cola tiene su propia pestaña, **Cola** (`/medias/<slug>/films/file-attente`); también permanece arriba de la biblioteca, plegada. En la pestaña, el título de una película abre su página, y **Actualizar la lista** pide a Radarr que vuelva a comprobar sus clientes de descarga y después recarga la cola.

Cada descarga muestra su progreso, su estado (descargando, importación pendiente, importación bloqueada…) y los mensajes de Radarr. Cada línea ofrece:

- **Página de la release** (icono de flecha, también con acceso de **Lectura**): abre la página de la release en su indexador, en una pestaña nueva, tal como Radarr la muestra en _Info URL_; también en una descarga bloqueada. Ausente cuando Radarr no la conoce (release manual, indexador sin página, historial borrado);
- **Actualizar y escanear**: Radarr recarga la información de la película y escanea sus archivos en disco;
- **Gestionar la importación** (icono de llave inglesa, en naranja en una importación bloqueada, un aviso o un error): la misma ventana que en el panel, para corregir la película, la calidad y los idiomas de cada archivo antes de una importación manual, o para quitar la descarga (consulta [Importaciones bloqueadas](./panel#importaciones-bloqueadas));
- **forzar la descarga** de un elemento retrasado, y **quitarlo** (quitándolo también del cliente de descarga, o añadiéndolo a la lista de bloqueo).

No hay ninguna acción sobre la cola entera: cada descarga se gestiona en su propia línea. Cuando una película sale de la cola, la biblioteca se actualiza.

## Página de la película

Al hacer clic en una película se abre su **página**. Un banner oscuro con un resplandor cálido (el mismo en los temas claro y oscuro, sobre el fondo de la película cuando lo hay; una tarjeta redondeada en ordenador) contiene el botón de volver, la ruta de navegación (**Películas / ● instancia / título**, en ordenador), el póster (haz clic en él para verlo a tamaño completo y ciérralo con la cruz, un clic o Escape), la píldora de estado (descargada, faltante, aún no disponible, con monitorización, calidad y tamaño), el título, una línea con duración, clasificación por edades, géneros y enlaces (IMDb, TMDB, Plex), las cifras clave (fecha de estreno, valoraciones, calidad, tamaño): **Estrenada** indica el estreno en cines o, en su defecto, el primer lanzamiento digital o físico; una película que aún no ha salido muestra **Prevista** con la próxima fecha anunciada y su tipo (cine, digital, físico); y después las acciones en ordenador: **Buscar**, **Búsqueda interactiva**, **Monitorizar** y actualizar como icono. Le siguen las pestañas, bajo el banner, guardadas en la dirección (`?onglet=historique`…) y desplazables en móvil:

- **Resumen**: sinopsis y subtítulos, el archivo (o, si no lo hay, por qué y qué hará Radarr; su línea **Release** enlaza con la página de la release en el indexador, leída del historial de la película), los últimos eventos del historial, el reparto como chips con avatar (foto o iniciales, personaje; **Ver todo** a partir de 12) y las sugerencias;
- **Archivos**: detalles técnicos, extras, nomenclatura y gestión de archivos;
- **Historial**: cada evento como una línea temporal (un punto coloreado según el tipo de evento, hace cuánto tiempo, y después calidad, indexador y cliente de descarga en monoespaciado, y la release), y la lista de bloqueo de la película;
- **Reparto**: reparto y equipo;
- **Ajustes**: el formulario de edición, los títulos alternativos y la eliminación; oculta con acceso de **Lectura** únicamente.

En móvil, el póster y el título comparten el banner, y una barra flotante sustituye al dock: **Buscar**, después búsqueda interactiva y monitorización (rellena cuando la película está monitorizada) como botones redondeados, y actualizar y editar (la pestaña **Ajustes**) en su menú **⋮**. En la pestaña **Resumen**, la sinopsis ocupa todo el ancho de la página, después **Archivo** e **Historial** uno junto a otro en ordenador, y luego el reparto como tarjetas de persona. Su dirección, `/medias/<slug>/films/<id>`, puede compartirse o guardarse en marcadores; las antiguas direcciones `?open=<id>` siguen llevando ahí. Las releases se abren en un panel, desde abajo en móvil.

- **Buscar**: Radarr consulta sus indexadores; cuando no se captura nada, Hubarr consulta directamente los indexadores y descarga la mejor release aceptada por el perfil.
- **Búsqueda interactiva**: todas las releases encontradas (hasta 90 segundos), las más relevantes primero (releases aceptadas, y después la clasificación del propio Radarr: calidad, puntuación de formatos personalizados, protocolo, prioridad del indexador, seeders), ordenables por columna (un tercer clic en una cabecera vuelve a la relevancia), con el desglose de la puntuación de formatos personalizados y los motivos de rechazo; descarga la que quieras.
- **Actualizar y escanear**, **monitorizar**, **quitar de Radarr**, **eliminar el archivo** o **eliminar todo**.
- **Nomenclatura**: nombre actual y nombre que espera Radarr, renombrado en un clic.
- **Editar**: monitorización, disponibilidad mínima, perfil, ruta (con un explorador de las carpetas del servidor de Radarr) y etiquetas.
- **Gestionar archivos**: calidad, idiomas y grupo de release de cada archivo.
- Reparto y equipo (marcar a una persona crea una lista de importación de Radarr que añade sus películas), títulos alternativos, historial y lista de bloqueo de la película.
- **Recomendaciones** y **Similares** (cuando TMDB está configurado): dos filas de títulos de TMDB, con los que ya están en una biblioteca marcados. Una película que tienes abre su página de Hubarr; otra abre su página de TMDB, desde la que puedes añadirla.

## Páginas de la instancia

En un ordenador, las pestañas de la parte superior de cada página llevan a las demás páginas. En móvil, un control segmentado bajo el título da acceso a **Películas**, **Faltantes**, **Cola** y **Servidor**; este último reúne el historial, las demás páginas y los comandos de la instancia (actualizar todo, sincronización RSS, buscar todas las faltantes). El botón flotante **+** añade una película desde cualquier página de la instancia.

| Página           | Contenido                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------ |
| Historial        | Eventos de Radarr, filtrables (capturada, importada, fallida, eliminada, renombrada)       |
| Lista de bloqueo | Releases bloqueadas, eliminación individual o en lote                                      |
| Faltantes        | Películas monitorizadas sin archivo; búsqueda una a una o de todas las películas faltantes |
| Límite           | Películas por debajo del límite de su perfil; "Mejorar" lanza una nueva búsqueda           |
| Colecciones      | Colecciones de TMDb, monitorización, películas faltantes que añadir                        |
| Sistema          | Versión, estado, espacio en disco, clientes de descarga, indexadores, registros recientes  |

El historial y la lista de bloqueo muestran primero las entradas más recientes; al hacer clic en una cabecera (fecha, película y, para la lista de bloqueo, origen e indexador) se ordena por esa columna, un segundo clic invierte el orden, y el campo de búsqueda filtra por título de película. Las películas faltantes pueden filtrarse por título, perfil de calidad y estado (estrenada, en cines, anunciada), y ordenarse por fecha de estreno, fecha de añadido, título o año (el estreno más reciente primero por defecto); **Buscar todas las faltantes** cubre siempre todas las películas faltantes de la instancia. Límite puede filtrarse por título y perfil de calidad, y Colecciones por título y estado (monitorizadas, no monitorizadas, con películas faltantes). Estos criterios permanecen en la dirección de la página.

Cada página tiene su título y su recuento a la izquierda, y su campo de búsqueda y sus acciones a la derecha. El historial y la lista de bloqueo son tablas en ordenador; en móvil listan una entrada por línea (película y evento o calidad, después fecha e indexador, y luego la release), sin desplazamiento lateral.

## Solución de problemas

- **"No se puede contactar con Radarr"**: la URL no es accesible desde el contenedor de Hubarr, o Radarr está detenido. El banner de la página indica la causa; **Reintentar** vuelve a comprobarlo.
- **Clave rechazada**: la prueba de conexión lo indica; vuelve a copiar la clave de API.
- **La búsqueda interactiva tarda demasiado**: algunos indexadores son lentos; Hubarr se rinde a los 90 segundos y lo indica.
- **Biblioteca grande**: la lista se guarda en caché y se actualiza en segundo plano; un cambio hecho en Hubarr aparece al instante, y un cambio hecho en Radarr en menos de un minuto.

## Administración

Los ajustes de la instancia (calidad, indexadores, clientes, nomenclatura, copias de seguridad…) se abren desde **Ajustes → Servicios → Radarr**, icono **Ajustes** de la instancia: consulta [Administración de Radarr y Sonarr](./administracion-arr.md).
