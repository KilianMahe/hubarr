# Conectar NZBGet

Hubarr controla [NZBGet](https://nzbget.com) a través de su API JSON-RPC, con la misma página que SABnzbd. Estas pantallas están reservadas a los administradores.

## Configurar el servicio

1. En NZBGet, anota el nombre de usuario y la contraseña de control (_Settings → Security_).
2. En Hubarr, abre **Ajustes → Servicios → NZBGet**, introduce la **URL** (por ejemplo `http://nzbget:6789`), el nombre de usuario y la contraseña.
3. **Probar** comprueba la conexión; guarda.

## Diferencias con SABnzbd

La página se describe en la guía de [SABnzbd](./sabnzbd). Para NZBGet:

- la velocidad se indica por descarga; el tiempo restante es el de toda la cola;
- los motivos de fallo del historial (reparación, descompresión, duplicado…) se traducen;
- las categorías que se ofrecen al añadir proceden de la configuración de NZBGet.

## Solución de problemas

- **401**: nombre de usuario o contraseña incorrectos (la cuenta «restricted» no puede actuar sobre la cola).
