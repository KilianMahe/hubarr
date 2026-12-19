# Actividad

La página **Actividad** (`/activite`) reúne todo lo que informan tus servidores multimedia: [Tracearr](./tracearr.md), [Tautulli](./tautulli.md), [Plex](./plex.md), [Emby](./emby.md) y [Jellyfin](./jellyfin.md). Tiene una única entrada en el menú, el dock y la página **Más**, que aparece en cuanto uno de estos servicios está configurado y se muestra en el menú. Su insignia cuenta las reproducciones en curso. También muestra tus estadísticas de lectura en [BookOrbit](./bookorbit.md#estadisticas-de-lectura) y tus estadísticas de escucha en [Audiobookshelf](./audiobookshelf.md#estadisticas-de-escucha), en sus pestañas **Mi BookOrbit** y **Mi Audiobookshelf**.

## Una página, datos fusionados

La página tiene pestañas, arriba en un ordenador y en una fila bajo el título en un teléfono. Las cuatro primeras pestañas fusionan todas las fuentes que tu cuenta puede leer:

- **Resumen** (`/activite`): seis mosaicos (reproducciones, tiempo de visionado y espectadores de hoy, reproducciones y espectadores de los últimos 30 días, y después las alertas de Tracearr en 7 días, o las reproducciones en curso sin Tracearr), las reproducciones en curso con **Ver todo**, el resumen de visionado de una **semana**, un **mes** o un **año** (tiempo de visionado, reproducciones, espectadores, proporción transcodificada, principales espectadores, películas, series y clientes) y las últimas reproducciones con **Ver todo**.
- **En reproducción** (`/activite/en-cours`): una tarjeta por reproducción, actualizada cada 10 segundos, y después los últimos añadidos de cada servidor multimedia (y las bibliotecas de Plex).
- **Estadísticas** (`/activite/statistiques`): de una semana, un mes o un año, para todos los espectadores o uno de ellos. Seis mosaicos (reproducciones, tiempo de visionado, espectadores, proporción transcodificada, pico de reproducciones simultáneas, día con más actividad), y después las reproducciones por día (por semana en un año), por hora, por día de la semana, por plataforma, el pico diario de reproducciones simultáneas, las reproducciones por espectador, el reparto entre Direct Play, Direct Stream y transcodificación, y los principales espectadores, películas, series y clientes.
- **Historial** (`/activite/historique`): todas las reproducciones, las más recientes primero, de 25 en 25 con **Cargar más**. Una reproducción abre sus detalles: espectador (un enlace a su perfil de Tracearr cuando Tracearr lo conoce), fuentes, servidor, reproductor y dispositivo, inicio y fin, tiempo visto sobre la duración, progreso, **Visto**, calidad, modo de reproducción y tasa de bits cuando una fuente los proporciona; **Abrir el título** abre su vista rápida.

Las demás pestañas pertenecen a una aplicación y solo aparecen cuando está presente:

- **Mi Plex**, **Mi Emby**, **Mi Jellyfin**: tu propio progreso de visionado en cada servidor (ver [Plex](./plex.md#mi-plex)).
- **Mi BookOrbit** (`/activite/mon-bookorbit`): tus estadísticas de lectura en BookOrbit, actuales y de los últimos 12 meses o del año que elijas, tus libros en curso, la continuación de tus series y tu historial de lectura, leídas con la clave de API personal de tu perfil (ver [BookOrbit](./bookorbit.md#estadisticas-de-lectura)). Si es la única pestaña, la página la muestra sola.
- **Mi Audiobookshelf** (`/activite/mon-audiobookshelf`): tus estadísticas de escucha en Audiobookshelf, actuales y de los últimos 12 meses o del año que elijas, tus libros en curso y los libros que terminaste, leídas con la clave de API personal de tu perfil (ver [Audiobookshelf](./audiobookshelf.md#estadisticas-de-escucha)). Si es la única pestaña, la página la muestra sola.
- **Usuarios**: los usuarios de Tracearr, con su perfil, y después el progreso de visionado de cada usuario de Plex, Emby y Jellyfin, para las cuentas con acceso de **Escritura** a esa fuente.
- **Comparación**: la comparación de usuarios de Tracearr (ver [Tracearr](./tracearr.md#comparativa)).
- **Tautulli**: las estadísticas detalladas, gráficos, historial, bibliotecas y usuarios de Tautulli (ver [Tautulli](./tautulli.md#la-pestana-tautulli)).

## Filtrar por servidor

Cuando las fuentes conocen más de un servidor, un selector **Todos · Plex · Emby…** arriba a la derecha (bajo el título en un teléfono) limita las cuatro pestañas fusionadas a un servidor; la elección te sigue de una pestaña a otra. Los servidores se reconocen por su nombre: el servidor que Tracearr llama «Salón» y el servidor Plex cuyo nombre es «Salón» son el mismo.

## Cómo se fusionan las reproducciones

La misma reproducción suele informarse varias veces: Tracearr, Tautulli y Plex ven todos una película vista en Plex. Hubarr la muestra una sola vez, con cada fuente que la ha visto como un punto (y **3 fuentes** en la línea). Dos reproducciones son la misma cuando:

- tratan del mismo título (película, o serie y episodio);
- proceden del mismo servidor, cuando ambas fuentes lo nombran;
- sus horarios se solapan, con un margen de 10 minutos (Plex solo fecha el final de una reproducción: su inicio se estima a partir de la duración del título);
- el espectador tiene el mismo nombre (sin distinguir mayúsculas); cuando los nombres difieren, las reproducciones solo se fusionan si no hay otro candidato.

Dos reproducciones de la misma fuente nunca se fusionan. La reproducción fusionada toma cada campo de la fuente más completa: Tracearr, después Tautulli, después Plex, después Emby y Jellyfin.

Las reproducciones en curso se fusionan del mismo modo. Solo Tracearr puede **detener una reproducción**: el botón aparece, para las cuentas autorizadas a escribir en Tracearr, en una reproducción que Tracearr ve.

## Profundidad y actualidad

Las estadísticas, el resumen y el historial los calcula Hubarr a partir del historial de cada fuente de los últimos **365 días**, hasta las últimas **5.000 reproducciones por fuente** (la página lo indica cuando una fuente tiene más). El historial de cada fuente se copia en la base de datos de Hubarr: la primera visita lee todo el periodo, después solo se piden las reproducciones posteriores a la más reciente (como mucho una vez por minuto), y cada fuente se lee entera una vez al día en segundo plano para descartar las reproducciones eliminadas en ella. El historial fusionado se conserva un minuto. Una fuente que no responde conserva su última copia; una que nunca ha respondido queda fuera hasta la siguiente lectura, la página la nombra, y sus reproducciones faltan mientras tanto. Los días y las horas siguen la zona horaria del servidor de Hubarr (`TZ`).

Emby y Jellyfin no guardan historial de reproducciones sin un plugin: alimentan las reproducciones en curso, no las estadísticas.

## Acceso

Cada pestaña solo usa las fuentes que la cuenta puede leer. Una cuenta con el nivel de acceso [**Personal**](./usuarios.md#niveles-de-acceso) en Plex, Emby o Jellyfin solo tiene su pestaña **Mi Plex**, **Mi Emby** o **Mi Jellyfin**, sea cual sea su acceso a Tracearr y Tautulli, que vigilan esos servidores; las demás pestañas la devuelven a la primera que puede abrir. **Usuarios** y los perfiles de usuario requieren acceso de **Escritura**: a Tracearr para los perfiles de Tracearr, a Plex, Emby o Jellyfin para el progreso de los usuarios de ese servidor; los enlaces a un perfil (estadísticas, resumen, comparación, detalles de una reproducción) solo aparecen con ese acceso. **Comparación** solo requiere leer Tracearr. **Mi BookOrbit** requiere al menos el nivel de acceso **Personal** en BookOrbit y una clave personal de BookOrbit guardada en el perfil. Del mismo modo, **Mi Audiobookshelf** requiere al menos el nivel de acceso **Personal** en Audiobookshelf y una clave personal de Audiobookshelf.

## Direcciones antiguas

Las antiguas páginas de cada servicio llevan a la pestaña correspondiente: `/tracearr…`, `/tautulli…`, `/plex…`, `/emby…`, `/jellyfin…` (incluidas `…/moi` y `…/suivi`), así que los marcadores siguen funcionando.
