# Conectar Seerr

Hubarr administra [Seerr](https://github.com/Fallenbagel/jellyseerr) (antes Jellyseerr / Overseerr): solicitudes de los usuarios, cuentas y permisos, ajustes, servidores Radarr y Sonarr, tareas, caché y registros. Estas pantallas están reservadas a los administradores. Los usuarios con el nivel **Solicitar** pueden [solicitar títulos desde Descubrir](./descubrir.md#solicitar-con-seerr), como su propio usuario de Seerr; su página de solicitudes solo muestra sus propias solicitudes (las de su usuario de Seerr), y su botón **Nueva solicitud** abre Descubrir.

## Configurar el servicio

1. En Seerr, copia la **clave de API** (_Settings → General → API Key_).
2. En Hubarr, abre **Ajustes → Servicios → Seerr**, introduce la **URL** (por ejemplo `http://seerr:5055`) y la clave.
3. **Probar** comprueba la conexión; guarda.

## Solicitudes

En el menú, **Solicitudes** abre las solicitudes de Seerr. Si [BookOrbit](./bookorbit.md#solicitudes-de-libros) también se muestra, **Solicitudes** es un grupo con una fila **Seerr** y una fila **BookOrbit**, y un selector en lugar de **Seerr**, bajo el título de la página, cambia a las solicitudes de libros (en móvil, bajo el título).

La página se abre en las solicitudes **Pendientes**, las más recientes primero. Pestañas de estado con sus recuentos (chips en móvil), tipo (películas o series) y orden (fecha de solicitud o de modificación), guardados en la dirección de la página, más un campo que filtra la página por título o solicitante. Cada línea muestra el póster, el título, el tipo, el año (y **solicitado en 4K**), el solicitante y hace cuánto tiempo. Una solicitud pendiente tiene un único selector de **Destino**, **● Servidor · Perfil**, que lista los perfiles de cada servidor Radarr o Sonarr configurado en Seerr: viene rellenado con el servidor de la solicitud o el predeterminado (el servidor 4K para una solicitud 4K); una elección distinta se guarda antes de **Aprobar** (la carpeta raíz sigue al servidor). **Rechazar** está al lado, y **Aprobar todas (N)** aprueba todas las solicitudes pendientes mostradas, cada una con su destino; en móvil, está en un aviso **N solicitudes por revisar** encima de la lista. En un ordenador, las demás solicitudes muestran su estado como una insignia de color (disponible, en curso, parcialmente disponible…); en móvil, como un punto y una etiqueta. El menú **⋯** **edita** una solicitud (perfil de calidad, carpeta raíz, etiquetas de Radarr o Sonarr, solicitante, temporadas), **reintenta** una aprobada y **elimina** cualquier solicitud. En un ordenador, **Usuarios** abre la lista de cuentas.

## Usuarios

Una línea por usuario en una tarjeta redondeada, con el número de usuarios junto al título: iniciales, nombre, insignia de rol, correo electrónico, número de solicitudes y fecha de registro (aparece un campo de búsqueda a partir de seis usuarios); un clic en la línea o en el nombre abre la página del usuario, y la papelera elimina la cuenta tras confirmar. **Crear usuario** (local), **Importar desde Jellyfin** (solo se ofrecen las cuentas aún no importadas; ambos están en el menú **⋮** en móvil). La página de un usuario reúne, como tarjetas de filas de ajustes, sus ajustes (perfil, regiones e idiomas, cuotas: límite y días uno al lado del otro), contraseña (al menos 8 caracteres), **permisos** (los permisos dependientes aparecen en gris como en Seerr; los de 4K solo aparecen si existe un servidor 4K), notificaciones y solicitudes (una por línea con una insignia de estado); **Usuarios** encima de las pestañas vuelve a la lista, y cada formulario tiene un botón **Cancelar** que restaura los valores guardados. La cuenta propietaria nunca se modifica desde Hubarr, y una cuenta de administrador no se puede eliminar.

## Ajustes

Las páginas de ajustes y de sistema de Seerr se abren desde **Ajustes → Servicios → Seerr**, botón **Ajustes**; un botón **Volver a los ajustes** lleva de vuelta, y dos filas de pestañas (ajustes, sistema, y luego sus páginas) permiten pasar de una página a otra.

- **General** y **Usuarios por defecto**: nombre y URL de la aplicación, regiones e idiomas, filtros, solicitudes parciales; modos de inicio de sesión, cuotas y permisos predeterminados.
- **Jellyfin**: ajustes de solo lectura y **análisis manual de la biblioteca**.
- **Servicios**: servidores Radarr y Sonarr (añadir, probar, editar, eliminar) y reglas de anulación.
- **Tareas y caché**, **Registros**, **Acerca de**, **Actualizaciones** (notas de versión publicadas en GitHub).

Las páginas de ajustes son tarjetas de filas de ajustes (título a la izquierda, campo o interruptor a la derecha), con los botones de guardar a la derecha bajo las tarjetas; los servidores y las reglas se listan uno por línea con las insignias **Predeterminado** y **4K**; las tareas, la caché y los registros son tablas en una tarjeta redondeada, un elemento por línea en móvil.

Las claves de API (la de Seerr, la de Jellyfin y las de los servidores Radarr/Sonarr) nunca se muestran: el campo muestra `********`, y dejarlo sin cambios conserva la clave guardada.
