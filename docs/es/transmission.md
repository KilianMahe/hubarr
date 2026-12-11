# Conectar Transmission

Hubarr controla [Transmission](https://transmissionbt.com) a través de su API RPC, con la misma página que qBittorrent. Estas pantallas están reservadas a los administradores.

## Configurar el servicio

1. En Transmission, activa el acceso remoto (RPC) y, si quieres, un nombre de usuario y una contraseña.
2. En Hubarr, abre **Ajustes → Servicios → Transmission**, introduce la **URL** (por ejemplo `http://transmission:9091`) y, si los hay, el nombre de usuario y la contraseña. Una URL que termine en `/transmission`, `/transmission/rpc` o `/transmission/web` se acepta tal cual.
3. **Probar** comprueba la conexión; guarda.

## Diferencias con qBittorrent

La página se describe en la guía de [qBittorrent](./qbittorrent). Para Transmission:

- la **categoría** es la primera etiqueta del torrent; los filtros ofrecen las etiquetas encontradas en los torrents;
- **Pausar todo** y **Reanudar todo** actúan sobre toda la sesión;
- los detalles permiten **mover los datos de un torrent** y fijar sus límites de velocidad; la prioridad de los archivos se muestra pero no se puede editar;
- no hay etiquetas múltiples, ni inicio forzado, ni tarjeta de VPN.

## Solución de problemas

- **"Unable to reach Transmission"**: la URL no es accesible, o la dirección del contenedor de Hubarr no está en la lista blanca RPC de Transmission (`rpc-whitelist`).
- **401**: nombre de usuario o contraseña incorrectos.
