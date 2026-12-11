# Administración de Radarr y Sonarr

Hubarr expone los ajustes de tus instancias de [Radarr](https://radarr.video) y [Sonarr](https://sonarr.tv): perfiles de calidad, indexadores, clientes de descarga, nomenclatura, copias de seguridad… Las mismas pantallas sirven para ambos servicios, con las particularidades de cada uno. Están reservadas a los administradores.

[Lidarr](lidarr.md#administracion) usa las mismas pantallas para sus perfiles de calidad, perfiles de metadatos y carpetas raíz, y también [Chaptarr](chaptarr.md#administracion), con perfiles por formato (libros, audiolibros) y carpetas raíz tipadas.

## Abrir los ajustes

Las páginas de configuración y de sistema de una instancia se abren desde **Ajustes → Servicios**, con el icono **Ajustes** (engranaje) de la instancia en la tarjeta de Radarr o Sonarr, o, para los administradores, desde el engranaje de la parte superior de las páginas de la instancia (Películas, Series, cola, historial…), que abre los ajustes de la instancia mostrada. Cada página conserva su dirección (`/medias/<slug>/radarr/qualite`…) y muestra un botón **Volver a los ajustes** (**Volver a** seguido del nombre de la instancia cuando se abre desde una página de la instancia: lleva de vuelta a esa página, incluso después de pasar de una página de ajustes a otra), y luego dos filas de pestañas: los grupos de abajo y, después, las páginas del grupo. En móvil, los grupos son las pestañas bajo el título, y al tocar un grupo se listan sus páginas. Las páginas de uso diario (comandos, calendario de Sonarr, importación de biblioteca, sugerencias, exclusiones) siguen en la navegación de la instancia: menú **Más** en un ordenador, pestaña **Servidor** en móvil. Las páginas se agrupan como en Radarr y Sonarr:

| Grupo          | Páginas                                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Actividad      | Comandos; Calendario (Sonarr)                                                                                              |
| Buscados       | Importación de biblioteca                                                                                                  |
| Descubrimiento | Sugerencias (Radarr), Exclusiones                                                                                          |
| Perfiles       | Calidad, Perfiles de retraso, Perfiles de release, Formatos personalizados, Filtros personalizados                         |
| Integraciones  | Indexadores, Clientes de descarga, Listas de importación, Notificaciones                                                   |
| General        | Etiquetas automáticas, Etiquetas, Renombrar (Radarr), Gestión de medios, Interfaz, Carpetas raíz, Rutas remotas, Metadatos |
| Sistema        | General (host), Tareas, Registros, Estadísticas, Analizar un título, Copias de seguridad, Actualizaciones                  |

Cada página conserva la dirección original: `/medias/<slug>/radarr/qualite`, `/medias/<slug>/sonarr/indexeurs`…

Cada página muestra su título y su recuento, con sus acciones a la derecha (bajo el título en móvil). Las listas (indexadores, perfiles, etiquetas, registros, tareas…) son tablas en una tarjeta redondeada en un ordenador; en móvil muestran un elemento por línea (nombre y acciones, luego los detalles), sin desplazamiento lateral, y una casilla **Seleccionar todo** sustituye a la cabecera de la tabla donde las filas se pueden marcar. La pestaña **Servidor** de una instancia muestra los contadores de la biblioteca como mosaicos, y luego sus páginas y comandos como tarjetas de filas.

## Indexadores, clientes, listas, notificaciones, metadatos

Estos elementos los describe la propia instancia: el formulario muestra los campos que Radarr o Sonarr declara para cada tipo.

1. **Añadir** abre el formulario; elige el **tipo** (Newznab, Torznab, qBittorrent, Discord…). El nombre viene rellenado con el tipo.
2. Rellena los campos. Las listas de categorías ofrecen las categorías estándar de Newznab; las listas libres se editan como etiquetas.
3. Las opciones de la familia aparecen encima de los campos: RSS, búsquedas y prioridad de un indexador; estado activado y prioridad de un cliente; perfil y carpeta raíz de una lista; **disparadores** de una notificación (los que admite el tipo).
4. **Probar** pide a la instancia que compruebe la configuración y muestra su respuesta; **Guardar** crea o actualiza el elemento.

Los consumidores de **metadatos** no se crean: se activan, desactivan o editan.

::: info Contraseñas y claves de API
Hubarr nunca muestra una contraseña ni una clave de API guardadas: el campo muestra `********`. Si no lo tocas, conserva el valor actual al guardar; escribe un valor nuevo para sustituirlo. Si cambias el destino del recurso (URL, host, puerto, implementación), vuelve a escribir la contraseña o la clave: Hubarr se niega a enviar la guardada a un destino nuevo. La propia clave de API de la instancia (página **General**) no se muestra ni se puede editar desde Hubarr.
:::

## Perfiles

- **Calidad**: perfiles (nombre, mejoras, idioma en Radarr, puntuaciones mínima y de límite de formatos personalizados, puntuación de cada formato, calidades permitidas ordenadas arrastrando o con flechas, límite entre las calidades permitidas) y **definiciones** (título, tamaños mínimo, preferido y máximo en GiB por hora, con el tamaño de una película de 60, 90 y 120 minutos), guardados juntos.
- **Perfiles de retraso**: protocolos, retrasos de Usenet y torrent, omisión; las etiquetas se eligen por nombre. El perfil predeterminado no se puede eliminar.
- **Perfiles de release**: términos que el título de la release debe contener (al menos uno) o no debe contener, escritos como etiquetas (se acepta `/regex/i`), el indexador afectado (cualquiera por defecto) y etiquetas (todas las series o películas si no hay etiqueta); un perfil se puede desactivar.
- **Formatos personalizados** y **etiquetas automáticas**: condiciones elegidas entre los tipos de la instancia (título de la release, tamaño, género…), con negación y obligatoria.
- **Filtros personalizados**: filtros de la interfaz de la instancia, condiciones en JSON.

## Configuración

- **Gestión de medios**: nomenclatura (formatos, sustitución de los dos puntos, estilo multiepisodio en Sonarr) con **Vista previa**, que calcula ejemplos a partir de los formatos que se están editando, antes de guardar; gestión de archivos (carpetas vacías, enlaces duros, archivos adicionales, propers, fecha de archivo, papelera de reciclaje, permisos).
- **Interfaz**: fechas, horas, tema, idiomas de la instancia.
- **General**: host, seguridad, proxy, registro, actualizaciones, copias de seguridad; los ajustes de indexadores, clientes y listas se muestran en solo lectura.
- **Carpetas raíz**, **rutas remotas** y **etiquetas** (con el número de elementos que usan cada etiqueta; una etiqueta en uso no se puede eliminar).

## Sistema

| Página                    | Contenido                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| Comandos                  | Comandos recientes, actualizados cada 5 s; cancelar un comando en cola o en ejecución               |
| Tareas                    | Tareas programadas, última y próxima ejecución; ejecutar ahora                                      |
| Registros                 | Archivos de registro, líneas recientes por página, filtro por nivel, búsqueda                       |
| Estadísticas              | Contadores de la biblioteca, discos, desglose por calidad, género, década o cadena                  |
| Analizar un título        | El análisis que hace la instancia de un nombre de release y la película o serie correspondiente     |
| Copias de seguridad       | Creación seguida hasta el final, restauración (la instancia se reinicia), eliminación               |
| Actualizaciones           | Versiones instalada y disponibles; en un contenedor, las actualizaciones pasan por la imagen Docker |
| Importación de biblioteca | Análisis de una carpeta, búsqueda automática de cada subcarpeta, importación de las filas marcadas  |
| Sugerencias (Radarr)      | Películas sugeridas por las listas de importación, añadir con un clic                               |
| Renombrar (Radarr)        | Propuestas de renombrado de una película y renombrado                                               |
| Calendario (Sonarr)       | Episodios de los próximos 30 días                                                                   |

Los archivos de registro y las copias de seguridad no se pueden descargar desde Hubarr.

## Solución de problemas

- **"Unable to reach Radarr/Sonarr"**: la instancia está detenida o no es accesible desde el contenedor de Hubarr (consulta [Conectar Radarr](./radarr.md)).
- **Guardado rechazado**: el mensaje de la instancia se muestra tal cual (campo que falta, conexión fallida…).
- **Prueba fallida**: la respuesta de la instancia indica el campo erróneo; corrígelo y vuelve a probar antes de guardar.
