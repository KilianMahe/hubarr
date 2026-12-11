# Conectar Prowlarr

Hubarr controla [Prowlarr](https://prowlarr.com) (API v1): indexadores, búsqueda en todos los indexadores, aplicaciones sincronizadas, ajustes y sistema. Estas pantallas son para los administradores.

## Configurar el servicio

1. En Prowlarr, copia la **clave de API** (_Settings → General → Security_).
2. En Hubarr, abre **Ajustes → Servicios → Prowlarr**, introduce la **URL** tal como Hubarr la alcanza (por ejemplo `http://prowlarr:9696`) y la clave de API.
3. **Probar** comprueba la conexión; guarda.

::: tip Acceso de red
Hubarr llama a Prowlarr desde su propio contenedor: `localhost` es el propio Hubarr. Usa el nombre del servicio Docker o la dirección del host.
:::

## Indexadores

Las páginas de Prowlarr son cuatro pestañas: **Indexadores**, **Búsqueda**, **Historial** y **Aplicaciones**.

La página **Indexadores** muestra los recuentos bajo su título (indexadores, activados, aplicaciones sincronizadas) y **Buscar**, **Probar todos**, **Sincronizar aplicaciones** y **Añadir** a la derecha (en un menú **⋯** en el móvil). Cada problema señalado por Prowlarr es un aviso coloreado con **Ver los registros** (administradores) y **Probar**. La tabla de indexadores muestra el nombre con su privacidad y su definición, el protocolo, las capacidades (insignias **RSS**, **Búsqueda**), la prioridad, las consultas, las capturas, los fallos (en rojo por encima de cero) y un punto de estado; los indexadores desactivados aparecen atenuados. Un campo **Filtrar** reduce la lista a los indexadores activados, desactivados, torrent o usenet. En el móvil, cada indexador es una tarjeta con sus insignias de protocolo y privacidad (público en verde, semiprivado en naranja, privado en rojo), su estado, sus contadores, un interruptor y los botones **Editar**, **Probar** y **Eliminar**; **Añadir** es el botón redondo encima del dock.

- **Añadir**: elige una definición del catálogo (búsqueda sin distinguir acentos, filtros por protocolo, privacidad, idioma y categoría) y rellena el nombre, el perfil de aplicación, la prioridad, la redirección, las etiquetas (**Nueva** crea una al vuelo) y los campos propios del indexador. **Probar** antes de añadir. En el móvil el formulario ocupa toda la pantalla, con **Probar**, **Cancelar** y **Guardar** fijos abajo.
- **Fila de indexador**: el menú **⋯** lo edita, lo prueba, lo activa o desactiva, o lo elimina (un interruptor y botones en las tarjetas del móvil). El nombre abre sus **detalles**: descripción, capacidades de búsqueda, categorías e historial reciente.
- **Probar todos**: se prueba cada indexador activado; los que fallan se nombran con su motivo.
- **Sincronizar aplicaciones**: envía los indexadores a Radarr, Sonarr… y sigue el comando hasta que termina.
- **Selección**: marca indexadores para activarlos, desactivarlos, cambiar su perfil, su prioridad o sus etiquetas, o eliminarlos de una vez.

Las contraseñas y claves de los indexadores nunca se envían al navegador: un campo secreto muestra `********` y conserva su valor salvo que lo cambies. Si cambias la dirección o el tipo del indexador, vuelve a introducir el secreto: Hubarr no enviará el guardado a un destino nuevo.

## Búsqueda

La pestaña **Búsqueda** consulta todos los indexadores activados (o solo uno) a partir de dos caracteres. Los resultados (título, indexador, tamaño, seeds, antigüedad) se ordenan por columna; el título enlaza con la página del indexador cuando este la proporciona. **Capturar** envía la release al cliente de descarga del indexador.

Buscar requiere acceso de **Escritura** a Prowlarr: con **Lectura**, la pestaña y el botón **Buscar** se ocultan, y la dirección de búsqueda lleva de vuelta a los indexadores.

## Aplicaciones

La pestaña **Aplicaciones** muestra un mosaico por cada aplicación con la que Prowlarr sincroniza sus indexadores (Radarr, Sonarr…) y después los perfiles de sincronización, en solo lectura (una tabla en un ordenador, un perfil por línea en el móvil). Los administradores los gestionan con **Gestionar**, que abre los ajustes de Prowlarr descritos más abajo.

## Ajustes y sistema

Estas páginas se abren desde **Ajustes → Servicios → Prowlarr**, botón **Ajustes** (pestañas de grupo y después pestañas de página); un botón **Volver a los ajustes** lleva de vuelta. Los ajustes contienen:

| Página               | Contenido                                                                         |
| -------------------- | --------------------------------------------------------------------------------- |
| Aplicaciones         | Aplicaciones sincronizadas (nivel de sincronización) y perfiles de sincronización |
| Clientes de descarga | Clientes que Prowlarr usa para sus propias capturas                               |
| Notificaciones       | Notificaciones (captura, estado, actualización)                                   |
| Etiquetas            | Etiquetas y su uso; una etiqueta en uso no se puede eliminar                      |
| General              | Host, seguridad, proxy, registro (la clave de API no se muestra)                  |
| Interfaz             | Formatos de fecha y hora, tema, idioma de la interfaz de Prowlarr                 |

El grupo **Sistema** muestra el estado, las tareas programadas (ejecución bajo demanda), las copias de seguridad (crear, eliminar), las actualizaciones (en un contenedor, actualiza la imagen) y los registros (nivel, búsqueda); en el móvil, tareas, copias de seguridad, etiquetas y registros listan un elemento por línea. La pestaña **Historial** lista las consultas, el RSS y las capturas, paginados o desde una fecha (una línea por evento en el móvil).

## Solución de problemas

- **«Prowlarr no responde»**: la URL es inaccesible desde el contenedor de Hubarr, o Prowlarr está detenido. **Reintentar** vuelve a comprobarlo.
- **Adición rechazada**: el mensaje de Prowlarr se muestra tal cual (dirección no válida, credenciales rechazadas…).
- **Búsqueda demasiado larga**: Prowlarr consulta cada indexador en directo; pasados 90 segundos, Hubarr abandona y lo indica.
