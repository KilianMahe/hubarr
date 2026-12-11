# Importación automática

Radarr, Sonarr, Lidarr y Chaptarr a veces terminan una descarga sin importarla: "Unknown Movie", "Unknown Series", "Unable to parse", "Found matching movie via grab history, but release was matched by ID"… La descarga espera entonces en la cola hasta que alguien abre la importación manual. Hubarr puede encontrar estas descargas e importarlas por sí mismo, cuando la coincidencia es segura.

## Configurarla

Todo se configura en **Ajustes › Automatización › Tareas**, en la tarea **Importación automática de Radarr, Sonarr, Lidarr y Chaptarr** (administradores):

- **Activada** activa la importación automática en su conjunto, y **Frecuencia** fija cada cuánto se ejecuta (cada hora por defecto);
- **Instancias tratadas** lista todas las instancias activadas de Radarr, Sonarr y Lidarr, y Chaptarr cuando está configurado: marca las que quieras gestionar. Ninguna está marcada por defecto.

Cuando la tarea está activada, Hubarr se ejecuta en las instancias marcadas con la frecuencia elegida, y también poco después de que una descarga se quede atascada en la importación en una de sus colas (detectada por la comprobación de [descargas bloqueadas](./descargas-bloqueadas.md), cada 2 minutos; una vez por descarga, los intentos siguientes siguen a la tarea).

## Cómo se empareja un archivo

Para cada archivo de una descarga, Hubarr consulta varias fuentes y se queda con la primera respuesta:

1. la coincidencia del propio Radarr o Sonarr (vista previa de la importación manual);
2. aquello para lo que se capturó la release (historial de capturas);
3. el analizador de nombres de release de Radarr o Sonarr, sobre el nombre del archivo y luego sobre el nombre de la release;
4. el título exacto de una película o serie de la biblioteca, títulos alternativos incluidos (sin tener en cuenta acentos, mayúsculas ni puntuación); una película también debe coincidir en el **año**.

En Sonarr, los episodios vienen de la vista previa, o si no del analizador (temporada y episodio, numeración absoluta o fecha de emisión), emparejados con los episodios de la serie; una descarga de un solo archivo puede recurrir a los episodios de la captura.

Un archivo **se deja de lado** cuando:

- dos fuentes apuntan a películas, series o episodios distintos;
- el año de la release difiere del año de la película;
- es una muestra (sample);
- una descarga de película contiene varios archivos de vídeo;
- Radarr o Sonarr lo seguirían rechazando una vez emparejado ("Not an upgrade for existing movie file(s)"…): Hubarr comprueba cada archivo con la aplicación antes de importar.

## Música (Lidarr)

Para [Lidarr](./lidarr.md), la regla es más estricta, sin analizador ni emparejamiento por título: un archivo solo se importa cuando

- el propio Lidarr lo identifica en su vista previa de importación manual: artista, álbum, edición del álbum y pistas, **sin ningún rechazo** (Hubarr nunca anula un rechazo de Lidarr como "Album match is not close enough");
- y ese álbum es aquel para el que se **capturó** la release (historial de capturas).

Si no, el archivo se deja de lado: **Ninguna coincidencia segura** (no identificado), **Álbum encontrado, pistas no identificadas**, **Rechazada por la aplicación**, **Los indicios no coinciden** (un álbum distinto del capturado) o **Ninguna captura con la que comparar el álbum**. Justo antes de importar, Hubarr vuelve a leer la vista previa de Lidarr: un archivo cuya identificación haya cambiado entretanto, o que Lidarr rechace ahora, no se importa. La importación usa la identificación de Lidarr tal cual (comando `ManualImport`).

## Libros (Chaptarr)

Para [Chaptarr](./chaptarr.md), la regla es la misma que para Lidarr: un archivo solo se importa cuando

- el propio Chaptarr lo identifica en su vista previa de importación manual: autor, libro y edición, **sin ningún rechazo** (Hubarr nunca anula un rechazo de Chaptarr);
- y ese libro es aquel para el que se **capturó** la release (historial de capturas).

Si no, el archivo se deja de lado: **Ninguna coincidencia segura** (no identificado), **Libro encontrado, edición no identificada**, **Rechazada por la aplicación**, **Los indicios no coinciden** (un libro distinto del capturado) o **Ninguna captura con la que comparar el álbum o el libro**. Justo antes de importar, Hubarr vuelve a leer la vista previa de Chaptarr: un archivo cuyo libro haya cambiado entretanto, o que Chaptarr rechace ahora, no se importa. La importación usa la identificación de Chaptarr tal cual (comando `ManualImport`).

## Comando de importación

La importación en sí se hace igual que la importación manual de la cola (comando `ManualImport`; Radarr o Sonarr eligen entre copia, enlace duro o movimiento).

## Vista previa y ejecución inmediata

Cada línea de **Instancias tratadas** muestra el servicio de la instancia y su última ejecución (descargas importadas), y un botón **Vista previa**. La vista previa se abre en una ventana, sin salir de los ajustes: cada descarga atascada en la importación, con, para cada archivo, la película o la serie y los episodios elegidos y de dónde viene la coincidencia, o por qué se omite el archivo. Nada cambia hasta que haces clic en **Ejecutar ahora**, que se ejecuta en esa instancia (aunque no esté marcada) y luego muestra lo que se ha importado; **Actualizar** vuelve a leer la cola.

## Registro de actividad y notificaciones

Cada importación se anota en el [registro de actividad](./ajustes.md#registro-de-actividad) como una acción de **Hubarr (automático)**, con la instancia, la release y las fuentes utilizadas; **Ejecutar ahora** se anota con el nombre del administrador. Con las [notificaciones](./notificaciones.md) configuradas, cada importación envía una notificación **Acción automática** que abre **Ajustes › Automatización › Tareas**.
