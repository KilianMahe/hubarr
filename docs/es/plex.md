# Conectar Plex

Hubarr habla directamente con tu [Plex Media Server](https://www.plex.tv): sus reproducciones en curso y su historial de reproducción alimentan la página [Actividad](./actividad.md), combinados con las demás fuentes, y las páginas de películas y series reciben un enlace **Abrir en Plex**. Plex por sí solo basta para lo que se está reproduciendo ahora y para las estadísticas sacadas de su historial; Tautulli o Tracearr añaden lo que le falta al historial (plataformas, modo de reproducción, reproducciones simultáneas).

## En la página Actividad

Plex alimenta las pestañas combinadas de la página [Actividad](./actividad.md) (resumen, en reproducción, estadísticas, historial), para cada cuenta que puede leer Plex. El nombre de su servidor es el que usa el filtro por servidor.

- **En reproducción**: las reproducciones de Plex, combinadas con las mismas reproducciones vistas por Tracearr o Tautulli, y después su fila **Añadidos recientemente** (las últimas 16 películas, episodios y temporadas, sin música ni fotos; haz clic en uno para abrir su vista rápida cuando Plex conoce su ficha de TMDB; se lee como mucho una vez por minuto) y sus **Bibliotecas** (número de elementos y, para las bibliotecas de series, de episodios; actualizado cada 5 minutos).

### Mi Plex

**Mi Plex** (`/activite/mon-plex`) muestra tu progreso de visionado, cuando tu cuenta de Hubarr está [vinculada a una cuenta de Plex](./usuarios.md#cuentas-de-plex) que tiene acceso al servidor: **Seguir viendo** (películas y episodios que has empezado, con una barra de progreso) y **A continuación** (los siguientes episodios de las series que estás viendo) en filas, y después **Series en pausa** en una cuadrícula (una fila desplazable en un teléfono): series que empezaste y no terminaste y que no están en ninguna de las dos filas (Plex mantiene una serie en **A continuación** mientras la ves, 16 semanas por defecto). Haz clic en una para abrir su vista rápida. Sin cuenta vinculada, un mensaje lo indica. Una cuenta con el nivel de acceso [**Personal**](./usuarios.md#niveles-de-acceso) solo tiene esta pestaña.

### Usuarios

En la pestaña **Usuarios** (cuentas con acceso de **Escritura** a Plex), una sección **Plex** muestra las reproducciones, el tiempo de visionado y los espectadores de los últimos 30 días, y después una tarjeta por usuario de Plex (el propietario y los usuarios con los que se comparte el servidor) con sus reproducciones y su tiempo de visionado en 30 días, su última actividad (su última reproducción en el historial) y la cuenta vinculada en Hubarr. La lista se mantiene ligera: el progreso de un usuario solo se lee cuando se abre su página. Una tarjeta abre la página del usuario (`/activite/utilisateurs/plex/…`), organizada como la tuya: las mismas cifras con sus títulos en curso y sus series en pausa, y después su **Seguir viendo**, **A continuación** y **Series en pausa**. La lista se actualiza como mucho cada 5 minutos, y la página de un usuario cada minuto.

### Qué aporta el historial

El historial de reproducción de Plex (películas y episodios; sin música) se lee para los últimos 365 días, hasta las últimas 5.000 reproducciones, y se copia en la base de datos de Hubarr: a partir de ahí, solo se leen las reproducciones nuevas, y el historial se lee completo una vez al día (consulta [Actividad](./actividad.md)). La duración de cada título se lee una sola vez, cuando se copia su reproducción, por lo que se sigue conociendo después de que el título salga de Plex. Plex no registra ni cuánto duró una reproducción, ni la plataforma, ni el modo de reproducción: el tiempo de visionado se estima a partir de la duración de cada título visto, y el inicio de una reproducción a partir de su final y de esa duración. Cuando Tracearr o Tautulli también vieron la reproducción, sus cifras prevalecen. Los días y las horas siguen la zona horaria del servidor de Hubarr (`TZ`).

### Cómo lee Hubarr el progreso de cada usuario

Plex solo da el progreso de la cuenta cuyo token se usa. Hubarr usa el token del servicio para el propietario y, para los usuarios con los que se comparte el servidor, el token que plex.tv da al propietario del servidor para cada uno de ellos (igual que Tautulli). Estos tokens se quedan en la memoria de Hubarr, se vuelven a leer cada 15 minutos y nunca llegan al navegador. Por eso el servicio debe configurarse con el token del **propietario**. Los usuarios gestionados de Plex Home sin cuenta de plex.tv no aparecen.

## Abrir en Plex

En la página de una película o serie (Radarr, Sonarr), un enlace **Plex** junto a IMDb y TMDB abre el título en la aplicación web de Plex (`app.plex.tv`), cuando está en una de tus bibliotecas de Plex. Hubarr empareja los títulos por su identificador de TMDB, TVDB o IMDb, a partir de un índice de tus bibliotecas de películas y series leído como mucho cada 15 minutos: un título recién añadido a Plex puede tardar unos minutos en tener su enlace. El enlace solo aparece para las cuentas autorizadas a leer Plex.

## Vistos

Las películas y episodios que has visto en Plex se marcan en todo Hubarr, como con [Tracearr](./tracearr.md#vistos), una vez que tu cuenta de Hubarr está [vinculada a una cuenta de Plex](./usuarios.md#cuentas-de-plex) que tiene acceso al servidor y tu cuenta puede abrir **Mi Plex** (acceso de **Lectura** o **Personal**):

- una insignia **Visto** en las películas, en su página y en la biblioteca de Radarr (tarjetas y lista);
- el número de episodios vistos en las series (por ejemplo **7/10 vistos**), en su página y en la biblioteca de Sonarr, por temporada, y una marca **Visto** en cada episodio;
- en el [calendario](./calendario.md#mes-y-lista-de-dias), los estrenos que ya has visto aparecen atenuados, con una marca de verificación;
- las mismas insignias en las filas del panel **Tendencias de la semana** y **Añadidos recientemente a tu biblioteca**.

Plex se lee con tu propio token para el servidor (el del propietario o el que plex.tv da para un uso compartido), así que solo son tus reproducciones. [Emby](./emby.md) y [Jellyfin](./jellyfin.md) funcionan igual con el usuario que un administrador ha vinculado a tu cuenta. Con varias fuentes (Tracearr, Plex, Emby, Jellyfin), un título visto en cualquiera de ellas cuenta como visto. Las películas se emparejan por id de TMDB y las series por id de TVDB o TMDB: un título que el servidor multimedia solo conoce por otro id no se marca. La lista de cada servidor se conserva 5 minutos por cuenta; un servidor que no responde se omite hasta la siguiente lectura, sin ocultar las demás fuentes. Hubarr solo lee este estado: nunca marca un título como visto o no visto en el servidor.

## Idiomas automáticos

La pista de audio y los subtítulos que un usuario elige en un episodio pueden trasladarse a los demás episodios de la serie, para cada usuario de Plex. Consulta [Idiomas automáticos](./idiomas-automaticos.md).

## Metadatos de los añadidos recientes

Un elemento añadido a Plex demasiado pronto, antes de que se publiquen sus metadatos, conserva un título "TBA", un resumen vacío o ninguna miniatura hasta que alguien lo actualiza a mano. La tarea programada **Metadatos de los añadidos recientes de Plex** (**Ajustes → Automatización → Tareas**, desactivada por defecto, cada día a medianoche una vez activada) actualiza los metadatos de cada película y cada episodio añadidos a Plex desde su última ejecución correcta: solo el episodio, no su temporada ni su serie, un elemento tras otro para no sobrecargar Plex. La primera ejecución cubre las últimas 24 horas, y una ejecución nunca retrocede más de 7 días. Cuando Plex no responde, la ejecución se muestra como fallida y la siguiente vuelve a empezar desde el mismo punto. La tarea trabaja en silencio: escribe en el registro del servidor y no envía ninguna notificación; **Ejecutar ahora** muestra el número de elementos actualizados.

## Episodios aún en TBA

Un episodio que sigue en "TBA" una vez pasados los 7 días que cubre la tarea anterior nunca vuelve a recogerse. La tarea programada **Episodios de Plex aún en TBA** (**Ajustes → Automatización → Tareas**, desactivada por defecto, cada lunes a las 03:00 una vez activada) recorre todos los episodios de las bibliotecas de series de Plex, sea cual sea su fecha de emisión, y actualiza los metadatos de cada uno cuyo título sigue siendo "TBA" o "TBD" (sin tener en cuenta mayúsculas ni espacios): solo el episodio, uno tras otro para no sobrecargar Plex. Los títulos por defecto de Plex ("Episode 5") no cuentan. La tarea trabaja en silencio: escribe en el registro del servidor y no envía ninguna notificación; **Ejecutar ahora** muestra el número de episodios actualizados.

## Configurar el servicio

### Con tu cuenta de Plex

1. En Hubarr, abre **Ajustes → Servicios → Plex** y haz clic en **Iniciar sesión con Plex**. Se abre una ventana de Plex: inicia sesión con la cuenta **propietaria** del servidor y autoriza a Hubarr.
2. Hubarr lista los servidores de los que es propietaria esta cuenta (se omiten los servidores que solo se comparten con ella: su token no da acceso ni al historial, ni a las reproducciones, ni a los usuarios). Elige el servidor y después una de sus direcciones: primero las locales y luego las remotas; el relay de Plex se señala, ya que limita el ancho de banda.
3. **Usar este servidor** rellena la URL y el token y ejecuta la prueba; guarda.

Hubarr solo conserva el token del servidor, nunca el de tu cuenta de Plex. Aparece en Plex en **Authorized Devices**: si quitas Hubarr de ahí, o si Plex rechaza el token, la página **Actividad** te pide que vuelvas a iniciar sesión con Plex desde los ajustes. Iniciar sesión en Hubarr con Plex nunca sustituye el token del servicio.

### A mano

1. Busca tu **token de Plex** (`X-Plex-Token`): en Plex Web, abre el menú de cualquier elemento, **Get Info → View XML**; la dirección de la página que se abre termina en `X-Plex-Token=…`. Usa el token del propietario del servidor: las actualizaciones de versión solo se notifican al propietario.
2. En Hubarr, abre **Ajustes → Servicios → Plex**, introduce la **URL** del servidor (por ejemplo `http://plex:32400`) y el token.
3. **Probar** comprueba la conexión; guarda.

Una vez configurado Plex, también puedes [importar sus usuarios y dejar que inicien sesión con Plex](./usuarios.md#cuentas-de-plex).

Plex forma parte de la [monitorización](./monitorizacion.md): estado, latencia, versión y la actualización que ofrece el servidor.

Los pósteres pasan por Hubarr y el token se queda en el servidor: tu navegador nunca contacta directamente con tu servidor Plex.
