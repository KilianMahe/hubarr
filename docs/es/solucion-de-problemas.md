# Solución de problemas y preguntas frecuentes

## Leer los registros

### Página de registros {#pagina-registros}

Los administradores encuentran las últimas 1.000 entradas de registro en la sección **Registros** de [Ajustes](./ajustes.md#registros) (`/admin/settings/system/logs`; la antigua dirección `/admin/logs` lleva ahí), sin abrir un terminal:

- filtra por nivel mínimo, por servicio y por texto (mensaje y detalles);
- haz clic en una entrada para ver sus detalles y cópiala como JSON con **Copiar** para adjuntarla a un informe de error;
- **Descargar** guarda las entradas filtradas como un archivo `.jsonl` (una entrada JSON por línea);
- la lista se actualiza cada 5 segundos mientras **Actualización automática** está activada.

Cuando falla una llamada a un servicio, la entrada indica el servicio y la instancia, el método y la ruta llamados, el estado HTTP o el código de error de red (`ECONNREFUSED`, `ENOTFOUND`, tiempo de espera agotado…), la duración y si Hubarr considera ahora el servicio inaccesible (`circuit: open`: las llamadas se omiten durante 10 segundos).

Los secretos se enmascaran antes de registrar nada, tanto en la página como en la salida del contenedor: las claves de API, los tokens, las contraseñas, las cabeceras `Authorization`, las cookies, las credenciales en las URL y los parámetros de URL sensibles (`apikey=`, `token=`…) se sustituyen por `[redacted]`.

Las entradas se guardan en memoria: empiezan de cero en cada reinicio. Por defecto, la página mantiene el mismo nivel que la consola (`HUBARR_LOG_LEVEL`, `warn`). Para conservar más detalle en la página sin hacer la consola más prolija, define `HUBARR_LOG_BUFFER_LEVEL=info`.

### Salida del contenedor

```sh
docker logs -f hubarr
```

Para obtener más detalle, define `HUBARR_LOG_LEVEL` como `info` o `debug` y reinicia el contenedor. En el nivel `debug`, Hubarr también registra la caché y los contadores en tiempo real.

## He olvidado mi contraseña

No hay restablecimiento por correo electrónico. Desde la máquina que aloja Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

El comando pide dos veces la nueva contraseña y después cierra todas las sesiones de la cuenta.

## "Demasiados intentos" al iniciar sesión

Tras 5 fallos en 15 minutos, el inicio de sesión se bloquea para esa cuenta y esa dirección IP hasta que termina la ventana; tras 10 intentos sobre la misma cuenta, desde cualquier dirección, cada nuevo intento espera un retraso que se duplica (1 s, 2 s, 4 s… hasta 1 minuto), salvo desde las direcciones desde las que la cuenta ha iniciado sesión en los últimos 30 días; el retraso se borra con un inicio de sesión correcto o tras 15 minutos sin intentos. Una sesión activa o `hubarr user:reset-password` siguen disponibles. Detrás de un proxy inverso (reverse proxy), comprueba que `HUBARR_TRUST_PROXY` cubre el proxy: si no, todos los visitantes parecen venir de la misma dirección, la del proxy.

## Un servicio aparece como inaccesible

1. Abre **Ajustes → Servicios** y haz clic en **Probar**: el mensaje indica la causa (servicio inaccesible, credenciales rechazadas, 403, 404, error del servicio, host rechazado por SABnzbd…).
2. La URL debe ser accesible **desde el contenedor de Hubarr**, no desde tu navegador. Si los servicios se ejecutan en la misma red Docker, usa el nombre del contenedor (`http://radarr:7878`); si no, la dirección IP de la máquina. `localhost` es el propio contenedor de Hubarr.
3. Tras una caída, Hubarr espera 10 segundos antes de volver a consultar un servicio: usa **Reintentar** en el banner para probar de inmediato.
4. Las direcciones link-local (`169.254.x.x`) y los esquemas distintos de `http`/`https` se rechazan por seguridad.

## El contenedor no arranca

| Mensaje                                                                 | Causa y solución                                                                                                                              |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `variables d'environnement invalides` (variables de entorno no válidas) | Una variable tiene un valor incorrecto: el mensaje la nombra                                                                                  |
| `EACCES` en `/data`                                                     | El contenedor se ejecuta con `user:` y no puede escribir en la carpeta: quita `user:` y define `PUID`/`PGID`, o `chown -R <uid>:<gid> ./data` |
| Base de datos más reciente que la aplicación                            | Has vuelto a una versión anterior: reinstala la reciente, o restaura `hubarr.db.bak`                                                          |

## Copia de seguridad y restauración

Todo el estado de Hubarr está en `/data` (el volumen `hubarr_data` por defecto): `hubarr.db` (base de datos), `hubarr.db.bak` (copia hecha antes de cada actualización del esquema) y `avatars/`.

```sh
docker compose stop
# Copia de seguridad del volumen en hubarr-data.tar.gz (carpeta actual)
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  tar czf /backup/hubarr-data.tar.gz -C /data .
# Restaurar
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* && tar xzf /backup/hubarr-data.tar.gz -C /data'
docker compose start
```

Compose antepone al volumen el nombre del proyecto (`docker volume ls` lo confirma); con una carpeta del host (`./data:/data`), basta con copiar esa carpeta mientras el contenedor está detenido.

La **exportación** de **Ajustes → Copia de seguridad** genera un archivo JSON con la configuración de los servicios y las preferencias, para importarlo en otra instalación.

## La aplicación no se instala en mi teléfono

Instalar una PWA requiere HTTPS. Consulta [Aplicación móvil](./aplicacion-movil.md).

## El feed iCal no se sincroniza en mi aplicación de calendario

El feed `/calendrier.ics` requiere una sesión de Hubarr: funciona en un navegador con la sesión iniciada, pero todavía no en las aplicaciones de calendario que no envían la cookie de sesión.
