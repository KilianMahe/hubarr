# Descubrir y lista de seguimiento

Descubrir (`/decouverte`, la pestaña **Descubrir** de [**Inicio**](./primer-inicio.md#inicio)) recorre el catálogo de [TMDB](https://www.themoviedb.org/) y muestra, en cada póster, si el título ya está en una de tus bibliotecas: un punto y una etiqueta en la parte inferior del póster (en la biblioteca, faltante, anunciado, en cines, parcial, no monitorizado, o **No está en la biblioteca**). Bajo el póster aparecen el título, y después el año y la valoración de TMDB.

## Configurar TMDB

1. Crea una clave de API gratuita en [themoviedb.org](https://www.themoviedb.org/settings/api).
2. En Hubarr, abre **Ajustes → Servicios → TMDb**, pega la clave, **Probar**, y después guarda.
3. El idioma de los títulos y sinopsis se define en **Ajustes → Idiomas**.

## Inicio y búsqueda

Bajo el campo de búsqueda, cuatro chips dividen el inicio de Descubrir; solo se cargan las filas del chip mostrado. El chip se conserva en la dirección (`/decouverte?onglet=tendances`), así que se puede guardar como marcador y sobrevive a una recarga. Sin él, se abre **Para ti**, o **Tendencias** cuando Para ti todavía no tiene nada que mostrar.

- **Para ti**:
  - **Recomendado para ti**, primero: las recomendaciones de TMDB de los últimos 20 títulos que has visto, en todas las fuentes vinculadas a tu cuenta: Tracearr (ver [Tracearr](./tracearr.md#vistos)), y Plex, Emby o Jellyfin cuando puedes abrir tu pestaña **Mi Plex / Mi Emby / Mi Jellyfin**. Una serie cuenta una sola vez, sea cual sea el número de episodios vistos. Los títulos recomendados por varios de ellos aparecen primero, y después los más populares; los títulos que ya has visto quedan fuera, los que están en una biblioteca se quedan, marcados, ya que tener un título no significa haberlo visto. Al pasar el puntero sobre un póster se indica por qué se propone (**Porque has visto …**). La fila muestra los 20 primeros; **Ver todo** abre la página [Recomendado para ti](#recomendado-para-ti). La lista se calcula cuando la abres y se conserva 3 horas para tu cuenta; el estado en la biblioteca de cada título siempre está al día. La misma lista es el widget **Recomendado para ti** del [panel](./panel.md#widgets-adicionales).
  - **De tu biblioteca**: recomendaciones basadas en tus últimas adiciones.
  - **Para «carpeta»**: una fila por carpeta raíz de cada instancia de Radarr y Sonarr, por ejemplo **Para «Niños»**, con la instancia como subtítulo («Carpeta de películas»). Reúne las recomendaciones de TMDB de los últimos títulos añadidos a esa carpeta (hasta 20), pone primero los recomendados por varios de ellos y deja fuera los títulos que ya están en una biblioteca. Las filas se calculan en segundo plano y se actualizan cada 6 horas; un título que añades desaparece de ellas al instante.
  - **Vistos recientemente** (guardados en el navegador).
- **Tendencias**: el **N.º 1 en tendencias esta semana** en un bloque compacto (póster, título, tipo, año, valoración, sinopsis), con **Añadir a [instancia]**: la flecha de al lado lista tus instancias de Radarr (o Sonarr), con la predeterminada marcada, y la ventana de adición se abre en la instancia elegida; **Añadir a la lista de seguimiento** está al lado. Después, las tendencias de esta semana, las películas y series populares, los próximos estrenos en cines y las series en emisión.
- **Mejor valorados**: las películas y series mejor valoradas.
- **Por año**: **Populares en [año]**, las películas o series más populares de un año, elegido en el selector de la fila (el año actual por defecto), con los títulos que ya están en una biblioteca marcados.

Cada póster muestra su estado en la biblioteca; un título solicitado en Seerr que todavía no está en una biblioteca indica **Solicitado** (las solicitudes de Seerr se leen como mucho una vez por minuto, y al instante tras una acción en Seerr desde Hubarr). **Ver todo**, al final de una fila de Tendencias o Mejor valorados, abre la lista completa de TMDB como cuadrícula (`/decouverte/section/popular-movies`…), con **Cargar más**.

Mientras buscas, los resultados sustituyen a los chips.

En un ordenador, los pósteres se alinean en la misma cuadrícula en todo Descubrir (ocho por fila en una pantalla de 1920 px, seis a 1440 px); una fila que tiene **Ver todo →** se limita a una línea, y el resto está en su página. En el móvil, las filas se desplazan lateralmente hasta los bordes de la pantalla. Las filas no tienen barra de desplazamiento: unas flechas en sus bordes las mueven, en un ordenador igual que en el móvil, y cada flecha desaparece al final de la fila; en una pantalla táctil, una fila también se puede deslizar.

- **Buscar** (pulsa `/`) ordena los resultados por relevancia: título exacto, título que empieza por la consulta, popularidad; un año escrito («dune 1984») elige la versión correcta. Corrige las erratas («interstelar» → _Interstellar_) y propone «Quizá quisiste decir…» cuando encuentra poco; **Buscar en su lugar** vuelve a la consulta exacta. Una persona conocida aparece primero cuando escribes su nombre.
- Filtros: tipo (todo, películas, series o **Anime**), género, valoración mínima y orden, junto al campo de búsqueda; en el móvil, el botón de filtros los abre en una hoja inferior, con una insignia que cuenta los activos. Sin texto, los filtros recorren el catálogo («Cargar más»).
- **Ocultar lo que ya tengo** no es un filtro de búsqueda: conserva la vista actual (chip del inicio o resultados) y solo quita los títulos que ya están en una biblioteca.

## Página del título

Un póster abre la página del título: sinopsis, reparto, equipo, temporadas, plataformas de streaming, valoración, críticas, galería y títulos similares. Su dirección (`/decouverte?detail=movie/603`) se puede compartir. El tráiler se abre en YouTube. Como una página de película, muestra el estado en la biblioteca como insignia en su banner, el tipo, la valoración, la clasificación y los géneros en una línea, la acción principal (**Añadir a Radarr**, **Solicitar** o **Ver en Películas**) como botón relleno y las demás con contorno, sus secciones como tarjetas redondeadas, y los títulos similares como una fila de pósteres.

## Recomendado para ti

`/decouverte/recommandations` (**Ver todo** en la fila de Descubrir o en el widget del panel) muestra todas tus recomendaciones personales, hasta 100, en una cuadrícula, con el número de títulos conservados. Los filtros, en una línea encima de la cuadrícula (en el móvil, en la hoja **Filtros**, con el número de filtros activos en su botón):

- **Tipo**: todo, películas o series;
- **Género**: solo los géneros de los títulos recomendados;
- **Año**: una década («Años 2020») o un año concreto, entre los de las recomendaciones;
- **Según**: uno de los títulos que has visto, para quedarte solo con lo que recomienda;
- **Valoración**: valoración mínima de TMDB;
- **Ordenar**: **Más relevantes** (los títulos recomendados por más títulos vistos primero, y después los más populares: el orden de la fila), **Más populares**, **Mejor valorados** o **Más recientes**;
- **Ocultar lo que ya tengo**: deja fuera los títulos que ya están en una biblioteca.

**Restablecer** borra los filtros. Sin una fuente vinculada a tu cuenta, la página explica cómo obtener recomendaciones.

## Adición rápida

Los administradores añaden un título a Radarr o Sonarr desde un póster, una página de título, una vista rápida o la búsqueda global: instancia de destino (se señalan las que ya lo tienen), perfil de calidad (el de la instancia está preseleccionado), carpeta raíz, y después disponibilidad mínima y búsqueda automática (película), o tipo de serie, episodios monitorizados, carpetas de temporada y búsqueda de faltantes (serie).

## Solicitar con Seerr

Cuando [Seerr](./seerr.md) está configurado, una cuenta con **Solicitud** (o **Escritura**) en Seerr obtiene un botón **Solicitar** en la página de un título que no está en ninguna biblioteca. La ventana indica en nombre de quién se envía la solicitud en Seerr (ver [Usuario de Seerr para las solicitudes](./usuarios.md#usuario-de-seerr-para-solicitudes)) y la cuota de ese usuario, y después:

- para una película, envía la solicitud;
- para una serie, lista las temporadas (sin los especiales): las ya disponibles o solicitadas se muestran y no se pueden marcar, las demás están marcadas por defecto.

En un ordenador, el póster de un título así también ofrece **Solicitar** al pasar el puntero cuando la cuenta no puede añadirlo ella misma a Radarr o Sonarr.

**Opciones** ofrece después el servidor de Radarr o Sonarr de Seerr (sin los servidores 4K; el predeterminado está preseleccionado, y la elección solo aparece cuando Seerr tiene varios), y después su perfil de calidad, su carpeta raíz y sus etiquetas, rellenados con los valores predeterminados de ese servidor: elegir otro servidor carga los suyos. Seerr solo conserva estas elecciones cuando el usuario de Seerr tiene el permiso **Solicitudes avanzadas** (o **Gestionar solicitudes**): si no, la ventana indica que Seerr aplica sus valores predeterminados. Una solicitud enviada con la clave de API de Seerr (sin usuario vinculado) siempre puede elegir. Un permiso cambiado en Seerr se aplica la próxima vez que se abre la ventana.

Seerr decide el resto: la solicitud se aprueba al instante o espera aprobación, según los permisos del usuario de Seerr. Una cuota alcanzada, un título ya solicitado o un permiso de Seerr que falta se explican en la ventana. El póster indica entonces **Solicitado**.

## Explorador

TMDB no tiene tipo anime: Hubarr trata como anime los títulos del género Animación cuyo idioma original es el japonés, igual que cuando define como anime el tipo de una serie antes de añadirla a Sonarr.

`/decouverte/explorer` (la pestaña **Explorador** de Inicio) filtra TMDB, desde una tarjeta de filtros (a la izquierda en un ordenador), por tipo (películas, series, o **Anime** con una elección series / películas), géneros, década o un **año** concreto (elegir uno borra el otro) y orden (populares, mejor valorados, más recientes, taquilla), como chips que muestran una marca cuando están seleccionados; **Ocultar lo que ya tengo** quita al instante de los resultados los títulos que ya están en una biblioteca. También encuentra una **colección** o un **actor** para listar todos sus títulos.

## Colecciones

`/decouverte/collections` (la pestaña **Colecciones** de Inicio) lista las colecciones (sagas) de TMDB de tus películas: **Tus colecciones**, las que contienen más películas de tus bibliotecas de Radarr, y después **Colecciones en tendencia**, las de las películas en tendencia de esta semana. Cada póster muestra cuántas de sus películas tienes como insignia (**2/3**, en verde cuando está completa) y bajo su título (**2 / 3 películas**); un clic abre la colección con el estado en la biblioteca de cada película y la adición rápida. La lista se actualiza como mucho cada hora.

## Temporada de anime

`/decouverte/animes` (pestaña **Temporada de anime** del inicio, visible cuando tu cuenta puede leer una instancia de Sonarr) importa en Sonarr toda una temporada de anime de [AniList](https://anilist.co). Elige la temporada (**Invierno**: de enero a marzo, **Primavera**: de abril a junio, **Verano**: de julio a septiembre, **Otoño**: de octubre a diciembre, periodo indicado bajo las temporadas), el año y, si hay varias, la instancia de Sonarr; por defecto se abre la temporada actual, y la elección queda en la dirección. Solo se listan las series de TV, en cuatro grupos:

- **Series nuevas**: emparejadas con una serie de TVDB y ausentes de la instancia, marcadas por defecto. Los ids de TVDB, IMDb y TMDB de la tabla de correspondencia [anime-lists](https://github.com/Fribb/anime-lists) son solo indicios: se conserva uno cuando la biblioteca de la instancia contiene esa serie, o cuando la serie de TVDB que indica tiene un título parecido o un primer estreno a 7 días como mucho del de AniList. Si no, una búsqueda en Sonarr por título (primero en inglés, luego sin número de temporada ni subtítulo) conserva un resultado con título idéntico o parecido y un primer estreno a 7 días como mucho.
- **Por revisar**: sin correspondencia segura. La fila indica cuántas series propone Sonarr (o que la búsqueda en Sonarr no encontró nada o falló: inténtalo más tarde) y queda desmarcada hasta que elijas una. **Emparejamiento manual**, bajo la fila, abre la ventana de elección: **Propuestas por Sonarr** lista los candidatos de Sonarr con su póster, año, id de TVDB y si ya están en Sonarr; debajo, **Buscar otra serie** busca en **Sonarr** o **TMDB** (si TMDB está configurado y tu cuenta puede leerlo), por título (el de AniList, buscado en Sonarr nada más abrir la ventana cuando Sonarr no propuso nada) o por **identificador TVDB** o **TMDB**, y muestra también el título original. **Elegir** convierte una serie en la elección de la fila (una serie encontrada por una búsqueda se une a las propuestas), marca la fila y deja la ventana abierta; la serie elegida aparece como **Elegida** y **Quitar** anula la elección. Una serie de TMDB se importa por su id de TVDB: la que no lo tiene se muestra, pero no se puede elegir. **Guardar**, al pie de la ventana, recuerda la correspondencia: en las siguientes vistas previas, el anime se empareja directamente con esa serie (fila **Nueva** o **Ya en Sonarr**, con la insignia **Guardada** y **Olvidar**). **Correspondencias guardadas**, junto a los filtros, las lista para todas las temporadas y todas las instancias de Sonarr, y permite olvidar cualquiera.
- **Ya en Sonarr** y **Secuelas** (nueva temporada de una serie que quizá ya sigues): se muestran; las primeras nunca se importan. Una secuela cuya serie de origen no está en Sonarr puede marcarse (desmarcada por defecto) para añadir esa serie completa, con todas las temporadas vigiladas; si su serie de origen es desconocida, elígela entre los candidatos de Sonarr, como en una fila por revisar. **Ocultar lo que ya está en Sonarr**, junto al año, quita de la lista el primero de estos grupos y las secuelas de series que ya sigues (se guarda en la dirección). Cada secuela indica si su serie de origen está en Sonarr (**Serie seguida** o **Serie ausente de Sonarr**), cuando se conocen sus ids. Cada fila tiene un botón para copiar el título del anime y un enlace a su página de AniList. Una serie se reconoce como ya presente por su id de TVDB, IMDb o TMDB, aunque la tabla de correspondencias dé un id de TVDB obsoleto.

La tarjeta **Opciones de adición** (a la derecha en un ordenador) fija el perfil de calidad, la carpeta raíz y **Buscar los episodios de inmediato**; las series se añaden con el tipo anime. **Importar** (en la barra flotante en el móvil) añade las filas marcadas de una vez; después, un informe lista cada serie importada con su resultado (añadida, ya presente o con error y su motivo) y una notificación lo resume. Con acceso de **Lectura** a Sonarr, la página solo muestra la vista previa.

## Lista de seguimiento

La estrella de un póster (visible cuando el puntero está sobre el póster en un ordenador; en el móvil, en la hoja del título) añade el título a la **lista de seguimiento**, compartida por todos los usuarios. La página `/decouverte/watchlist` (la pestaña **Lista de seguimiento** de Inicio) la filtra (películas, series, texto), la ordena, permite añadir una nota y quitar un título. Sus pósteres siguen a Descubrir: estado en la biblioteca como insignia, tipo, año y valoración bajo el título, y después la nota y los botones **Nota** y **Quitar**.

## Búsqueda global

Para los administradores, la lupa de la parte superior del menú lateral, junto a la campana (`Ctrl+K`; en el móvil, la lupa del panel o de la página **Más**, a pantalla completa), busca en todas tus bibliotecas y después en línea a través de Radarr y Sonarr, con el estado de los subtítulos cuando Bazarr está vinculado. Un resultado abre su vista rápida; un título faltante se añade en dos clics. Las búsquedas recientes se guardan en el navegador.

La búsqueda en las bibliotecas abarca las películas (Radarr), las series (Sonarr), los artistas (Lidarr) y los libros (Chaptarr, también encontrados por autor o serie). Ignora acentos y mayúsculas y tolera las erratas («interstelar», «daft punck»), las palabras en cualquier orden y una palabra que todavía se está escribiendo. Un título que coincide bien (mismo título, o que empieza por tu consulta) se muestra primero en una tarjeta **Mejor resultado**. Los chips bajo el campo reducen los resultados por **tipo** (Todo, Películas, Series, Música, Libros: solo los servicios que puedes leer) y por **estado** (**Disponible**: archivos presentes; **Faltante**). Un año al final de la consulta («dune 2021») filtra por ese año y muestra un chip **Año** que lo quita; cuando ningún título de ese año coincide, el año cuenta como parte del título («blade runner 2049»). Cuando nada coincide, **Quizá quisiste decir…** sugiere el título más cercano de tus bibliotecas. Un artista o un libro abre su página.
