# Conectar Lidarr

Hubarr controla una o varias instancias de [Lidarr](https://lidarr.audio) (v2 o posterior, API v1) en una página **Música**: biblioteca de artistas, páginas de artista y de álbum, búsqueda y adición de artistas, releases de álbumes y cola de descargas.

## Añadir la instancia

1. En Lidarr, copia la **clave de API** (_Settings → General → Security_).
2. En Hubarr, abre **Ajustes → Servicios → Lidarr** y haz clic en **Añadir una instancia**.
3. Introduce un **nombre** ("Música", "Lidarr"…), la **URL** tal como la alcanza Hubarr (por ejemplo `http://lidarr:8686` cuando ambos contenedores comparten una red Docker) y la clave de API.
4. **Probar** comprueba la conexión; guarda.

El identificador de URL de la instancia (slug) aparece en las direcciones: `/medias/<slug>/musique`. Con varias instancias, cada una tiene su propia línea bajo **Música** en el menú lateral, con su cuadrado de color. Como en Radarr y Sonarr, el acceso se concede por instancia en **Ajustes → Usuarios**: acceso de lectura para explorar, acceso de escritura para monitorizar, buscar, añadir o eliminar. En móvil, **Música** está en la página **Más**.

::: tip Acceso de red
Hubarr llama a Lidarr desde su propio contenedor: `localhost` designa al propio Hubarr. Usa el nombre del servicio Docker o la dirección de la máquina host.
:::

## Biblioteca

La cabecera de la página **Música** muestra el nombre de la instancia, el número de artistas, el tamaño de la biblioteca y si la instancia responde; con varias instancias, el selector junto a **Música** cambia de instancia en la misma página.

- **Filtros** (todos, monitorizados, no monitorizados, pistas faltantes, completos) como chips en forma de píldora con recuentos, junto al campo de búsqueda en ordenador.
- **Busca** por nombre de artista, desambiguación o género (sin tener en cuenta los acentos), y **ordena** por nombre, fecha de adición, tamaño, número de álbumes o número de pistas. Los criterios se guardan en la dirección de la página.
- **Pósteres cuadrados**: bajo cada póster, el punto de estado y las pistas presentes sobre las esperadas (completo, parcial, faltante, no monitorizado), y el número de álbumes; la barra muestra el progreso de las pistas. El **marcador** monitoriza o deja de monitorizar al artista sin abrirlo.
- **Añadir un artista** (botón en ordenador, botón flotante **+** en móvil): busca en el servidor de metadatos de Lidarr por nombre (dos letras como mínimo). Un artista que ya está en la biblioteca abre su página; otro abre el formulario: carpeta raíz, perfil de calidad, perfil de metadatos, álbumes que monitorizar (todos, futuros, faltantes, existentes, el último, el primero o ninguno) y **Buscar los álbumes faltantes**. La página del nuevo artista se abre una vez añadido.

## Página de artista

Al hacer clic en un artista se abre su página, en `/medias/<slug>/musique/<id>`: póster cuadrado, imagen de fondo, estado de las pistas, tipo, estado, número de álbumes, tamaño, géneros y enlaces (MusicBrainz, Discogs…), y después las acciones: **Buscar los álbumes monitorizados**, **Monitorizar**, **Actualizar y analizar** y **Eliminar el artista** (con o sin sus archivos, y opcionalmente añadido a la lista de exclusión de importación). En móvil, una barra fija en la parte inferior lleva estas acciones.

A continuación viene la biografía y después los álbumes agrupados por tipo (**Álbumes**, **EP**, **Sencillos**…), del más reciente al más antiguo: portada, año, pistas presentes y estado. Cada álbum es una línea en una tarjeta redondeada; puede monitorizarse o buscarse desde su línea, y al hacer clic en él se abre su página.

## Página de álbum

La página del álbum (`/medias/<slug>/musique/albums/<id>`) muestra la portada, el artista (enlace a su página, también en la ruta de navegación), la fecha de publicación, el tipo, la duración y el tamaño, y después **Buscar este álbum** y **Monitorizar**. Siguen las pistas, por disco en una edición de varios discos: número, título, duración y la calidad del archivo presente (**FLAC**, **MP3-320**…) o **Faltante**.

## Lanzamientos y cola

- **Lanzamientos** (`/medias/<slug>/musique/sorties`): álbumes monitorizados publicados en los últimos 14 días o previstos en los próximos 90, en dos bloques (**Próximamente** y después **Recientes**) con su recuento, un álbum por línea (portada, título y estado, después artista, tipo y fecha). Un álbum abre su página.
- **Cola** (`/medias/<slug>/musique/file-attente`): álbumes en descarga o en importación, con progreso, tiempo restante, cliente, calidad y los mensajes de Lidarr, leídos de nuevo cada 10 segundos, un álbum por línea en una tarjeta redondeada. Un álbum abre su página; la papelera elimina la descarga, opcionalmente del cliente y añadiendo la release a la lista de bloqueo.

## Administración

Los administradores gestionan parte de los ajustes de la instancia desde Hubarr, con las mismas pantallas que la [administración de Radarr y Sonarr](administracion-arr.md). Se abren desde **Ajustes → Servicios → Lidarr**, con el icono **Ajustes** (engranaje) de la instancia, o desde el engranaje de la parte superior de la página **Música**, cuyo botón **Volver a** lleva entonces de vuelta a la página.

- **Perfiles → Calidad**: perfiles de calidad (calidades permitidas, límite, mejoras, puntuaciones de formatos personalizados) y definiciones de calidad (límites de tamaño por calidad).
- **Perfiles → Perfiles de metadatos**: los tipos de álbum (Album, EP, Single…), tipos secundarios (Studio, Live, Compilation…) y estados de publicación (Official, Bootleg…) que Lidarr conserva para un artista. Añade un perfil (a partir de la plantilla que proporciona Lidarr), marca los tipos, edítalo o elimínalo.
- **General → Carpetas raíz**: las carpetas en las que Lidarr guarda la música. Una carpeta raíz de Lidarr tiene un **nombre** (la última carpeta de la ruta por defecto) y el **perfil de calidad** y el **perfil de metadatos** que se asignan a los artistas que recibe; Hubarr propone el perfil de calidad por defecto y el primer perfil de metadatos.

Los demás ajustes de Lidarr (indexadores, clientes de descarga, nomenclatura, copias de seguridad…) se quedan en la propia interfaz de Lidarr.

## En otras partes de Hubarr

- **[Calendario](./calendario.md)**: publicaciones de álbumes de todas las instancias de Lidarr, con el filtro **Álbumes**; un álbum abre su página.
- **[Descargas bloqueadas](./descargas-bloqueadas.md)**: un elemento de la cola de Lidarr con una advertencia durante la descarga aparece en **Pendiente** (artista · álbum), con **Eliminar, añadir a la lista de bloqueo y buscar**.
- **[Archivos huérfanos](./archivos-huerfanos.md#musica-lidarr)**: se recorren las carpetas raíz de Lidarr en busca de archivos de audio que ningún artista sigue; los que Lidarr identifica pueden importarse.
- **[Importación automática](./importacion-automatica.md#musica-lidarr)**: una descarga que Lidarr no ha importado se importa cuando Lidarr identifica sus pistas, a partir del álbum que se capturó.

## Solución de problemas

- **"No se puede contactar con Lidarr"**: la URL no es accesible desde el contenedor de Hubarr, o Lidarr está detenido. El aviso de la página indica la causa.
- **Sin póster**: Hubarr muestra las imágenes que Lidarr guarda en su caché (_MediaCover_); un artista recién añadido obtiene sus imágenes cuando Lidarr lo ha actualizado.
- **Biblioteca grande**: la lista se guarda en caché y se actualiza en segundo plano; un cambio hecho en Hubarr aparece de inmediato, un cambio hecho en Lidarr en menos de un minuto.
