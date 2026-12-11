# Conectar Tautulli

Hubarr lee la actividad de tu servidor Plex a través de [Tautulli](https://tautulli.com): sus reproducciones en curso y su historial alimentan la página [Actividad](./actividad.md), junto con los de las demás fuentes, y sus estadísticas detalladas, gráficos, bibliotecas y usuarios tienen su propia pestaña **Tautulli**. Abierta a todos los usuarios de Hubarr que pueden leer Tautulli, salvo si la cuenta tiene el nivel **Personal** en un servidor multimedia (consulta [Actividad](./actividad.md#acceso)).

## Configurar el servicio

1. En Tautulli, copia la **clave de API** (_Settings → Web Interface → API_).
2. En Hubarr, abre **Ajustes → Servicios → Tautulli** e introduce la **URL** (por ejemplo `http://tautulli:8181`) y la clave de API.
3. **Probar** comprueba la conexión; guarda.

## La pestaña Tautulli

Tautulli alimenta las pestañas combinadas de la página [Actividad](./actividad.md) (resumen, en reproducción, estadísticas, historial): una reproducción que registra se combina con la misma reproducción vista por Tracearr o Plex. El nombre de su servidor, leído de Tautulli, es el que usa el filtro de servidor. Su propia pestaña **Tautulli** (`/activite/tautulli`) conserva lo que solo ofrece Tautulli:

- **Filtros**: periodo (7, 30 o 90 días), métrica (número de reproducciones o duración) y usuario; se aplican a las estadísticas y a los gráficos.
- **Estadísticas**: cuatro mosaicos (película más vista, serie más vista, usuario más activo, pico de reproducciones simultáneas, con el día y la hora del pico) y el gráfico **Reproducciones por día de la semana**, las películas en el color de acento y las series en naranja; en **Detalles**, películas y series más vistas y más populares, usuarios y plataformas más activos, máximo de reproducciones simultáneas.
- **Gráficos**: reproducciones a lo largo del tiempo (por tipo de contenido o de reproducción), por hora, por plataforma, por resolución de origen y de reproducción, por usuario, y reproducciones simultáneas. Cada gráfico tiene una escala de valores; pasa el ratón sobre una barra (o tócala) para ver sus valores por serie y su total.
- **Historial**: 25 reproducciones y luego **Cargar más**; una reproducción abre los detalles del título (sinopsis, géneros, directores, reparto, detalles del archivo). Después, **Bibliotecas** y **Usuarios**.

Los pósteres pasan por Hubarr: tu navegador nunca contacta directamente con Tautulli ni con Plex.

## Solución de problemas

- **"No se puede acceder a Tautulli"**: la URL no es accesible desde el contenedor de Hubarr.
- **"Clave de API de Tautulli no válida"**: vuelve a copiar la clave de API de Tautulli.
