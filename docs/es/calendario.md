# Calendario

El calendario (`/calendrier`, la pestaña **Calendario** de [**Inicio**](./primer-inicio.md#inicio)) combina los estrenos de películas (cine, digital, físico) de todas las instancias de Radarr, los episodios de todas las instancias de Sonarr, los lanzamientos de álbumes de todas las instancias de [Lidarr](./lidarr.md) y los lanzamientos de libros y audiolibros de [Chaptarr](./chaptarr.md), 90 días hacia atrás y hacia delante. Una película o un episodio seguido por varias instancias (1080p y 4K, por ejemplo) aparece una sola vez, con las instancias que lo siguen y el estado de la más avanzada (descargado antes que en curso, faltante, próximamente).

## Mes y lista de días

- La **tarjeta del mes** no muestra títulos: cada día tiene un punto por tipo presente — **amarillo** para las películas, **azul** para los episodios, **verde** para los álbumes, **rosa** para los libros — y una etiqueta **Nueva temporada** encima del número cuando una temporada empieza ese día, también en un teléfono. La cuadrícula sigue siendo legible con cientos de estrenos al mes; los lectores de pantalla anuncian los recuentos de cada día. El número de hoy aparece resaltado; el día seleccionado aparece enmarcado. Una leyenda bajo la cuadrícula indica los colores.
- En un ordenador, la tarjeta del mes (640 px como máximo) se sitúa a la izquierda y la lista del día ocupa el resto del ancho; en una pantalla más estrecha, la lista pasa debajo de la cuadrícula.
- Haz clic en un día para mostrar sus estrenos en la **lista del día**, a la derecha en una pantalla grande y bajo la cuadrícula en móvil: una tarjeta por estreno con una barra del color del tipo, el póster, el título, el tipo de estreno (cine, digital, físico) o el código y el título del episodio, la hora y la instancia (todas sus instancias, con sus marcas de color, cuando varias lo siguen; en móvil, solo las marcas; pasa el cursor sobre un nombre para ver su propio estado), y el estado a la derecha. La tarjeta de un álbum muestra su portada, su título y el artista; la de un libro muestra su portada, su título, el autor y el formato (libro o audiolibro). Primero van las películas, después los álbumes, luego los libros y después los episodios por hora de emisión, todos listados. Varios episodios de la misma serie el mismo día comparten una tarjeta (intervalo de episodios, como `3x01 – 3x04`, y el número de episodios): haz clic en ella para desplegar una tarjeta por episodio. El primer episodio de una temporada se marca como **Estreno de temporada**.
- Los estrenos que ya has visto (películas y episodios; la tarjeta de una serie una vez vistos todos sus episodios) aparecen atenuados, con una marca de verificación, cuando tu cuenta está vinculada a [Tracearr](./tracearr.md#vistos), [Plex](./plex.md#vistos), Emby o Jellyfin.
- **Hoy**, **Anterior** y **Siguiente** permiten moverse entre meses. Una dirección como `/calendrier?date=2026-11-25` abre directamente un día.
- Al hacer clic en un estreno se abre su vista rápida; un álbum abre su [página del álbum](./lidarr.md#pagina-de-album) y un libro su [página del libro](./chaptarr.md).

## Filtros

- Chips **Todo · Películas · Episodios · Álbumes · Libros**, en la parte superior de la página (**Películas** cuando puedes leer Radarr, **Episodios** cuando puedes leer Sonarr, **Álbumes** cuando hay una instancia de Lidarr configurada, **Libros** cuando puedes leer Chaptarr).
- **Filtros** abre un panel con los **estados**, las **instancias** (cuando tienes varias, Chaptarr incluido; un estreno seguido por varias instancias muestra entonces el estado de la más avanzada de las elegidas), **Ocultar no monitorizados** (un interruptor, activado por defecto) y los **estrenos de películas** (cine, digital, físico). El botón muestra el número de filtros activos (**Filtros · 1**); **Restablecer** vuelve a los valores por defecto. El navegador recuerda tus filtros.
- En móvil, el botón redondo de filtros junto al título, con una insignia que cuenta los filtros activos, abre una hoja inferior con el tipo, los filtros y la dirección iCal.

Cuando una instancia no responde, un banner lo indica sin ocultar las demás. Un servicio que no usas (ninguna instancia activada) nunca muestra un banner.

## Estados

Cada estreno muestra su **estado de descarga**, como una insignia con su etiqueta sobre un fondo tintado:

| Color   | Estado          | Significado                                                                                                                                                                                                                                      |
| ------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Verde   | Descargado      | El archivo está ahí.                                                                                                                                                                                                                             |
| Azul    | En curso        | La película, el episodio, el álbum o el libro está en la cola de la instancia.                                                                                                                                                                   |
| Naranja | Faltante        | Estrenado (o emitido) y monitorizado, sin archivo. Para una película, "estrenada" sigue su disponibilidad mínima en Radarr: anunciada, en cines o estrenada (lanzamiento digital o físico; en su defecto, 90 días después del estreno en cines). |
| Azul    | Próximamente    | Monitorizado, aún no estrenado.                                                                                                                                                                                                                  |
| Gris    | No monitorizado | No monitorizado y sin archivo (oculto por defecto).                                                                                                                                                                                              |

## Suscripción iCal

El botón **iCal** da la dirección del feed: `https://your-hubarr/calendrier.ics`. Añádela como calendario suscrito en tu aplicación. El feed cubre 30 días hacia atrás y 180 días hacia delante, álbumes y libros incluidos; cada evento conserva el mismo identificador entre instancias, para que tu aplicación lo actualice en lugar de duplicarlo.

::: warning Sesión necesaria
El feed requiere una sesión de Hubarr: funciona en un navegador con la sesión iniciada, pero todavía no en las aplicaciones que no envían la cookie de sesión.
:::
