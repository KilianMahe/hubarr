# Conectar Tracearr

[Tracearr](https://github.com/connorgallopo/Tracearr) sigue la actividad de tus servidores Plex, Jellyfin o Emby. Hubarr fusiona sus reproducciones en curso y su historial en la página [Actividad](./actividad.md), con los de las demás fuentes, y añade sus usuarios, sus perfiles y su comparativa. La página está abierta a todo usuario de Hubarr que pueda leer Tracearr; los usuarios y sus perfiles necesitan acceso de **Escritura** a Tracearr, y una cuenta con el nivel **Personal** en un servidor multimedia no tiene acceso a Tracearr (consulta [Actividad](./actividad.md#acceso)).

## Configurar el servicio

1. En Tracearr, crea una **clave de API pública** (empieza por `trr_pub_`).
2. En Hubarr, abre **Ajustes → Servicios → Tracearr**, introduce la **URL** (por ejemplo `http://tracearr:3000`) y la clave.
3. **Probar** comprueba la conexión; guarda.

## En la página Actividad

Tracearr alimenta las pestañas fusionadas de la página [Actividad](./actividad.md) (resumen, en reproducción, estadísticas, historial) y es la fuente más completa: cuando ve una reproducción, sus detalles prevalecen (reproductor, calidad, modo de reproducción, tasa de bits). Además aporta:

- **Detener una reproducción**: en una reproducción que Tracearr ve, las cuentas autorizadas a escribir en Tracearr tienen **Detener la reproducción** en los detalles de la reproducción; tras confirmar, Tracearr pone fin a la reproducción y puede mostrar al espectador un mensaje opcional (hasta 200 caracteres).
- **Alertas**: la pestaña Resumen muestra el número de alertas de Tracearr de los últimos 7 días.
- Pestaña **Usuarios**: una tarjeta por usuario de Tracearr (iniciales, servidor, reproducciones, última actividad, puntuación de confianza como barra de color), los activos más recientemente primero, con una búsqueda por nombre a partir de seis usuarios. Al tocar una tarjeta se abre su **perfil** (`/activite/utilisateurs/tracearr/…`): reproducciones, horas vistas, películas y episodios, última actividad, plataformas, títulos más vistos y sus 50 últimas reproducciones. La API pública de Tracearr no tiene historial por usuario, así que estas cifras cubren las 500 últimas reproducciones del servidor (el perfil lo indica cuando el historial es más largo). La dirección del perfil es un token de Hubarr, renovado en cada reinicio: el id de Tracearr del usuario nunca se envía al navegador.

### Comparativa

La pestaña **Comparación** clasifica a los usuarios en **7 días**, **30 días**, **1 año** o **desde el principio**, por **reproducciones** o por **tiempo de visionado**: totales del periodo (reproducciones, tiempo de visionado, usuarios activos), y luego una línea por usuario con una barra proporcional al más activo, dividida por plataforma (las cinco más usadas, el resto en **Otros**), su parte del total, el tiempo de visionado (o las reproducciones), películas y episodios, y las cifras por plataforma. Un nombre abre el perfil del usuario. La API pública de Tracearr no tiene totales por usuario, así que Hubarr los calcula a partir de su copia del historial de Tracearr (los últimos 365 días, guardada en su base de datos y actualizada con las nuevas reproducciones como máximo una vez por minuto, consulta [Actividad](./actividad.md)); la página lo indica cuando la copia se detiene antes del inicio del periodo. **Desde el principio** va más atrás que la copia: Hubarr lee el historial desde Tracearr, hasta las 5000 últimas reproducciones, y conserva el resultado 10 minutos.

Hubarr usa la API v2 de Tracearr cuando está disponible y recurre a la v1 en caso contrario.

## Vistos

Hubarr puede marcar las películas y los episodios que has visto, según los registra Tracearr. Plex, Emby y Jellyfin pueden alimentar las mismas marcas cuando tu cuenta está vinculada a ellos (consulta [Plex](./plex.md#vistos)); con varias fuentes, un título visto en cualquiera de ellas cuenta como visto.

1. Un administrador vincula tu cuenta de Hubarr a tu cuenta de Tracearr: **Ajustes → Usuarios**, **Editar**, **Cuenta de Tracearr** (consulta [Usuarios](./usuarios.md#cuenta-de-tracearr)). Tu **Perfil** (menú bajo tu avatar) muestra la cuenta vinculada en su tarjeta **Tracearr**, que solo aparece cuando Tracearr está configurado.
2. Hubarr importa tus reproducciones en segundo plano (la tarjeta muestra «Importando reproducciones…», luego la fecha de la última sincronización y el número de reproducciones), y después las actualiza cada 15 minutos.
3. A partir de ahí:
   - una insignia **Vista** marca las películas que has visto, en su página y en la biblioteca de Radarr (tarjetas y lista);
   - las series muestran el número de episodios vistos, por ejemplo **3/10 vistos**, en su página y en la biblioteca de Sonarr; cada temporada muestra su recuento y cada episodio visto se marca como **Visto**;
   - en el [calendario](./calendario.md#mes-y-lista-de-dias), los estrenos que ya has visto aparecen atenuados, con una marca de verificación;
   - en el panel, **Tendencias de la semana** y **Añadidos recientemente a tu biblioteca** llevan las mismas insignias (para una serie en tendencia, el número de episodios vistos);
   - Descubrir muestra una fila **Recomendado para ti**, a partir de tus últimas reproducciones (consulta [Descubrir](./descubrir.md#inicio-y-busqueda)).

Solo cuentan las reproducciones que Tracearr considera completas. Los especiales quedan fuera del recuento de una serie. Una cuenta de Tracearr solo puede vincularse a una cuenta de Hubarr, así que nadie ve lo que otra persona ve; elegir **Ninguna** la desvincula y olvida las reproducciones importadas.

Los administradores tienen un botón **Resincronizar** en la tarjeta, que vuelve a importar todo el historial de las cuentas vinculadas (útil tras un cambio de biblioteca en Tracearr).

Esta función necesita la **API v2** de Tracearr: solo su historial lleva los ids de TMDB de las películas y filtra las reproducciones por usuario. Con un Tracearr más antiguo, la tarjeta lo indica. Las películas se emparejan por id de TMDB, las series por id de TVDB (el de Sonarr) o id de TMDB. Las reproducciones se guardan en la base de datos de Hubarr (tabla `tracearr_watch`); el id de Tracearr de tu cuenta nunca se envía al navegador.

## Fuente de actividad

Si Tautulli y Tracearr están configurados, **Ajustes → Visualización → Fuente de actividad** elige el que alimenta el widget de actividad; un servicio no disponible cede su lugar al otro.
