# Conectar Bazarr

Hubarr controla [Bazarr](https://www.bazarr.media): subtítulos faltantes de películas y episodios, búsqueda y descarga en los proveedores, búsqueda automática, historial e insignias de subtítulos en las bibliotecas de Radarr y Sonarr. Estas pantallas son para administradores.

## Configurar el servicio

1. En Bazarr, copia la **clave de API** (_Settings → General → Security_).
2. En Hubarr, abre **Ajustes → Servicios → Bazarr**, introduce la **URL** (por ejemplo `http://bazarr:6767`) y la clave de API.
3. **Probar** comprueba la conexión; guarda.

## Páginas

- **Buscados**: películas y episodios sin subtítulos, proveedores activados y los elementos a los que les faltan más subtítulos, con **Búsqueda automática**.
- **Películas** y **Series**: toda la biblioteca de Bazarr, con búsqueda por título, filtros (completos, faltantes, sin seguimiento), idioma faltante y orden. Una película abre la **búsqueda de subtítulos**; una serie abre su lista de episodios.
- **Episodios de la serie**: temporada, episodio, título, idiomas de audio y estado; **Buscar** en un episodio sin subtítulos.
- **Historial**: subtítulos descargados para películas y episodios.

**Películas** y **Series** se parecen a la biblioteca de Radarr: campo de búsqueda, filtros como chips en forma de píldora, idioma y orden a la derecha, pósteres con su insignia de estado (dos columnas en móvil). Los episodios y el historial son tablas en una tarjeta redondeada en ordenador y una línea por elemento en móvil. La **búsqueda de subtítulos** ocupa toda la pantalla en móvil, un resultado por línea.

La **búsqueda de subtítulos** enumera los resultados de los proveedores (idioma, para personas con discapacidad auditiva, forzados, puntuación, release, autor de la subida); **Descargar** instala el elegido.

## Insignias en las bibliotecas

Los pósteres de las bibliotecas de Radarr y Sonarr llevan una insignia: "Faltan n" (una película abre la búsqueda de subtítulos, una serie lleva a sus episodios en Bazarr) o "Subtítulos" cuando está todo. Un administrador puede ocultar estas insignias con **Insignias de subtítulos en las bibliotecas** (**Ajustes → Visualización**).

## Subtítulos en las páginas de detalle

Las páginas de detalle siempre muestran los idiomas de los subtítulos, sin salir de la página:

- **Película**: idiomas presentes en verde, faltantes con contorno naranja ("HI" para personas con discapacidad auditiva, "F" para forzados), y **Buscar** abre la búsqueda de subtítulos.
- **Serie**: cada episodio de la temporada abierta muestra sus idiomas presentes y faltantes bajo su título; un episodio con un idioma faltante tiene un botón **subtítulos** que abre la búsqueda para ese episodio.

La búsqueda está abierta a todas las cuentas que pueden leer Bazarr; **Descargar** requiere acceso de escritura a Bazarr.

Bazarr solo conoce una instancia de Radarr y una de Sonarr: las insignias solo aparecen cuando hay una única instancia del servicio activada en Hubarr.

## Carga de datos

Hubarr guarda en caché los datos de Bazarr y los actualiza en segundo plano, para que las insignias y las páginas nunca se ralenticen. Justo después de un arranque, la página indica que los datos se están cargando y se recarga sola; si no llegan, **Reintentar** fuerza la carga. Un subtítulo descargado desde Hubarr aparece al instante; un cambio hecho en Bazarr aparece en aproximadamente un minuto.

## Solución de problemas

- **"Bazarr no responde"**: la URL no es accesible desde el contenedor de Hubarr, o Bazarr está detenido.
- **Sin insignia**: Bazarr no sigue el elemento (sin perfil de idioma), o hay varias instancias de Radarr/Sonarr activadas.
- **Descarga rechazada**: el proveedor la ha rechazado (cuota alcanzada, resultado caducado); vuelve a buscar.
