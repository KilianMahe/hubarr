# Resumen semanal

El resumen semanal (`/resume-semaine`, **Resumen semanal** en el menú lateral, en la página **Más** en el móvil) resume los últimos siete días: lo que ha llegado a tus bibliotecas y lo más visto. Está abierto a todas las cuentas y solo muestra los servicios e instancias que la cuenta puede leer; la entrada aparece en cuanto uno de Radarr, Sonarr, Lidarr, Chaptarr, Tracearr, Tautulli o Plex está configurado.

## Importaciones de la semana

Los mosaicos de arriba cuentan las **películas**, los **episodios**, los **álbumes** y los **libros** importados durante la semana, y después una fila de pósteres por tipo:

- **Películas**: las películas que Radarr ha importado desde una descarga, en todas las instancias;
- **Series**: las series que han recibido episodios nuevos, con el número de episodios importados (cuenta un episodio nuevo de una serie que ya sigues);
- **Álbumes**: los álbumes de los que Lidarr ha importado pistas, con el artista;
- **Libros**: los libros y audiolibros que Chaptarr ha importado, con el autor.

Hubarr lee el historial de importaciones de cada instancia (Radarr y Sonarr _download imported_, Lidarr _track file imported_, Chaptarr _book file imported_): un título solo añadido a una biblioteca, todavía sin archivo, no cuenta. Una película o una serie abre su vista rápida; un álbum, su [página del álbum](./lidarr.md#pagina-de-album), y un libro, su [página del libro](./chaptarr.md). Cuando una instancia no responde, un aviso la nombra y el resto de la sección se mantiene. Cada fila muestra hasta 24 títulos, los más recientes primero; el mosaico los cuenta todos.

## Lo más visto

Tiempo de visionado, reproducciones y las cinco películas y series más vistas de los últimos siete días, de una sola fuente para que una reproducción nunca se cuente dos veces: [Tracearr](./tracearr.md), si no [Tautulli](./tautulli.md), si no [Plex](./plex.md) (su propio historial de reproducciones). La página indica la fuente usada. Los espectadores y los clientes no se muestran aquí, ya que todas las cuentas pueden abrir la página.

## En la página de inicio

El widget **Resumen de la semana** (**Añadir un widget** en la [página de inicio](./panel.md#widgets-adicionales)) resume el resumen semanal: importaciones y horas vistas, los mosaicos, y después los pósteres de las importaciones de la semana, según su tamaño.

## Notificación semanal

Los administradores reciben el resumen como notificación **Resumen semanal**: márcala en los **Eventos** de un canal (desactivada por defecto), o en **Perfil → Notificaciones** para las notificaciones del navegador. Envía el número de películas, episodios, álbumes y libros importados y el título más visto, y abre la página al hacer clic.

El día y la hora se definen en la tarjeta **Resumen semanal** de **Ajustes → Notificaciones** (lunes, 9:00 por defecto, en la zona horaria del servidor de Hubarr, `TZ`); la tarjeta muestra el próximo envío. Si Hubarr se reinicia menos de seis horas después de la hora del resumen, el resumen se envía al arrancar; nunca se envía dos veces para la misma semana. Sin ningún canal ni dispositivo que lo haya marcado, Hubarr no lo calcula.
