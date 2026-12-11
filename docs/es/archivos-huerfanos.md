# Archivos huérfanos

Con el tiempo, las carpetas multimedia acumulan archivos que ya no usa ninguna aplicación: un vídeo que Radarr o Sonarr nunca importó, una versión antigua que quedó atrás, un subtítulo cuyo vídeo ya no existe, una carpeta de temporada vacía. La página **Archivos huérfanos** (`/fichiers-orphelins`, administradores) los lista, ordenados por tamaño.

La página es la pestaña **Archivos huérfanos** de la página **Mantenimiento**, al final de la sección **Biblioteca** del menú lateral (en móvil: **Más › Biblioteca › Mantenimiento**), para los administradores con Radarr o Sonarr. La otra pestaña es [Sugerencias de limpieza](./limpieza.md).

## Cómo los encuentra Hubarr

Todo pasa por las API; no hay nada que montar en el contenedor de Hubarr.

- **Carpetas**: Hubarr recorre cada carpeta raíz de todas las instancias de Radarr y Sonarr con su explorador de carpetas (una petición por carpeta, unas pocas a la vez), hasta `Series/Season/Subs`. Radarr y Sonarr ya omiten las carpetas del sistema (`@eaDir`, `$RECYCLE.BIN`, `lost+found`…). Los archivos ocultos (`.xxx`), `Thumbs.db` y `desktop.ini` se ignoran.
- **Archivos seguidos**: el archivo de película de cada película de Radarr y los archivos de episodio de cada serie de Sonarr.
- **Servidores multimedia**: los archivos de las bibliotecas de películas y series de Plex, Emby y Jellyfin, cuando están configurados.

Hubarr solo ve lo que ve el contenedor de Radarr o Sonarr.

## Qué se muestra

| Tipo                                | Significado                                                                                                                                                                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sin seguimiento**                 | Un vídeo que Radarr o Sonarr no sigue. Una carpeta de la carpeta raíz que no corresponde a ninguna película ni serie se muestra una sola vez, con sus archivos. La página indica si el servidor multimedia conoce el vídeo. |
| **Ausente del servidor multimedia** | Un vídeo que Radarr o Sonarr sigue, pero que un servidor multimedia que cubre su carpeta no tiene: hay que escanear la biblioteca.                                                                                          |
| **Extra suelto**                    | Un subtítulo sin vídeo del mismo nombre, o una imagen o un `.nfo` en una carpeta de película o serie sin vídeo.                                                                                                             |
| **Archivo inesperado**              | Cualquier otro archivo: texto, archivo comprimido, resto de una descarga…                                                                                                                                                   |
| **Carpeta vacía**                   | Una subcarpeta sin archivos (la carpeta de una película que falta no se muestra).                                                                                                                                           |

No se muestran: los subtítulos de un vídeo (mismo comienzo de nombre, o en una carpeta `Subs`), las imágenes y `.nfo` de una carpeta con vídeo, y los extras de Plex (carpetas `Trailers`, `Featurettes`, `Behind The Scenes`…, o nombres que terminan en `-trailer`, `-featurette`…).

## Música (Lidarr)

También se recorren las carpetas raíz de todas las instancias de [Lidarr](./lidarr.md), hasta `Artist/Album/CD1`, con los mismos tipos:

- **Sin seguimiento**: un archivo de audio (FLAC, MP3, AAC, ALAC, Opus, Ogg, WAV…) que no es una de las pistas que Lidarr sigue para el artista, o una carpeta que no corresponde a ningún artista.
- **Extra suelto**: letras (`.lrc`) sin pista del mismo nombre, o una portada, un `.cue`, un `.log`, una lista de reproducción o un `.nfo` en una carpeta de artista sin pistas.
- **Archivo inesperado** y **Carpeta vacía**, igual que para los vídeos. Los vídeos en una carpeta de música son archivos inesperados.

La música no se compara con los servidores multimedia, así que una pista nunca está **Ausente del servidor multimedia**. **Importar…** en una pista no seguida abre la importación manual de Lidarr, limitada a los archivos de la entrada: solo se pueden marcar las pistas que Lidarr identifica por sí mismo (artista, álbum y pistas, sin rechazo), y la correspondencia no se puede cambiar. Lidarr las vuelve a comprobar al importar y las mueve a su biblioteca; una pista que no identifica se deja para su propia importación manual.

## Libros (Chaptarr)

También se recorren las carpetas raíz de [Chaptarr](./chaptarr.md), hasta `Author/Book`, con los mismos tipos. Un autor seguido en ambos formatos tiene una carpeta bajo la raíz de libros y otra bajo la raíz de audiolibros: ambas pertenecen al autor.

- **Sin seguimiento**: un libro electrónico (EPUB, MOBI, AZW3, PDF, CBZ…) o un archivo de audio (M4B, MP3…) que no es uno de los archivos que Chaptarr sigue para el autor, o una carpeta que no corresponde a ningún autor.
- **Extra suelto**: una portada, un `metadata.opf`, un `.cue` o una lista de reproducción en una carpeta de autor sin libros.
- **Archivo inesperado** y **Carpeta vacía**, igual que para los vídeos.

Las bibliotecas de Calibre no se recorren: Calibre guarda allí sus propios archivos. Los libros no se comparan con los servidores multimedia. **Importar…** en un libro no seguido abre la importación manual de Chaptarr, limitada a los archivos de la entrada: solo se pueden marcar los libros que Chaptarr identifica por sí mismo (autor, libro y edición, sin rechazo), y la correspondencia no se puede cambiar. Chaptarr los vuelve a comprobar al importar y los mueve a su biblioteca; un libro que no identifica se deja para su propia importación manual.

## Rutas vistas por el servidor multimedia

Plex, Emby o Jellyfin suelen ver los mismos archivos en otra ruta distinta de la de Radarr y Sonarr (`/data/movies` y `/movies`, por ejemplo), porque sus contenedores montan las carpetas de otra forma. En **Ajustes › Automatización › Archivos huérfanos**, una **correspondencia de rutas** indica, para un servidor, el prefijo que ve él y el prefijo que ven Radarr/Sonarr.

Sin una correspondencia definida para un servidor, Hubarr **la detecta** a partir de los archivos que conocen ambos lados (misma carpeta y mismo nombre de archivo); las correspondencias detectadas se muestran en los ajustes, y un clic conserva una. Cuando ninguna biblioteca de un servidor se solapa con las carpetas raíz de Radarr y Sonarr, un aviso te pide definir la correspondencia; mientras tanto, no se sabe si los vídeos están en ese servidor.

## Cálculo

El cálculo se ejecuta en segundo plano como la tarea programada **Archivos huérfanos** (**Ajustes › Automatización › Tareas**, desactivada por defecto), o desde **Recalcular** en la página. En una biblioteca grande tarda unos minutos. El resultado se conserva hasta el siguiente cálculo. Una instancia de Radarr, Sonarr o Lidarr inaccesible, o Chaptarr, se omite y se nombra en un aviso; una carpeta que no se puede leer se omite y nunca se cuenta como vacía; un servidor multimedia inaccesible deja su columna como desconocida.

## La página

- Cabecera: cuándo se calculó el resultado y cuántas carpetas se escanearon, **Recalcular** y un botón hacia los ajustes.
- Indicadores: espacio ocupado, multimedia no seguido, vídeos ausentes del servidor multimedia, y extras, otros archivos y carpetas vacías (los tres últimos filtran la lista). El filtro **Todo / Películas / Series / Música / Libros** elige Radarr, Sonarr, Lidarr o Chaptarr (**Música** y **Libros** cuando el último cálculo encontró entradas de Lidarr o Chaptarr). **Ocultar sin seguimiento** y **Ocultar carpetas vacías**, activados por defecto, sacan esas entradas de la lista y de los totales (el navegador recuerda la elección; el indicador de vídeos no seguidos mantiene su recuento y vuelve a mostrarlos). La lista muestra 50 entradas por página.
- Una línea por entrada: su ruta desde la carpeta raíz, la instancia, la película o serie cuya carpeta la contiene, el número de archivos de una carpeta, su fecha de modificación, su presencia en el servidor multimedia, su tipo y su tamaño.

## Acciones

Desde el menú de una línea:

- **Copiar ruta**: copia la ruta completa, tal como la ven Radarr o Sonarr.
- **Importar…** (vídeos no seguidos, y pistas o libros, ver [Música](#musica-lidarr) y [Libros](#libros-chaptarr)): abre la importación manual de Radarr o Sonarr, limitada a los archivos de la entrada; elige la película, o la serie y los episodios, e importa. Radarr o Sonarr mueven el archivo a su biblioteca.
- **Actualizar el servidor multimedia** (vídeos ausentes de él): pide a Plex, Emby o Jellyfin que escanee la carpeta de la entrada.
- **Ignorar**: la entrada, y el contenido de una carpeta, dejan de mostrarse. Las rutas ignoradas están en los ajustes, donde se pueden quitar.

**Hubarr no elimina estos archivos**: ninguna API de Radarr, Sonarr, Lidarr, Chaptarr, Plex, Emby o Jellyfin elimina un archivo arbitrario. Copia la ruta para eliminarlo a mano.

Cada acción queda registrada en el [registro de actividad](./ajustes.md#registro-de-actividad) (**Archivo huérfano ignorado**, **Servidor multimedia actualizado (archivo huérfano)**, **Archivo huérfano importado**), con la ruta y la instancia.
