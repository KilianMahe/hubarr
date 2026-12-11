# Aplicación móvil (PWA)

Hubarr es una **aplicación web progresiva**: instálala en la pantalla de inicio de un teléfono, una tableta o un ordenador, y se abrirá a pantalla completa, sin barra de direcciones, como una aplicación nativa.

## Requisitos

La instalación requiere una conexión **HTTPS** (ver [Proxy inverso](./reverse-proxy.md)). En `http://192.168.x.x:7070`, la aplicación sigue funcionando en el navegador, pero no se puede instalar.

## Instalación

- **Android (Chrome, Edge)**: menú ⋮ → **Instalar aplicación** (o **Añadir a pantalla de inicio**).
- **iPhone y iPad (Safari)**: botón Compartir → **Añadir a pantalla de inicio**.
- **Escritorio (Chrome, Edge)**: icono de instalación a la derecha de la barra de direcciones.

## Qué se conserva sin conexión

El service worker conserva la **estructura** de la aplicación (página, scripts, estilos, iconos) para un arranque rápido. Una nueva versión de Hubarr se aplica en el siguiente arranque.

## Notificaciones

La aplicación instalada (o el navegador) puede mostrar las notificaciones de Hubarr incluso cuando está cerrada: actívalas en **Perfil → Notificaciones**. En iPhone y iPad, esto solo funciona desde la aplicación añadida a la pantalla de inicio. Consulta [Notificaciones](./notificaciones.md#notificaciones-del-navegador-web-push).

## Visualización inmediata al volver a abrir

El navegador también conserva, durante 24 horas, lo último que viste en el panel, Descubrir, el calendario, las bibliotecas y las páginas de películas y series. Cuando recargas o vuelves a abrir Hubarr, estas pantallas muestran ese contenido al instante y luego lo actualizan: una fina línea en la parte superior de la pantalla indica que la actualización está en curso.

- Los registros, los ajustes, tu perfil, la actividad y las colas de descarga nunca se conservan: siempre proceden de tus servicios.
- Esta copia pertenece a tu cuenta y a la versión de Hubarr: se borra al cerrar sesión, cuando termina tu sesión, cuando inicia sesión otra cuenta y cuando se actualiza Hubarr.
- Sin red, la aplicación se abre con este contenido, pero no puede actualizarlo.

## Gestos en móvil

Los gestos propios del móvil (dock, pulsación larga para seleccionar, deslizar para actualizar…) se describen en [Primer inicio](./primer-inicio.md#en-movil).
