# Conectar Gluetun

[Gluetun](https://github.com/qdm12/gluetun) enruta qBittorrent a través de una VPN. Una vez conectado, Hubarr muestra una **tarjeta VPN** en la página de qBittorrent: estado del túnel, IP pública, país y ciudad, proveedor, puerto reenviado por la VPN y puerto de escucha de qBittorrent.

## Configurar el servicio

1. Activa el **servidor de control** de Gluetun (puerto 8000 por defecto). Si está protegido, crea una clave de API.
2. En Hubarr, abre **Ajustes → Servicios → Gluetun**, introduce la **URL** (por ejemplo `http://gluetun:8000`) y, si la hay, la clave de API.
3. Guarda: Gluetun no tiene prueba de conexión; la tarjeta VPN aparece en la página de qBittorrent.

## Sincronización del puerto

La insignia de la tarjeta compara el puerto reenviado por la VPN con el puerto de escucha de qBittorrent:

- **✓ Sincronizado**: qBittorrent escucha en el puerto reenviado;
- **✗ Desincronizado**: qBittorrent no ha recogido el puerto (comprueba el script o el contenedor que lo actualiza);
- **—**: el puerto reenviado o qBittorrent no está disponible.

La información se actualiza cada 30 segundos; una caída de Gluetun nunca impide que se cargue la página de qBittorrent.
