# Primer inicio

En el primer arranque, Hubarr abre su asistente de configuración: mientras no exista la cuenta de administrador, todas las páginas llevan a él. El asistente tiene cinco pasos, indicados en la parte superior de la pantalla.

## 1. Bienvenida

La pantalla de bienvenida presenta lo que abarca Hubarr: bibliotecas (Radarr, Sonarr, Lidarr, Chaptarr), descubrimiento y solicitudes (TMDB, Seerr), descargas (clientes torrent y Usenet, Gluetun), indexadores y subtítulos (Prowlarr, Bazarr), actividad (Plex, Emby, Jellyfin, Tautulli, Tracearr) y monitorización (disponibilidad de los servicios, TrueNAS, notificaciones, resumen semanal).

El asistente se abre en el idioma de tu navegador si Hubarr lo admite, y en inglés en caso contrario. Elige el idioma de la interfaz arriba a la derecha, cada idioma con su propio nombre: pasa a ser el idioma predeterminado de la instancia. Mientras no se haya elegido ningún idioma, cada navegador usa el suyo.

## 2. Cuenta de administrador

Introduce una dirección de correo electrónico, un nombre visible opcional y una contraseña de al menos 8 caracteres, escrita dos veces. La cuenta se crea y se inicia tu sesión al momento.

A partir de entonces, los dos primeros pasos quedan cerrados definitivamente: los siguientes son páginas de administración normales.

## 3. Servicios

Conecta los servicios que usas: es la lista de servicios de los [ajustes](./ajustes.md), con la dirección y la clave de cada servicio, una prueba de conexión antes de guardar y varias instancias para Radarr, Sonarr y Lidarr. El paso es opcional: **Omitir este paso** avanza mientras no haya nada conectado, **Continuar** en cuanto haya un servicio.

## 4. Preferencias

Elige la página que se abre al llegar, la zona horaria (la del servidor por defecto) y los formatos de fecha y hora; una vista previa muestra el resultado. No se guarda nada si no cambias nada. El tema sigue siendo una elección de cada navegador (botón arriba a la derecha), y el resto de la visualización (menú, dock, frecuencias de actualización, disposición del inicio) se configura en **Ajustes → Visualización**.

## 5. Listo

Un resumen lista los servicios conectados (con el número de instancias cuando hay varias), y luego **Ir al inicio** o **Abrir los ajustes** (usuarios, notificaciones, copia de seguridad…).

Los pasos **Servicios**, **Preferencias** y **Listo** siguen abiertos para los administradores en `/setup/services`, `/setup/preferences` y `/setup/fin`.

## Menú lateral

En un ordenador, el menú lateral está siempre visible; no hay barra superior, cada página lleva su propio título. De arriba abajo:

- el logotipo y la versión, luego la lupa de **búsqueda global** (`Ctrl+K`) y la campana de notificaciones, una al lado de la otra;
- **Inicio**, **Descubrir**, **Calendario**, **Resumen semanal** y **Solicitudes**;
- **Biblioteca** (**Bibliotecas** cuando contiene varias entradas): **Películas** y **Series**, una línea por instancia de Radarr o Sonarr, cada una con su cuadrado de color (un enlace directo cuando solo hay una instancia), **Música**, **Libros** y **Mantenimiento** (administradores);
- **Flujo**: **Descargas** (la página que reúne todos los clientes), **Indexadores** (Prowlarr), **Subtítulos** (Bazarr) y **Actividad** (Tautulli, Tracearr, Plex, Emby, Jellyfin);
- **Infraestructura**: **TrueNAS** y **Servicios** (administradores: cuántos servicios responden, un enlace a **Monitorización**);
- abajo, tu cuenta (avatar, nombre y rol), luego el botón **Ajustes** (administradores) y el botón claro/oscuro.

La entrada de la página actual aparece resaltada. Los contadores están en una pequeña píldora a la derecha de su entrada: solicitudes pendientes, descargas activas y la velocidad de descarga en directo (**↓ 22 MB/s**), reproducciones en curso (con un punto verde), el número de películas o series de cada instancia y cuántos servicios responden. Un servicio o instancia inaccesible, o un recuento de **Servicios** con una incidencia, se vuelve rojo. Un servicio desactivado, o desmarcado en **En el menú** en **Ajustes → Visualización**, no aparece.

Cada cuenta también puede organizar su propio menú en **En el menú** (**Perfil → Preferencias de visualización**, en un ordenador): reordenar las secciones **Biblioteca**, **Flujo** e **Infraestructura**, y las entradas dentro de cada sección (una entrada se queda en su sección), arrastrando una fila por su asa o con los botones Subir/Bajar; ocultar una entrada o una sección entera con su botón de ojo. **Inicio** siempre se queda arriba. **Menú predeterminado** recupera el orden predeterminado con todo visible. La elección sigue a tu cuenta en todos los dispositivos y no cambia nada para las demás cuentas. Solo se aplica a las entradas que ve tu cuenta: una entrada oculta en **Ajustes → Visualización** o que tu cuenta no puede leer nunca vuelve, y un servicio activado más tarde aparece en su lugar predeterminado.

Un clic en tu cuenta abre su menú: **Mi perfil**, **Acerca de** (la [página Acerca de](#pagina-acerca-de), con un punto cuando hay una nueva versión), **Contraer la barra lateral** y **Cerrar sesión**.

El menú se puede contraer en una columna estrecha de iconos, desde el menú de la cuenta o con la tecla `[`: el nombre de cada entrada aparece al pasar el ratón, los contadores e incidencias se convierten en un punto sobre el icono, y **Películas**, **Series** o **Actividad** abren sus instancias en un pequeño menú. Cada navegador recuerda la elección. En una ventana de menos de 1280 px, el menú se contrae solo; `[` lo abre durante la sesión sin cambiar la elección guardada.

Las ventanas con pestañas (la ficha de un torrent, la ficha de un indexador) mantienen el mismo tamaño de una pestaña a otra: solo se desplaza su contenido. Detrás de cualquier ventana, la página se oscurece y se desenfoca ligeramente (sin desenfoque cuando el sistema pide reducir la transparencia).

## Inicio

**Inicio** reúne cinco páginas: **Panel**, **Descubrir**, **Explorador**, **Lista de seguimiento** y **Calendario**. En un ordenador, el menú lateral lleva al panel, a Descubrir y al calendario, y Descubrir, Explorar y Lista de seguimiento están enlazados por pestañas; en móvil, el panel y el calendario están en el dock, y Descubrir está en la página **Más**. Cada página conserva su dirección (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). Descubrir, Explorar y Lista de seguimiento se muestran cuando TMDB está configurado, el calendario cuando lo está Radarr o Sonarr; Descubrir (con Explorar y Lista de seguimiento) y el calendario se pueden ocultar en **Ajustes → Visualización**. La página de inicio elegida en los ajustes (`/`, que también abre el logotipo) no cambia.

## En móvil

La interfaz se adapta a las pantallas estrechas:

- **Dock**, una barra flotante en la parte inferior de todas las pantallas: hasta cuatro entradas fijadas, y luego **Más**. Por defecto **Inicio**, **Películas** y **Series** (la última instancia que abriste), **Calendario**; cada cuenta elige las suyas en **En el dock** (**Perfil → Preferencias de visualización**, también en **Ajustes → Visualización** para los administradores): cualquier entrada del menú, en el orden que elijas (arrastra una fila por su asa o usa los botones Subir/Bajar). La elección sigue a tu cuenta en todos los dispositivos. La página actual se muestra como una píldora de color con su nombre, las demás como iconos. Una entrada fijada cuyo servicio no está configurado, o que está oculta en el menú, queda fuera del dock pero sigue fijada, marcada como **No disponible**, hasta que la quites. El dock se aparta durante una selección múltiple y en la página de una película o serie, que tiene su propia barra de acciones.
- Página **Más**: notificaciones y búsqueda global junto al título, una tarjeta con tu cuenta (perfil, **Ajustes** para los administradores, cerrar sesión), y luego tarjetas con contadores: **Bibliotecas** (Películas, Series, Música, Libros, una línea por instancia, y Mantenimiento para los administradores), **Flujo** (Descargas, Indexadores, Subtítulos, Actividad), **Infraestructura** (TrueNAS, Servicios para los administradores) y **Explorar** (Descubrir, Solicitudes, Resumen semanal). Los administradores ven cuántos servicios no están activados, con **Gestionar**, que lleva a **Ajustes → Servicios**. Abajo, **Aplicación** (Acerca de, claro/oscuro) y la versión. Una página abierta desde ahí tiene un botón de volver junto a su título.
- **Título de página y pestañas**: no hay barra superior; cada página muestra su título, y un servicio con varias páginas (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) las muestra como pestañas bajo el título, con desplazamiento lateral. La acción principal (añadir una película, una serie, un indexador, un NZB) es un botón flotante redondo encima del dock.
- **Ajustes**: en la página **Ajustes**, las pestañas contienen sus grupos y la sección mostrada se indica bajo el título. En las páginas de ajustes de un servicio, las pestañas contienen los grupos (perfiles, integraciones, general, sistema…): al tocar un grupo se listan sus páginas.
- **Pestaña Servidor** (Radarr, Sonarr): versión del servicio, contadores de la biblioteca, otras páginas de la instancia y comandos. La configuración del servicio se abre desde **Ajustes → Servicios**.
- **Búsqueda**: en una biblioteca, su propio campo de búsqueda está bajo el título; la búsqueda global está en el panel (lupa) y en la página **Más**.
- **Pulsación larga** en una película, una serie o un torrent: queda seleccionado; una barra en la parte superior muestra cuántos elementos hay seleccionados, «seleccionar todo» y una forma de salir de la selección, mientras las acciones siguen abajo. Un toque corto añade o quita entonces un elemento.
- **Desliza hacia abajo** en la parte superior de una biblioteca o de una lista de descargas para actualizarla.
- **Página de película o serie**: las búsquedas y la actualización siguen en la página, bajo el botón de monitorización; el botón flotante edita la película, y en una serie el botón del rayo reúne el renombrado, los archivos y la edición.
- Los mensajes de confirmación aparecen en la parte superior de la pantalla.

## Página Acerca de

La página **Acerca de** (`/a-propos`), abierta a todas las cuentas desde **Acerca de** en el menú de la cuenta, al pie del menú lateral (**Acerca de** en la página **Más** en móvil), reúne la versión, el enlace **Ayuda** (esta documentación, en el idioma de la interfaz), el **Código fuente**, la **Licencia** (AGPL-3.0-or-later), los avisos y créditos (Hubarr se inspira en Prismarr) y las principales bibliotecas de código abierto en las que se basa Hubarr. La pantalla de inicio de sesión conserva su propio enlace **Código fuente**.

### Aviso de nueva versión

Los administradores ven además una tarjeta **Actualizaciones** en la página Acerca de. Cuando se publica una nueva versión de Hubarr, aparece un punto en tu cuenta al pie del menú lateral y en **Acerca de** en su menú (en la entrada **Acerca de** de la página **Más** en móvil), y la tarjeta muestra la nueva versión, su fecha de publicación, sus notas de versión y un enlace a la release en GitHub; la [notificación](./notificaciones.md) **Nueva versión de Hubarr** se envía una vez por versión. Si no, la tarjeta indica si Hubarr está al día o por qué no se comprueba.

Hubarr lee la última release de su repositorio público de GitHub junto con las [actualizaciones de los servicios](./monitorizacion.md#versiones-y-actualizaciones), cada 6 horas, y solo cuando **Buscar actualizaciones en GitHub** está marcado (**Ajustes → Automatización → Monitorización**): desmarcado, Hubarr nunca contacta con GitHub. Nunca se ofrecen versiones preliminares, y una versión de desarrollo o una imagen compilada localmente nunca se comprueba. La actualización queda en tus manos: descarga la nueva imagen (consulta [Instalación](./instalacion.md)).

## Inicio de sesión

La pantalla de inicio de sesión, como el asistente de configuración, es una tarjeta centrada sobre el degradado índigo del saludo del inicio, con el botón claro/oscuro arriba a la derecha y la licencia y el enlace **Código fuente** debajo. Pide la dirección de correo electrónico y la contraseña. Tras **5 fallos en 15 minutos**, el inicio de sesión se bloquea para esa cuenta y esa dirección IP hasta que termine el intervalo. Tras 10 intentos en la misma cuenta desde cualquier dirección, cada nuevo intento espera un retraso que se duplica (hasta 1 minuto), salvo desde las direcciones desde las que la cuenta ha iniciado sesión en los últimos 30 días (consulta [Solución de problemas](./solucion-de-problemas.md)).

«Recordarme» mantiene la sesión abierta durante 7 días tras tu última visita, incluso después de cerrar el navegador.

## Contraseña olvidada

No hay restablecimiento por correo electrónico. Desde la máquina que aloja Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

El comando pide la nueva contraseña dos veces, sin mostrarla, y luego cierra todas las sesiones de la cuenta.
