# Usuarios y acceso

Hubarr se puede compartir: el administrador crea las cuentas y decide, servicio por servicio, qué puede hacer cada persona. Las cuentas se gestionan en **Ajustes → Usuarios** (`/admin/settings/users`).

## Roles

| Rol               | Qué puede hacer                                                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrador** | Todo, en todos los servicios, además de los ajustes de Hubarr (servicios, instancias, usuarios, visualización, copia de seguridad, registros)                  |
| **Usuario**       | Solo los servicios que el administrador le abre, en solo lectura o en lectura y escritura. El panel, el calendario, la búsqueda y Descubrir muestran solo esos |

El asistente de configuración crea el primer administrador. Hubarr siempre conserva al menos uno: un administrador no puede eliminar su propia cuenta ni quitarse su propio rol de administrador.

## Crear una cuenta

1. Abre **Ajustes → Usuarios** y selecciona **Añadir un usuario**.
2. Introduce la dirección de correo electrónico, un nombre visible opcional y una **contraseña temporal** (al menos 8 caracteres).
3. Elige el rol. Para un **Usuario**, define el acceso a cada servicio: **Ninguno**, **Lectura** o **Escritura**, además de **Solicitud** para Seerr y **Personal** para Plex, Emby, Jellyfin, BookOrbit y Audiobookshelf. Los botones **Todos:** aplican Ninguno, Lectura o Escritura a todas las filas.
4. Selecciona **Crear cuenta** y luego da el correo electrónico y la contraseña temporal a la persona. Podrá cambiar la contraseña en su perfil.

## Cuentas de Plex

Cuando [Plex](./plex.md) está configurado, **Ajustes → Usuarios** muestra una tarjeta **Plex** bajo la lista de cuentas.

### Importar desde Plex

**Importar desde Plex** lista al propietario del servidor y a los usuarios con los que se comparte el servidor Plex (leídos en plex.tv con el token del servicio Plex). Marca los usuarios que quieres importar (**Seleccionar todo** marca todas las filas) y elige el rol y el acceso de las cuentas que se crearán.

| Fila                 | Qué hace la importación                                                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Nueva**            | Crea una cuenta con la dirección de correo, el nombre y el avatar de Plex, el rol y el acceso elegidos, y **sin contraseña local** |
| **Cuenta existente** | Una cuenta de Hubarr tiene la misma dirección de correo: se vincula a la cuenta de Plex; su rol, acceso y contraseña no cambian    |
| **Ya importado**     | Actualiza el nombre visible y el avatar; el acceso no cambia                                                                       |

- Un usuario gestionado de Plex Home no tiene dirección de correo: su cuenta recibe `plex-<id>@plex.invalid`, que puedes cambiar después.
- El avatar de Plex nunca sustituye a un avatar elegido en el perfil.
- Una cuenta importada muestra **Plex · nombre de usuario** en la lista, y **Solo inicio de sesión con Plex** mientras no tenga contraseña local. Para permitir también el inicio de sesión con contraseña, define una **Contraseña local** con **Editar**.
- Una cuenta vinculada a Plex no puede cambiar su contraseña en su perfil: la define un administrador con **Editar**.

### Iniciar sesión con Plex

Activa **Iniciar sesión con Plex** para añadir un botón **Iniciar sesión con Plex** a la pantalla de inicio de sesión. Abre una ventana de Plex en la que la persona autoriza a Hubarr, y luego Hubarr abre su sesión. Solo las cuentas **importadas** pueden iniciar sesión así, y solo mientras su cuenta de Plex **siga teniendo acceso al servidor Plex**: un uso compartido retirado cierra esta vía de entrada. **Recordarme** se aplica igual que con una contraseña.

Hubarr no conserva el token de Plex de la persona que inicia sesión: solo lee su cuenta de Plex y los servidores a los que tiene acceso, y luego lo olvida. Si el navegador bloquea la ventana de Plex, un enlace bajo el botón la abre.

## Cuentas de Emby y Jellyfin

Cuando [Emby](./emby.md) o [Jellyfin](./jellyfin.md) está configurado, **Ajustes → Usuarios** muestra una tarjeta **Emby** (o **Jellyfin**), que funciona como la de Plex.

### Importar desde Emby o Jellyfin

**Importar desde Emby** (**Importar desde Jellyfin**) lista los usuarios **activos** del servidor, leídos con la clave de API del servicio; un usuario desactivado no aparece y un administrador del servidor lleva la etiqueta **Administrador del servidor**. Marca los usuarios que quieres importar y elige el rol y el acceso de las cuentas que se crearán.

| Fila             | Qué hace la importación                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Nueva**        | Crea una cuenta con el nombre del usuario del servidor, el rol y el acceso elegidos, **sin contraseña local** y con la dirección `emby-<id>@emby.invalid` (`jellyfin-<id>@jellyfin.invalid`), que puedes cambiar después |
| **Ya importado** | El usuario ya está vinculado a una cuenta (importada, o elegida como su [usuario de Emby o Jellyfin](#usuarios-de-emby-y-jellyfin)): actualiza el nombre visible; el acceso no cambia                                    |

El vínculo es el mismo que el **usuario de Emby** (**usuario de Jellyfin**) de la cuenta: una cuenta importada queda vinculada también para el progreso de visualización, y una cuenta que vinculaste a mano puede iniciar sesión con el servidor. Un usuario del servidor solo puede vincularse a **una** cuenta de Hubarr.

En la lista, una cuenta vinculada muestra una etiqueta **Emby** (**Jellyfin**), y **Solo inicio de sesión con Emby** mientras no tenga contraseña local.

### Iniciar sesión con Emby o Jellyfin

Activa **Iniciar sesión con Emby** (**Iniciar sesión con Jellyfin**) para añadir el botón a la pantalla de inicio de sesión. Muestra un formulario para el **nombre de usuario y la contraseña del servidor multimedia**; Hubarr solo los envía al servidor, nunca los registra, y cierra de inmediato la sesión que abre el servidor: no conserva ningún token. Con Jellyfin, **Usar Quick Connect** muestra un código de seis cifras que hay que introducir en una aplicación de Jellyfin que ya tenga la sesión iniciada (menú **Quick Connect**); Hubarr abre la sesión en cuanto se aprueba el código, siempre que Quick Connect esté activado en el servidor. El código caduca a los 10 minutos.

- Solo las cuentas **vinculadas** pueden iniciar sesión así, y solo mientras su usuario esté **activo** en el servidor: un usuario desactivado o eliminado ya no puede iniciar sesión.
- Un vínculo solo abre una cuenta que no esté mejor protegida que la cuenta del servidor multimedia: una cuenta con **contraseña de Hubarr**, y un administrador que también inicia sesión con Plex o con inicio de sesión único, reciben **Esta cuenta de Hubarr está protegida** e inician sesión de la forma habitual. Un administrador importado desde Emby o Jellyfin, sin otra vía de entrada, sigue iniciando sesión con él. Vincular tu propia cuenta a un usuario de Emby o Jellyfin para el progreso de visualización nunca permite, por tanto, que ese usuario entre en ella.
- Una contraseña incorrecta, un usuario sin cuenta de Hubarr y un usuario desactivado reciben la misma respuesta, **Inicio de sesión rechazado**: Hubarr no revela si un nombre de usuario y una contraseña son válidos en el servidor multimedia.
- Los intentos están limitados igual que para el inicio de sesión con contraseña (5 intentos por nombre de usuario cada 15 minutos desde una misma dirección).
- **Recordarme** se aplica igual que con una contraseña; **Otros métodos de inicio de sesión** vuelve al formulario de correo electrónico.

## Inicio de sesión único (OpenID Connect)

Hubarr puede iniciar la sesión de las personas con un proveedor OpenID Connect: [Authentik](https://goauthentik.io/), [Authelia](https://www.authelia.com/), [Keycloak](https://www.keycloak.org/), [Pocket ID](https://pocket-id.org/) o cualquier otro. La tarjeta **Inicio de sesión único (OpenID Connect)** de **Ajustes → Usuarios** lo configura.

### Configurar el proveedor

1. En el proveedor, crea una aplicación (cliente) OpenID Connect para Hubarr:
   - **URI de redirección**: la **URI de redirección** que muestra la tarjeta de Hubarr (botón de copiar), por ejemplo `https://hubarr.example.com/api/auth/oidc/callback`;
   - tipo de concesión **authorization code**, ámbitos `openid profile email`;
   - un cliente **confidencial** con secreto (enviado con `client_secret_basic`, o `client_secret_post` si el proveedor solo acepta ese), o un cliente **público** sin secreto: Hubarr siempre usa PKCE (S256);
   - tokens de ID firmados con una clave asimétrica (RS256, PS256, ES256, EdDSA…): HS256 no se acepta.
2. En Hubarr, introduce la **URL del emisor (issuer)** (Hubarr lee `/.well-known/openid-configuration` a partir de ella), el **ID de cliente** y, para un cliente confidencial, el **Secreto de cliente**; opcionalmente un **Nombre del proveedor**, que se muestra en el botón (**SSO** si está vacío).
3. Activa **Iniciar sesión con el proveedor** y selecciona **Guardar**. Hubarr comprueba que el proveedor responde antes de guardar.

| Proveedor | URL del emisor                                               |
| --------- | ------------------------------------------------------------ |
| Authentik | `https://authentik.example.com/application/o/<application>/` |
| Authelia  | `https://auth.example.com`                                   |
| Keycloak  | `https://keycloak.example.com/realms/<realm>`                |
| Pocket ID | `https://id.example.com`                                     |

El secreto no vuelve a mostrarse nunca: deja el campo vacío para conservarlo, o marca **Borrar el secreto guardado**. La URI de redirección sigue la dirección que usa el navegador, [prefijo de ruta](./reverse-proxy.md#bajo-una-ruta-hubarr) incluido; si se accede a Hubarr a través de otra dirección, define la **URL pública** en [Ajustes → Notificaciones](./notificaciones.md), que entonces tiene prioridad.

### Iniciar sesión con el proveedor

La pantalla de inicio de sesión muestra **Iniciar sesión con** seguido del nombre del proveedor (por ejemplo **Iniciar sesión con Authentik**). Abre la página del proveedor en la misma pestaña; una vez que la persona ha iniciado sesión allí, vuelve a Hubarr y se abre su sesión. **Recordarme** se aplica igual que con una contraseña. Hubarr encuentra la cuenta:

1. por el identificador de la persona en el proveedor, una vez vinculada la cuenta;
2. si no, por una dirección de correo **verificada** (el `email_verified` del proveedor): la cuenta de Hubarr con esa dirección se vincula al proveedor, con su rol y acceso sin cambios, **solo si no es administrador y no tiene contraseña local** (una cuenta importada desde un servidor multimedia, por ejemplo). Una dirección que el proveedor no marca como verificada nunca vincula una cuenta;
3. una cuenta de administrador, o una cuenta con contraseña, nunca se vincula por su dirección: la pantalla de inicio de sesión pide a la persona que inicie sesión primero con su contraseña y que luego vincule su cuenta desde su perfil (ver más abajo);
4. si no, la persona ve que su solicitud se ha enviado, y la cuenta **queda pendiente de aprobación**.

### Vincular tu cuenta desde tu perfil

Cuando el inicio de sesión único está activado, la tarjeta **Inicio de sesión único** del perfil muestra **Vincular mi cuenta de Authentik** (con el nombre del proveedor). El botón abre la página del proveedor; una vez que la persona ha iniciado sesión allí, vuelve a su perfil, que muestra **Cuenta vinculada a Authentik**. A partir de entonces, **Iniciar sesión con Authentik** abre su sesión. Una cuenta del proveedor solo puede vincularse a una cuenta de Hubarr; **Vincular otra cuenta de Authentik** sustituye el vínculo.

### Aprobar cuentas

Una persona desconocida que inicia sesión crea una solicitud en **Pendientes de aprobación**, en la parte superior de la tarjeta, y los administradores reciben una vez la [notificación](./notificaciones.md#eventos) **Cuenta pendiente de aprobación**. La fila muestra el nombre y la dirección de correo enviados por el proveedor (**dirección no verificada** si no está verificada) y el último intento.

- **Aprobar** abre el rol y el acceso de la cuenta que se va a crear, igual que en una importación. La cuenta **no tiene contraseña local**, tiene la dirección de correo del proveedor si ninguna cuenta la usa todavía (si no, `oidc-<id>@oidc.invalid`, que puedes cambiar) y el nombre del proveedor.
- **Rechazar** elimina la solicitud; un nuevo intento de inicio de sesión crea otra.

Una cuenta vinculada muestra el nombre del proveedor en la lista, y **Solo inicio de sesión con Authentik** (con el nombre del proveedor) mientras no tenga contraseña local. Desactivar el inicio de sesión oculta el botón y rechaza cualquier inicio de sesión a través del proveedor; las cuentas vinculadas siguen vinculadas.

## Niveles de acceso

| Nivel         | Significado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ninguno**   | El servicio no aparece: ni entrada de menú, ni tarjeta en el panel, ni entradas en el calendario, ni resultados de búsqueda. Sus páginas llevan de vuelta a la página de inicio                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Personal**  | Plex, Emby y Jellyfin: el progreso de visualización de la propia cuenta, en la pestaña **Mi Plex** (**Mi Emby**, **Mi Jellyfin**) de la página del servicio y en el widget **Seguir viendo**; nada de las demás páginas del servidor (reproducciones, añadidos recientemente, bibliotecas, estadísticas, historial, usuarios). BookOrbit: las estadísticas de lectura de la propia cuenta (pestaña **Mi BookOrbit** de la página Actividad), con la clave personal de BookOrbit que guarda en su perfil; ninguna de las páginas de BookOrbit. Audiobookshelf: las estadísticas de escucha de la propia cuenta (pestaña **Mi Audiobookshelf** de la página Actividad), con la clave personal de Audiobookshelf que guarda en su perfil; ninguna de las páginas de Audiobookshelf |
| **Lectura**   | Consultar las páginas del servicio (biblioteca, cola, historial, indexadores, solicitudes…). Las páginas ocultan los botones de acción                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Solicitud** | Solo Seerr: **Lectura**, más solicitar películas y series desde [Descubrir](./descubrir.md#solicitar-con-seerr). La página de Seerr sigue en solo lectura y solo lista sus propias solicitudes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Escritura** | Además, actuar: añadir, editar, eliminar, lanzar una búsqueda, aprobar una solicitud, pausar una descarga…                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

- El acceso a Radarr y Sonarr se define **por instancia**: un usuario puede, por ejemplo, escribir en «Películas» y solo leer «Películas 4K».
- La lista de seguimiento pertenece a Descubrir: modificarla requiere **Escritura** en TMDB.
- Detener una reproducción de Tracearr requiere **Escritura** en Tracearr, al igual que los perfiles de usuario de Tracearr en la página [Actividad](./actividad.md#acceso); el progreso de visualización de los usuarios de un servidor multimedia requiere **Escritura** en ese servidor.
- **Personal** en Plex, Emby o Jellyfin prevalece: la cuenta no tiene entonces acceso a Tracearr ni a Tautulli, diga lo que diga su fila, ya que muestran las reproducciones de todos los usuarios de esos servidores.
- **Escritura** en Prowlarr gestiona los indexadores (añadir, editar, probar, activar, eliminar), busca en los indexadores y envía una release a un cliente de descarga, y lanza la sincronización de aplicaciones; con **Lectura**, la pestaña **Buscar** está oculta; los demás comandos de Prowlarr (copia de seguridad, comprobación de actualizaciones…) quedan para los administradores.
- Con **Lectura** en un cliente de descarga, sus detalles de torrent y Usenet no tienen acciones y los detalles de torrent ocultan las pestañas **Trackers** y **Pares** (las direcciones de los trackers llevan la passkey), en su página y en la página **Descargas**.
- Con **Lectura** en una instancia de Radarr, la página **Películas** oculta los avisos de Radarr (estado, indexadores, importaciones bloqueadas), y una colección lista sus películas sin el perfil de calidad ni la carpeta raíz usados para añadir las que faltan.
- Con **Lectura** en una instancia de Sonarr, la página **Series** oculta los avisos de Sonarr (estado, importaciones bloqueadas), y la pestaña **Archivos** de una serie lista sus archivos sin las acciones. Con **Lectura** en Radarr o Sonarr, la pestaña **Ajustes** de una película o serie está oculta.
- Con **Lectura**, el estado monitorizado de una película, serie, temporada o episodio sigue visible, pero no se puede cambiar.
- Algunas páginas quedan **reservadas a los administradores** sea cual sea el acceso: las páginas de ajustes y de sistema de cada servicio (administración de Radarr/Sonarr, ajustes y sistema de Prowlarr, usuarios, ajustes y tareas de Seerr) y todos los ajustes de Hubarr. En una pestaña **Servidor** de Radarr o Sonarr, la versión del servicio solo se muestra a los administradores.

Hubarr comprueba cada petición en el servidor: ocultar un botón es solo una comodidad; un usuario sin el permiso recibe un mensaje «No permitido».

## Usuario de Seerr para solicitudes

Una solicitud hecha desde Descubrir se envía a Seerr **como el usuario de Seerr vinculado a la cuenta de Hubarr**: se aplican los permisos de Seerr, la aprobación automática y la cuota de ese usuario. Cuando Seerr está configurado, **Editar** muestra **Usuario de Seerr para las solicitudes**:

- **Automático** (por defecto): el usuario de Seerr con la misma cuenta de Plex (cuentas importadas) o, si no, con la misma dirección de correo. El campo muestra a quién ha encontrado.
- Un usuario de Seerr elegido: siempre este.

Sin vínculo, la solicitud se envía solo con la clave de API de Seerr, como administrador de Seerr: Seerr la aprueba entonces como si fuera una solicitud propia.

## Cuenta de Tracearr

Cuando Tracearr está configurado, **Editar** muestra **Cuenta de Tracearr**: la cuenta de Tracearr cuyas reproducciones marcan películas y episodios como **Visto** para esta cuenta de Hubarr (ver [Tracearr](./tracearr.md#vistos)). Solo un administrador la elige, y una cuenta de Tracearr solo puede vincularse a una cuenta de Hubarr, así que nadie puede ver lo que ve otra persona. **Ninguna** la desvincula y olvida las reproducciones importadas.

## Usuarios de Emby y Jellyfin

Cuando Emby está configurado, **Editar** muestra **Usuario de Emby**: el usuario de Emby cuyo progreso de visualización aparece en la pestaña **Mi Emby** de la [página de Emby](./emby.md#en-la-pagina-actividad) para esta cuenta (**Ninguno** por defecto). Cuando Jellyfin está configurado, **Usuario de Jellyfin** hace lo mismo para la [página de Jellyfin](./jellyfin.md#en-la-pagina-actividad); cada servidor tiene su propio vínculo. Solo un administrador lo elige, así que nadie puede ver lo que está viendo otra persona. El mismo usuario también [inicia sesión con Emby o Jellyfin](#iniciar-sesion-con-emby-o-jellyfin) cuando está activado, por lo que un usuario del servidor solo puede vincularse a una cuenta. Plex no necesita esta elección: una cuenta importada desde Plex o que ha iniciado sesión con Plex ya está vinculada a su cuenta de Plex.

## Cambiar o eliminar una cuenta

- **Editar** cambia el correo electrónico, el nombre, el rol, el acceso, el usuario de Seerr, el usuario de Emby y el usuario de Jellyfin. El nuevo acceso se aplica de inmediato, sin volver a iniciar sesión.
- Una **nueva contraseña temporal** cierra las sesiones abiertas de la cuenta.
- **Eliminar** borra la cuenta y cierra sus sesiones. Eliminar una instancia de Radarr o Sonarr también elimina el acceso concedido a ella.
