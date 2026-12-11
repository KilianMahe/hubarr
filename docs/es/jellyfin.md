# Conectar Jellyfin

Hubarr lee las sesiones de tu servidor [Jellyfin](https://jellyfin.org): reproducciones en curso, Direct Play o transcodificación, ancho de banda repartido entre la red local e Internet. Se muestran en el widget **Actividad de Jellyfin** del panel y en la página [Actividad](./actividad.md), combinadas con las demás fuentes. Se necesita Jellyfin 10.9 o posterior.

## En la página Actividad

Jellyfin alimenta la pestaña **En reproducción** de la página [Actividad](./actividad.md): sus reproducciones (póster, título, usuario y reproductor, modo de reproducción, códecs y calidad, progreso en minutos, **42 / 112 min**), combinadas con las mismas reproducciones vistas por Tracearr, y luego su fila **Añadidos recientemente**: las últimas 16 películas y episodios añadidos a Jellyfin, con el tiempo transcurrido; haz clic en uno para abrir su vista rápida cuando Jellyfin conoce su ficha de TMDB (leída como máximo una vez por minuto). Jellyfin no guarda historial de reproducción sin un plugin: para estadísticas e historial, usa [Tracearr](./tracearr.md) o [Tautulli](./tautulli.md).

- **Mi Jellyfin** (`/activite/mon-jellyfin`): tu progreso de visualización, una vez que un administrador ha [vinculado tu cuenta de Hubarr a un usuario de Jellyfin](./usuarios.md#usuarios-de-emby-y-jellyfin): **Seguir viendo** (con una barra de progreso) y **A continuación** en filas, y luego **Series en pausa** en una cuadrícula (una fila desplazable en un teléfono): series que empezaste y no terminaste y que no están en ninguna de las dos filas. Haz clic en una para abrir su vista rápida. Sin cuenta vinculada, un mensaje lo indica. Una cuenta con el nivel de acceso [**Personal**](./usuarios.md#niveles-de-acceso) solo tiene esta pestaña.
- **Usuarios** (cuentas con acceso de **Escritura** a Jellyfin): una sección **Jellyfin** con una tarjeta por usuario activo de Jellyfin, su última actividad y la cuenta de Hubarr vinculada; una tarjeta abre la página del usuario (`/activite/utilisateurs/jellyfin/…`), organizada como la tuya, con sus títulos en curso y sus series en pausa (leídos solo al abrir la página). La lista se actualiza como máximo cada 5 minutos, la página de un usuario cada minuto.

Tus títulos en curso también aparecen en el widget **Seguir viendo** del panel, en una fila de Jellyfin. Las bibliotecas de Jellyfin las revisa [Archivos huérfanos](./archivos-huerfanos.md), igual que las de Plex y Emby.

## Vistos

Una vez que tu cuenta está vinculada a un usuario de Jellyfin, las películas y episodios que ese usuario ha visto se marcan en todo Hubarr (biblioteca, páginas de películas y series, temporadas y episodios, calendario, filas del panel), igual que con [Plex](./plex.md#vistos).

## Configurar el servicio

1. En Jellyfin, crea una **clave de API** (_Dashboard → API Keys_).
2. En Hubarr, abre **Ajustes → Servicios → Jellyfin**, introduce la **URL** (por ejemplo `http://jellyfin:8096`, con la ruta base si Jellyfin tiene una) y la clave.
3. **Probar** comprueba la conexión; guarda.

Hubarr envía la clave en la cabecera `Authorization: MediaBrowser Token="…"`, que acepta cualquier Jellyfin; no se usa la cabecera heredada `X-Emby-Token`. Los pósteres pasan por Hubarr: tu navegador nunca contacta directamente con Jellyfin.
