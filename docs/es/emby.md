# Conectar Emby

Hubarr lee las sesiones de tu servidor [Emby](https://emby.media): reproducciones en curso, Direct Play o transcodificación, ancho de banda repartido entre la red local e Internet. Aparecen en el widget de actividad del panel y en la página [Actividad](./actividad.md), combinadas con las demás fuentes.

## En la página Actividad

Emby alimenta la pestaña **En reproducción** de la página [Actividad](./actividad.md): sus reproducciones (póster, título, usuario y reproductor, modo de reproducción, códecs y calidad, progreso en minutos, **42 / 112 min**), combinadas con las mismas reproducciones vistas por Tracearr, y después su fila **Añadidos recientemente**: las últimas 16 películas y episodios añadidos a Emby, con cuánto tiempo hace; haz clic en uno para abrir su vista rápida cuando Emby conoce su ficha de TMDB (leída como máximo una vez por minuto). Emby no guarda historial de reproducción sin un plugin: para estadísticas e historial, usa [Tracearr](./tracearr.md) o [Tautulli](./tautulli.md).

- **Mi Emby** (`/activite/mon-emby`): tu progreso de visionado, una vez que un administrador ha [vinculado tu cuenta de Hubarr a un usuario de Emby](./usuarios.md#usuarios-de-emby-y-jellyfin): **Seguir viendo** (con barra de progreso) y **A continuación** en filas, y después **Series en pausa** en cuadrícula (una fila desplazable en un teléfono): series que empezaste y no terminaste y que no están en ninguna de las dos filas. Haz clic en una para abrir su vista rápida. Sin cuenta vinculada, un mensaje lo indica. Una cuenta con el nivel de acceso [**Personal**](./usuarios.md#niveles-de-acceso) solo tiene esta pestaña.
- **Usuarios** (cuentas con acceso de **Escritura** a Emby): una sección **Emby** con una tarjeta por cada usuario activo de Emby, su última actividad y la cuenta de Hubarr vinculada; una tarjeta abre la página del usuario (`/activite/utilisateurs/emby/…`), organizada como la tuya, con sus títulos en curso y sus series en pausa (leídos solo al abrir la página). La lista se actualiza como máximo cada 5 minutos, la página de un usuario cada minuto.

## Vistos

Una vez vinculada tu cuenta a un usuario de Emby, las películas y episodios que ese usuario ha visto se marcan en todo Hubarr (biblioteca, páginas de películas y series, temporadas y episodios, calendario, filas del panel), como con [Plex](./plex.md#vistos).

## Configurar el servicio

1. En Emby, crea una **clave de API** (_Dashboard → Advanced → API Keys_).
2. En Hubarr, abre **Ajustes → Servicios → Emby**, introduce la **URL** (por ejemplo `http://emby:8096`) y la clave. El prefijo `/emby` se añade si falta.
3. **Probar** comprueba la conexión; guarda.

Los pósteres pasan por Hubarr: tu navegador nunca contacta directamente con Emby.
