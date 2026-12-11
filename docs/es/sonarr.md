# Conectar Sonarr

Hubarr controla una o varias instancias de [Sonarr](https://sonarr.tv) (v4, API v3): biblioteca de series, páginas de serie con temporadas y episodios, búsquedas, cola de descargas y páginas de seguimiento. Estas pantallas están reservadas a los administradores.

## Añadir la instancia

1. En Sonarr, copia la **clave de API** (_Settings → General → Security_).
2. En Hubarr, abre **Ajustes → Servicios → Sonarr** y haz clic en **Añadir una instancia**.
3. Introduce un **nombre** («Sonarr», «Anime»…), la **URL** tal como Hubarr la alcanza (por ejemplo `http://sonarr:8989` cuando ambos contenedores comparten una red Docker) y la clave de API.
4. **Probar** comprueba la conexión; guarda.
5. Opcional: elige el **perfil de calidad predeterminado**, propuesto cada vez que añades una serie.

El identificador de URL de la instancia (slug) aparece en las direcciones: `/medias/<slug>/series`. Con varias instancias, cada una tiene su propia línea bajo **Series** en el menú lateral, con su cuadrado de color. El menú lateral también muestra cuántas series contiene cada instancia, actualizado cada cinco minutos a partir de la caché de la biblioteca.

::: tip Acceso de red
Hubarr llama a Sonarr desde su propio contenedor: `localhost` designa al propio Hubarr. Usa el nombre del servicio Docker o la dirección de la máquina host.
:::

## Biblioteca

En un ordenador, la cabecera de la página **Series** muestra el logotipo de Sonarr, **Series** encima del nombre de la instancia, y después el número de series, el tamaño de la biblioteca, la versión de Sonarr, la carpeta raíz (**+N** cuando hay varias), su espacio libre y **Activo** (o **Inaccesible**, en rojo); **Añadir**, un menú **⋮** y los ajustes de la instancia están a la derecha. En el móvil, el título **Series** lleva el número de series, con botones redondos para buscar, cambiar de vista, abrir el menú **⋮** (que también contiene **Modo selección**) y los ajustes; con varias instancias, el selector junto a **Series** (un control segmentado en el móvil) cambia de instancia en la misma página. La página muestra después la **cola de descargas**, los **próximos episodios** de los 14 días siguientes (tarjeta plegable) y los avisos de Sonarr (problemas de estado, importaciones bloqueadas). Cada aviso se puede cerrar con su cruz: queda oculto en este dispositivo mientras su texto no cambie. Los avisos solo se muestran con acceso de **Escritura** a la instancia.

- **Chips de estado** (todas, monitorizadas, en emisión, finalizadas, anime, no monitorizadas, episodios faltantes), con los recuentos que proporciona Sonarr, el chip seleccionado invertido; **Límite de calidad** cierra la fila y abre esa página de la instancia. Siguen al campo de búsqueda y a **Filtros** en una pantalla ancha, y ocupan su propia fila en pantallas más pequeñas y en el móvil, donde puedes desplazarlos. En el móvil, el campo de búsqueda se abre desde el botón redondo de búsqueda junto al título, y el botón flotante **Filtrar · Ordenar** encima del dock abre los filtros.
- **Búsqueda y filtros**: género, cadena y orden (incluido el progreso) están en un panel que se abre con **Filtros** (su insignia cuenta los filtros activos). Cada filtro activo aparece como un chip eliminable bajo la barra de herramientas, con **Borrar todo**. Los criterios se conservan en la dirección de la página.
- **Idioma faltante**: elige un idioma (el idioma de tu interfaz aparece primero) y **Falta en** (**Ni audio ni subtítulos** por defecto, **Audio** o **Subtítulos**) para listar las series con al menos un archivo de episodio que carezca de él; cada serie indica cuántos episodios están afectados (**4 episodios afectados**). Sonarr solo da los archivos de episodio serie por serie, así que Hubarr los analiza en segundo plano, de cuatro en cuatro series, y conserva el resultado una hora: la primera vez, un mensaje indica que el análisis está en curso y la lista se rellena sola. Las pistas incrustadas proceden de Sonarr; los subtítulos externos (`.srt`) proceden de Bazarr cuando cubre tu única instancia de Sonarr; si no, una nota indica que no se tienen en cuenta. Los archivos que Sonarr todavía no ha analizado y, para un criterio de audio, los archivos cuyo idioma de audio no está definido quedan fuera.
- **Vistas**: cuadrícula, muro de pósteres, lista detallada, tabla o estanterías (en emisión, anime, finalizadas, próximamente, no monitorizadas). El punto de un póster indica su estado: completa, al día, episodios faltantes, próximamente o no monitorizada; la barra muestra el progreso de los episodios. Los pósteres son grandes y redondeados (siete por fila en una pantalla de 1920 px, dos en el móvil), con la barra de progreso sobre un carril suave. Los botones de icono antes de **Modo selección** (el botón **Visualización** junto al título en el móvil) cambian de vista. La página se abre en la vista elegida en tu **perfil** (por defecto, cuadrícula en un ordenador y lista detallada en el móvil); una vista elegida en el menú solo dura la visita actual.
- **Marcador** en un póster: monitoriza o deja de monitorizar la serie sin abrirla.
- **Añadir**: busca una serie por su título. Cada resultado ofrece **Ver** (su página de TMDB, o su página de Hubarr cuando la serie ya está en Sonarr) y **Añadir**, que abre el formulario, en dos grupos: **Biblioteca** (carpeta raíz, perfil de calidad, tipo: estándar, diaria, anime) y **Monitorización** (episodios que monitorizar, carpetas de temporada, búsqueda de episodios faltantes, etiquetas). El resultado de la adición queda a la vista, con **Ver** para abrir la página de la serie. **Atrás** vuelve a los resultados conservando tu búsqueda; la cruz cierra la ventana. Antes de escribir, la ventana sugiere las series en tendencia de esta semana (cuando TMDB está configurado): un clic busca el título y abre su formulario. El botón **Añadir** de una página de TMDB abierta con **Ver** también lleva al formulario.
- **Modo selección**: editar (monitorización, perfil, tipo, carpeta raíz, carpetas de temporada), etiquetar, renombrar archivos o eliminar varias series a la vez. En el ordenador, Mayús+clic selecciona un rango.
- **Acciones del filtro**: actualizar las series filtradas, o buscar los episodios faltantes de las series filtradas.
- **Actualizar todo** y **Sincronización RSS**, seguidos hasta que terminan.

### Próximos episodios

La pestaña **Próximamente** (`/medias/<slug>/series/prochains`) lista los episodios de los 14 días siguientes, un bloque por día (hoy, mañana, y después la fecha): serie, episodio, hora de emisión y estado (disponible, faltante si ya se ha emitido, próximamente). Un episodio abre la página de su serie.

### Cola de descargas

La cola tiene su propia pestaña, **Cola** (`/medias/<slug>/series/file-attente`); también sigue arriba en la biblioteca, plegada. En la pestaña, el nombre de una serie abre su página, y **Actualizar la lista** pide a Sonarr que vuelva a consultar sus clientes de descarga y después recarga la cola.

Cada descarga muestra la serie y el episodio, su progreso, su estado y los mensajes de Sonarr. Cada línea ofrece:

- **Página de la release** (icono de flecha, también con acceso de **Lectura**): abre la página de la release en su indexador, en una pestaña nueva, tal como Sonarr la muestra en _Info URL_; también en una descarga bloqueada. Ausente cuando Sonarr no la conoce (release manual, indexador sin página, historial borrado);
- **Actualizar y escanear**: Sonarr recarga la información de la serie y analiza sus archivos en disco;
- **Gestionar la importación** (icono de llave inglesa, en naranja en una importación bloqueada, un aviso o un error): la misma ventana que en el panel, para corregir la serie, la temporada, los episodios, la calidad y los idiomas de cada archivo antes de una importación manual, o para quitar la descarga con las opciones que elijas (ver [Importaciones bloqueadas](./panel#importaciones-bloqueadas));
- **forzar la descarga** de un elemento retrasado, y **quitarlo** (también se quita del cliente de descarga).

No hay ninguna acción sobre toda la cola: cada descarga se gestiona en su propia línea.

### Importaciones bloqueadas por un título TBA

Sonarr no importa un episodio emitido recientemente cuyo título sigue siendo «TBA» (o vacío): la descarga se queda en la cola hasta que la propia tarea _Refresh Series_ de Sonarr, cada 12 horas, obtiene el título real. La tarea programada **Importaciones de Sonarr bloqueadas por un título TBA** evita esta espera: en cada ejecución, Hubarr recorre la cola de cada instancia de Sonarr activada y lanza **Refresh & Scan** en la serie de cada descarga bloqueada por ese motivo; Sonarr vuelve a intentar entonces la importación por sí solo. La tarea está **desactivada por defecto**: un administrador la activa y elige su frecuencia (cada hora por defecto) en **Ajustes › Tareas programadas** (ver [Ajustes](./ajustes.md#tareas-programadas)). Solo actúa cuando existe una descarga así, y registra las series actualizadas en los registros.

## Página de la serie

Al hacer clic en una serie se abre su **página**, en `/medias/<slug>/series/<id>` (las antiguas direcciones `?open=<id>` siguen llevando a ella). Un banner oscuro con un resplandor cálido (el mismo en los temas claro y oscuro, sobre la imagen de fondo de la serie cuando la hay; una tarjeta redondeada en un ordenador) contiene el botón de volver, la ruta de navegación (**Series / ● instancia / título**, en un ordenador), el póster (haz clic en él para verlo a tamaño completo, ciérralo con la cruz, un clic o Escape), la píldora de estado (episodios presentes, monitorización), el título, una línea con la cadena, la duración, la clasificación, los géneros y el enlace de Plex, una línea con el estado de emisión, anime y el número de temporadas, las cifras clave (valoración, temporadas, tamaño) y, en un ordenador, las acciones: **Buscar faltantes**, **Monitorizar**, el renombrado, y la actualización como icono. Debajo del banner vienen las pestañas, conservadas en la dirección (`?onglet=historique`…) y desplazables en el móvil: **Temporadas** (sinopsis, una tarjeta de resumen con los episodios descargados, el tamaño, el número de faltantes y una barra de progreso, y después una tarjeta por temporada —insignia **S1**, número de episodios, monitorización— con sus episodios en filas de 56 px cuya insignia **E12** toma el color del estado del episodio, y después las sugerencias), **Archivos** (gestión de los archivos de toda la serie), **Historial** (una línea de tiempo: punto coloreado según el tipo de evento, episodio, hace cuánto, calidad e indexador en monoespaciado, release), **Reparto** (leído de TMDB, solo se muestra cuando TMDB está configurado) y **Ajustes** (el formulario de edición y la eliminación). Con acceso de **Lectura** únicamente, la pestaña **Archivos** lista los archivos como texto, sin selección, guardado ni eliminación, y la pestaña **Ajustes** se oculta. En el móvil, una barra flotante sustituye al dock: **Buscar faltantes**, la monitorización como botón redondeado (relleno cuando está monitorizada), y la actualización, el renombrado, los archivos y la edición en su menú **⋮**. La búsqueda interactiva, el renombrado y los archivos o el historial de una temporada se abren en un panel, desde abajo en el móvil.

- **Buscar faltantes**: episodios monitorizados ya emitidos sin archivo; una temporada que falta por completo se busca como pack.
- **Temporadas y episodios**: la última temporada está abierta y, dentro de cada temporada, el último episodio aparece primero. Cada temporada muestra sus episodios presentes y su progreso, con la monitorización y la búsqueda a mano; la búsqueda interactiva, la gestión de archivos, el renombrado y el historial están en su menú **⋮**. El número de cada episodio toma el color de su estado: descargado (verde), descargándose o esperando importación, con su progreso (en la cola de Sonarr, color de acento), faltante (naranja), próximamente (azul), no monitorizado (gris). Para cada episodio: monitorización (Mayús+clic para un rango), calidad, puntuación, búsqueda, búsqueda interactiva y eliminación del archivo. Al hacer clic en el título de un episodio se abren sus **detalles**: fecha de emisión, estado, sinopsis y, cuando está descargado, la ruta completa del archivo (con un botón para copiarla), calidad, vídeo, audio, idiomas, subtítulos, tamaño, grupo de release, formatos personalizados, fecha de adición y **Release**, un enlace a la página de la release en el indexador (leído del historial del episodio).
- **Búsqueda interactiva** de un episodio o una temporada: releases más relevantes primero (las aceptadas, y después la clasificación del propio Sonarr), ordenables por columna, con la temporada o los episodios que cubren y la numeración de TVDB cuando difiere.
- **Renombrar archivos**: nombres actuales y nuevos, para marcar.
- **Gestionar archivos**: temporada y episodio (reasignar un archivo), calidad, idiomas, grupo, tipo de release y flags del indexador, editables fila a fila o para una selección; en el móvil, cada archivo es una tarjeta con sus campos bajo el nombre de su columna.
- **Editar**: monitorización, temporadas nuevas, carpetas de temporada, perfil, tipo, ruta (con un explorador de las carpetas del servidor de Sonarr) y etiquetas.
- **Historial**, **actualizar y analizar**, **eliminar** (con o sin archivos).
- **Recomendaciones** y **Similares** (cuando TMDB está configurado): dos filas de series de TMDB, con las que ya están en una biblioteca marcadas. Una serie que tienes abre su página de Hubarr; otra abre su página de TMDB, desde la que puedes añadirla.

## Páginas de la instancia

En un ordenador, las pestañas de arriba de cada página llevan a las demás páginas. En el móvil, un control segmentado bajo el título da acceso a **Series**, **Próximamente**, **Cola** y **Servidor** (faltantes, historial, otras páginas y comandos de la instancia), y el botón flotante **+** añade una serie.

| Página           | Contenido                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| Historial        | Eventos de Sonarr (capturado, importado, eliminado, renombrado, fallido)                                    |
| Lista de bloqueo | Releases bloqueadas, eliminación individual o en bloque                                                     |
| Faltantes        | Episodios monitorizados sin archivo, con el póster de la serie; búsqueda uno a uno o de todos los faltantes |
| Límite           | Episodios por debajo del límite de calidad de su perfil, con el póster de la serie y la calidad actual      |
| Sistema          | Versión, estado, espacio en disco, clientes de descarga, indexadores, registros recientes                   |

El historial y la lista de bloqueo muestran primero las entradas más recientes; hacer clic en una cabecera (fecha, serie y, en la lista de bloqueo, origen) ordena por esa columna, un segundo clic invierte el orden, y el campo de búsqueda filtra por título de serie. Límite se puede filtrar por título de serie y perfil de calidad. Estos criterios se conservan en la dirección de la página.

Cada página tiene su título y su recuento a la izquierda y su campo de búsqueda y sus acciones a la derecha. Faltantes y Límite listan un episodio por línea en una tarjeta redondeada (póster, serie, y después código del episodio, título, fecha de emisión y calidad). El historial y la lista de bloqueo son tablas en un ordenador y una entrada por línea en el móvil, sin desplazamiento lateral.

## Solución de problemas

- **«No se puede contactar con Sonarr»**: la URL no es accesible desde el contenedor de Hubarr, o Sonarr está detenido. El aviso de la página indica la causa; **Reintentar** vuelve a lanzar la comprobación.
- **Adición rechazada**: el mensaje de Sonarr se muestra tal cual (serie ya añadida, carpeta no encontrada…).
- **Importación imposible**: **Gestionar la importación** lista los motivos de Sonarr para cada archivo (episodio no reconocido, archivo ya presente…); corrige la serie, la temporada o los episodios del archivo, o renómbralo, y vuelve a importar.
- **Biblioteca grande**: la lista se guarda en caché y se actualiza en segundo plano; un cambio hecho en Hubarr aparece al instante, un cambio hecho en Sonarr en menos de un minuto.

## Administración

Los ajustes de la instancia (calidad, indexadores, clientes, nomenclatura, copias de seguridad…) se abren desde **Ajustes → Servicios → Sonarr**, icono **Ajustes** de la instancia: ver [Administración de Radarr y Sonarr](./administracion-arr.md).
