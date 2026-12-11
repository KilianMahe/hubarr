# Monitorización

La página **Monitorización** sigue la disponibilidad de cada servicio configurado (salvo TMDB, una API externa, y Gluetun) y de cada instancia activa de Radarr/Sonarr, guarda su historial y te avisa cuando sale una actualización. Está reservada a los administradores: ábrela desde la entrada **Servicios** del menú lateral (grupo **Infraestructura**, la página **Más** en móvil), que también muestra cuántos de estos servicios responden (el mismo total que el recuadro **En línea**), o ve a `/monitoring`.

## Cómo funciona

Hubarr comprueba cada servicio en segundo plano, cada 60 segundos por defecto, tenga alguien una página abierta o no. Una comprobación es la misma petición que la tarjeta **Servicios** y el botón **Probar** de los ajustes (`system/status` para los \*arr, `app/version` para qBittorrent…): registra si el servicio respondió y cuánto tardó.

- **Estado**: **En línea** (responde en 750 ms o menos), **Lento** (hasta 2 segundos), **Muy lento** (más), **No accesible**, o **No accesible (en pausa)** cuando Hubarr espera un poco antes de volver a intentar con un servicio que ha dejado de responder.
- **Disponibilidad**: la proporción de comprobaciones correctas en las últimas 24 horas, 7 días y 30 días.
- **Historial**: las comprobaciones se guardan en detalle durante 48 horas, después se resumen por hora y se guardan 90 días. El historial sobrevive a los reinicios.

## La página

Arriba, cuatro cifras: servicios en línea, disponibilidad media en 24 horas, latencia media y número de actualizaciones disponibles. **Actualizar** lanza una comprobación de todos los servicios a la vez (actualizaciones incluidas).

Debajo, una tarjeta por servicio o instancia:

| Elemento       | Contenido                                                                                                                                                                                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Estado         | Punto de color y etiqueta; durante una caída, cuánto tiempo hace que empezó.                                                                                                                                                                                                                                                               |
| Latencia       | Tiempo de respuesta de la última comprobación.                                                                                                                                                                                                                                                                                             |
| Versión        | Versión instalada, leída del servicio.                                                                                                                                                                                                                                                                                                     |
| Actualización  | **Versión x.y.z disponible**, con un enlace a las notas de la versión cuando la información viene de GitHub.                                                                                                                                                                                                                               |
| Disponibilidad | 24 horas, 7 días y 30 días, cada una con un pequeño indicador.                                                                                                                                                                                                                                                                             |
| Línea temporal | Un bloque por tramo del periodo elegido (30 minutos en 24 horas, 3 horas en 7 días, un día en 30 días): verde cuando todas las comprobaciones han ido bien, naranja para una caída parcial, rojo cuando el servicio nunca respondió, sobre el carril vacío si no hay comprobaciones. Pasa el ratón o toca un bloque para ver sus detalles. |
| **Latencia**   | Abre la latencia media del periodo como gráfico de área (con un hueco donde ninguna comprobación tuvo éxito).                                                                                                                                                                                                                              |

El selector **24 h / 7 días / 30 días** cambia el periodo de todas las líneas temporales.

## Previsión de almacenamiento

Debajo de los servicios, la sección **Almacenamiento** sigue cómo se llenan tus volúmenes y estima cuándo estarán llenos:

- los discos que contienen una **carpeta raíz** de Radarr o Sonarr (todas las instancias activas; un disco visto por varias instancias cuenta una sola vez, como en el widget **Espacio en disco**);
- los **pools** de [TrueNAS](./truenas.md) (capacidad útil, tal como la muestra TrueNAS).

Hubarr registra su uso **una vez por hora**, con las comprobaciones de los servicios, y guarda 90 días de lecturas. La tendencia es una recta ajustada a las lecturas de los últimos 30 días; necesita al menos 24 horas de lecturas.

| Elemento       | Contenido                                                                                                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Uso            | Espacio usado y total, porcentaje y barra (naranja por encima del 90 %, roja cuando el volumen está a punto de llenarse).                                                                                                      |
| Crecimiento    | Espacio medio añadido por día durante el periodo.                                                                                                                                                                              |
| Lleno estimado | Fecha y días restantes, con **Se llenará pronto** por debajo del umbral de alerta; **No se está llenando** cuando la tendencia es plana, descendente o a más de 5 años; **Aún no hay suficientes lecturas** antes de 24 horas. |
| Gráfico        | Uso diario de los últimos 30 días, con la línea de tendencia.                                                                                                                                                                  |

Los volúmenes más cerca de llenarse aparecen primero. El widget **Previsión de almacenamiento** del panel (administradores) muestra la misma lista en versión reducida.

## Versiones y actualizaciones

La versión instalada se lee una vez por hora, y de nuevo cuando un servicio vuelve.

- **Radarr, Sonarr, Prowlarr, [Plex](./plex.md) y [TrueNAS](./truenas.md)** informan de sus propias actualizaciones: Hubarr muestra la última versión que ofrecen.
- Para los demás servicios (Bazarr, qBittorrent, Transmission, Deluge, SABnzbd, NZBGet, Tautulli, Emby, Jellyfin, Seerr, Tracearr), Hubarr compara la versión instalada con la **última release publicada en GitHub** por el proyecto (preversiones excluidas), comprobada cada 6 horas.

Gluetun no tiene versión que comparar.

Las nuevas versiones del propio Hubarr se comprueban al mismo tiempo, desde su repositorio público: ver [Aviso de nueva versión](./primer-inicio.md#aviso-de-nueva-version).

GitHub se consulta de forma anónima y solo para los servicios que usas (y el propio Hubarr). Desmarca **Buscar actualizaciones en GitHub** en los ajustes y Hubarr no contactará nunca con GitHub.

## Ajustes

El botón de ajustes de la página lleva a **Ajustes → Automatización → Monitorización** (`/admin/settings/automation/monitoring`), común a todos los administradores:

| Ajuste                               | Por defecto | Uso                                                                                                                                       |
| ------------------------------------ | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Intervalo de comprobación**        | 60 s        | Tiempo entre dos comprobaciones de cada servicio (de 30 a 3600 segundos).                                                                 |
| **Retraso de la alerta**             | 5 min       | Caída continua antes de la notificación **Servicio inaccesible** (de 1 a 240 minutos).                                                    |
| **Buscar actualizaciones en GitHub** | activado    | Ver más arriba.                                                                                                                           |
| **Alerta de almacenamiento**         | 30 días     | **Almacenamiento casi lleno** se envía cuando la fecha estimada de llenado de un volumen está más cerca que este valor (de 1 a 365 días). |

## Notificaciones

Con las [notificaciones](./notificaciones.md) configuradas, la monitorización envía:

- **Servicio inaccesible**, una vez por caída, tras el retraso de la alerta: un corte breve no genera aviso;
- **Servicio restablecido** cuando un servicio del que se avisó que estaba inaccesible vuelve a responder;
- **Actualización disponible**, una vez por cada nueva versión;
- **Nueva versión de Hubarr**, una vez por cada nueva versión de Hubarr;
- **Almacenamiento casi lleno** cuando la fecha estimada de llenado de un volumen está más cerca que la alerta de almacenamiento, como máximo una vez por semana y volumen.

Una caída en curso cuando Hubarr se reinicia se retoma donde estaba: ni se notifica dos veces ni se olvida.
