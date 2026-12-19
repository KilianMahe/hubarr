# Conectar Audiobookshelf

[Audiobookshelf](https://www.audiobookshelf.org/) es un servidor autoalojado de audiolibros y pódcasts. Hubarr muestra tus últimos audiolibros y lo que estás escuchando en la [página de inicio](./panel.md), tus propias estadísticas de escucha en la página [Actividad](./actividad.md), y sigue su estado y sus actualizaciones en la página [Monitorización](./monitorizacion.md). Hubarr solo **lee** Audiobookshelf: nunca cambia tus libros, tu progreso de escucha ni tus ajustes. Solo se usan las bibliotecas de **audiolibros**; las de pódcasts se ignoran. Se admite Audiobookshelf **2.26 y posteriores** (las claves de API llegaron en esa versión).

## Configurar el servicio

1. En Audiobookshelf, inicia sesión como administrador y abre **Settings → Users** para crear un **usuario normal** para Hubarr, sin los permisos **Can Update**, **Can Delete** ni **Can Upload**. Puedes limitarlo a algunas bibliotecas: Hubarr solo verá esas.
2. Abre **Settings → API Keys**, añade una clave para ese usuario y comprueba que está **activa**. Copia la clave: Audiobookshelf solo la muestra una vez.
3. En Hubarr, abre **Ajustes → Servicios → Audiobookshelf** e introduce la **URL** con la que Hubarr lo alcanza (por ejemplo `http://audiobookshelf:80` cuando ambos contenedores comparten una red Docker, o `http://host:13378`) y la clave de API.
4. **Probar** comprueba la clave; guarda.

La prueba avisa, sin rechazar la clave, cuando concede más de lo que Hubarr necesita:

- **permisos de edición**: el usuario de la clave puede editar, eliminar o subir libros; Hubarr nunca lo hace, basta con un usuario normal sin estos permisos;
- **clave de administrador**: la clave pertenece a un administrador de Audiobookshelf, que tiene todos los derechos sobre el servidor.

El acceso se concede en **Ajustes → Usuarios** como para los demás servicios.

## Páginas de libros

Audiobookshelf tiene su fila en el grupo **Libros** del menú, junto a Chaptarr, BookOrbit y Audible, y en el selector de la cabecera de la página (en móvil, bajo el título). Sus páginas tienen cuatro pestañas:

- **Libros**: los audiolibros de tus bibliotecas, en cuadrícula, muro, lista extendida o tabla (vista por defecto en tu perfil, **Preferencias de visualización**). Búsqueda por título, autor, narrador o serie; filtro por estado de escucha (**Sin empezar**, **En curso**, **Terminados**) y por biblioteca; orden por fecha de adición, título, autor, duración o última escucha. La búsqueda y los filtros se guardan en la dirección.
- **Escucha**: los audiolibros que estás escuchando (el último escuchado primero, con su progreso) y el siguiente libro de las series empezadas.
- **Autores** y **Series**: búsqueda, orden por nombre, número de libros o fecha de adición, y las mismas vistas.

La **ficha de un libro** muestra la portada, los autores, la serie, el año, la duración y los narradores, luego el resumen, tu escucha, los capítulos y los detalles (biblioteca, formatos, archivos, tamaño, editorial, idioma, ISBN, ASIN, géneros, etiquetas). La **ficha de una serie** lista sus libros en orden, la de un **autor** sus audiolibros.

Hubarr no cambia nada en Audiobookshelf; solo se muestran audiolibros (ni pódcasts ni libros solo electrónicos), Hubarr sirve las portadas y los retratos, y no se muestra ninguna ruta de archivo del servidor.

## Página de inicio

Dos widgets, en el grupo **Libros** de **Añadir un widget** (no forman parte del diseño por defecto):

- **Audiolibros añadidos recientemente**: los 20 últimos audiolibros añadidos a tus bibliotecas, del más reciente al más antiguo, en una fila de portadas con el autor;
- **Escuchando ahora**: los audiolibros que estás escuchando, el último escuchado primero, con una barra de progreso bajo cada portada.

El widget **Indicadores** gana también un mosaico **Audiolibros**: el número de libros de tus bibliotecas de audiolibros y el número de bibliotecas.

Algunos detalles:

- los widgets y el mosaico siguen al usuario de Audiobookshelf propietario de la clave de API: sus bibliotecas y su progreso de escucha;
- las bibliotecas de pódcasts se ignoran; un libro sin archivo de audio (solo ebook) o cuyos archivos faltan en el disco se omite de los widgets;
- las portadas las sirve Hubarr, nunca Audiobookshelf directamente; un libro sin portada muestra un icono de auriculares;
- una portada abre la ficha del libro en Hubarr (ver [Páginas de libros](#paginas-de-libros));
- Audiobookshelf se lee como mucho una vez por minuto; **Escuchando ahora** se actualiza cada minuto mientras la página está abierta;
- un widget sin nada que mostrar (ningún libro, nada en curso) se oculta.

## Estadísticas de escucha

La pestaña **Mi Audiobookshelf** de la página [Actividad](./actividad.md) (`/activite/mon-audiobookshelf`) muestra tus propias estadísticas de escucha, leídas de Audiobookshelf con **tu clave de API personal**. La clave indicada en **Ajustes → Servicios → Audiobookshelf** sigue siendo la de los widgets y las páginas: no se usa aquí.

Para añadir tu clave, pide a un administrador de Audiobookshelf que cree una clave de API para **tu propio** usuario de Audiobookshelf en **Settings → API Keys** (basta un usuario sin **Can Update**, **Can Delete** ni **Can Upload**), pégala en la tarjeta **Audiobookshelf** de tu **perfil** y haz clic en **Guardar**. Hubarr la comprueba antes con Audiobookshelf: una clave que Audiobookshelf rechaza no se guarda. La tarjeta muestra entonces el usuario de Audiobookshelf de la clave; la clave en sí no vuelve a mostrarse nunca. **Eliminar la clave** la elimina, y la pestaña y el widget desaparecen.

La pestaña muestra primero dónde estás ahora:

- seis mosaicos: el tiempo de escucha de hoy y de los últimos 7 días (con la evolución respecto a los 7 días anteriores), la racha actual de días de escucha (con la más larga de los últimos 12 meses), el número de días de escucha de los últimos 12 meses, los libros terminados (con los libros en curso) y el progreso medio de los libros empezados;
- el tiempo de escucha por día de los últimos 30 días;
- **En curso**: los cinco libros escuchados más recientemente, y luego todos, con su avance y la última vez que los escuchaste.

Después, en **En el periodo**, un selector elige los **últimos 12 meses** (por defecto) o uno de los años en que escuchaste en Audiobookshelf, y los bloques siguientes lo siguen:

- cuatro mosaicos de balance: el tiempo de escucha (con la evolución respecto al periodo anterior, de la misma duración), los libros terminados en el periodo, los días de escucha sobre los días del periodo y la racha más larga de días de escucha (con el día en que terminó);
- un calendario del periodo, una casilla por día, más oscura cuanto más se escuchó ese día; al pasar sobre un día se ven su tiempo de escucha y su número de sesiones;
- **Ritmo de escucha**: una fila por día de la semana y una casilla por hora, más oscura cuanto más escuchas a esa hora, con tu momento de más escucha;
- **Duración de las sesiones**: tu sesión típica (la mitad de tu tiempo de escucha se pasó en sesiones de esa duración o menos), tus sesiones por duración (menos de 15 min, de 15 a 30 min, de 30 min a 1 h, 1 h o más) y la sesión típica de cada semana;
- **Géneros y autores**: los seis géneros que más escuchas (cada libro cuenta en su primer género), su parte de tu tiempo de escucha y sus autores principales.

Al final, **Libros terminados** lista los libros que terminaste, agrupados por el mes en que los terminaste, 20 cada vez (**Mostrar más** para los siguientes), con su duración y el tiempo que pasaste escuchándolos.

Hubarr sirve las portadas con tu clave. Con acceso de **Lectura** a Audiobookshelf, un libro abre su página en Hubarr.

Un widget **Estadísticas de escucha**, en el grupo **Libros** de **Añadir un widget**, muestra la racha actual, el tiempo de escucha de los últimos 7 días y la escucha por día en 30 días (solo el gráfico en un widget de una fila); su enlace abre la pestaña.

Algunos detalles:

- la tarjeta **Audiobookshelf** del perfil se ofrece a las cuentas con al menos el nivel de acceso [**Personal**](./usuarios.md#niveles-de-acceso) en Audiobookshelf; la pestaña y el widget solo aparecen una vez guardada una clave personal. **Personal** no da nada más: las páginas **Libros** de Audiobookshelf requieren acceso de **Lectura**. Si es la única pestaña, la página **Actividad** la muestra sola;
- Audiobookshelf guarda tus sesiones de escucha pero no tiene estadísticas propias: Hubarr las calcula a partir de esas sesiones, solo de audiolibros (se excluyen los episodios de pódcast), con los días en la zona horaria de Hubarr (`TZ`);
- a diferencia de BookOrbit, Audiobookshelf no tiene objetivo de lectura ni registra dónde se quedó un libro a lo largo del tiempo: la pestaña no tiene objetivo ni **Dónde se detienen tus libros**;
- la racha actual cuenta desde hoy, o desde ayer mientras no se haya escuchado nada hoy;
- Audiobookshelf se lee como mucho una vez por minuto;
- sin ninguna escucha en los últimos 12 meses, la pestaña lo indica en lugar de mostrar gráficos vacíos.

## Monitorización

Audiobookshelf aparece en la página [Monitorización](./monitorizacion.md): su estado (la comprobación valida la clave de API), su versión y las actualizaciones publicadas en GitHub.
