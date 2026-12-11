# Conectar Deluge

Hubarr controla [Deluge](https://deluge-torrent.org) a través de la API JSON de su Web UI, con la misma página que qBittorrent. Estas pantallas están reservadas a los administradores.

## Configurar el servicio

1. Activa la **Web UI** de Deluge y anota su contraseña.
2. En Hubarr, abre **Ajustes → Servicios → Deluge**, introduce la **URL** (por ejemplo `http://deluge:8112`) y la contraseña.
3. **Probar** comprueba la conexión; guarda.

La Web UI debe estar conectada al demonio de Deluge: si no lo está, Hubarr la conecta al primer demonio conocido. Detrás de un proxy que autentica, deja la contraseña vacía.

## Diferencias con qBittorrent

La página se describe en la guía de [qBittorrent](./qbittorrent). Para Deluge:

- la **categoría** es la etiqueta del torrent (plugin _Label_);
- **Pausar todo** y **Reanudar todo** actúan sobre toda la sesión;
- los detalles permiten **mover los datos de un torrent** y definir sus límites de velocidad;
- no hay etiquetas múltiples, ni inicio forzado, ni tarjeta VPN.

## Solución de problemas

- **«La Web UI de Deluge no está conectada al demonio»**: inicia el demonio de Deluge, o conéctalo desde el gestor de conexiones de la Web UI.
- **Contraseña rechazada**: es la contraseña de la Web UI, no la del demonio.
