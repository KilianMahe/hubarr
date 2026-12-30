# Conectar TrueNAS

Hubarr sigue tu servidor [TrueNAS SCALE](https://www.truenas.com/truenas-scale/): CPU, memoria y temperatura, pools ZFS y sus discos, alertas activas, y te avisa cuando algo va mal. Se admiten TrueNAS **24.10 y posteriores**.

## Configurar el servicio

1. En TrueNAS, crea una clave de API: **menú de usuario (arriba a la derecha) → API Keys → Add**. Copia la clave (`1-…`), solo se muestra una vez.
2. En Hubarr, abre **Ajustes → Servicios → TrueNAS** e introduce:
   - la **URL** de la interfaz web de TrueNAS, **en https** (por ejemplo `https://truenas.local`);
   - la **clave de API**;
   - con TrueNAS 25.04 y posteriores, el **usuario de la clave** (la cuenta de TrueNAS a la que pertenece la clave). Puede quedarse vacío con la 24.10.
3. TrueNAS usa por defecto un certificado autofirmado: marca **Aceptar un certificado autofirmado**. La conexión sigue cifrada, pero el certificado no se comprueba, así que resérvalo para tu red local.
4. **Probar** comprueba la conexión; guarda.

::: warning Usa https
TrueNAS revoca una clave de API recibida sin cifrar. Con una dirección `http://`, Hubarr muestra un aviso en los ajustes y en la página de TrueNAS: cambia a `https://`.
:::

Hubarr se comunica con TrueNAS mediante su API WebSocket. Primero prueba la API de TrueNAS 25.04 y posteriores (`/api/current`) y, si no, recurre por sí solo a la API heredada de la 24.10 (`/websocket`). La conexión permanece abierta y se reabre tras un corte (al cabo de 1 segundo, y después cada vez más tarde hasta un minuto). Cuando actualizas TrueNAS, no hay que cambiar nada en Hubarr.

## La página

**TrueNAS** aparece en el menú lateral, en la sección **Infraestructura**. La página muestra:

- **Cabecera**: nombre del servidor, versión de TrueNAS, tiempo en marcha (y **API heredada (24.10)** cuando se usa esa);
- **CPU**: modelo, anillo de uso medio, núcleos e hilos, uso más alto (y cuántos hilos lo alcanzan), núcleo más caliente y un gráfico de barras con el uso de cada hilo y la temperatura de cada núcleo;
- **Memoria**: memoria total, repartida entre memoria libre, la caché ZFS (que se devuelve bajo demanda) y servicios;
- **Red**: una tarjeta por interfaz, con su dirección IPv4, el estado del enlace, las velocidades actuales de entrada y salida y la última hora (un punto cada 30 segundos). Un administrador oculta una interfaz sin usar con su botón **Ocultar**, y la vuelve a mostrar desde los ajustes de la página;
- **Pools**: una tarjeta por pool, con su estado, el anillo de espacio usado, la topología de datos (por ejemplo **2 × RAIDZ1 · 3 discos por vdev**), la capacidad útil y el espacio libre (del dataset raíz del pool, sin la paridad, como en TrueNAS), el último scrub y su duración (o el scrub o resilver en curso), y después los discos con errores, los vdevs de datos, cachés, logs, repuestos y discos;
- **Historial**: CPU, memoria (caché ZFS, servicios y total usado, como tamaños de memoria), temperatura, red (velocidades de entrada y salida de todas las interfaces) o discos (lectura y escritura totales de todos los discos) en 24 horas o 7 días, como gráfico de área. Se toma una medida en cada comprobación de la [monitorización](./monitorizacion.md) (cada minuto por defecto) y se guarda 7 días;
- **Discos**: cada disco con su tipo (HDD y velocidad de rotación, SSD), modelo, número de serie, tamaño, pool, temperatura (naranja y después roja por encima de 45 / 55 °C para un disco duro, 60 / 70 °C para un SSD; desconocida para un disco en reposo) y su estado y errores en su pool. Una tabla en ordenador, una tarjeta por disco en móvil; se actualiza como máximo una vez por minuto;
- **Alertas**: las alertas activas de TrueNAS, de la más grave a la menos grave (se omiten las descartadas). Un administrador descarta una alerta con su botón **Descartar alerta** (la cruz), como en TrueNAS; **Deshacer** en el mensaje que aparece a continuación la restaura. Las alertas que TrueNAS no permite descartar no tienen botón. Para descartar se necesita una clave de API con permiso para modificar las alertas (por ejemplo, una clave de una cuenta de administrador completo); si no, Hubarr lo indica y no cambia nada.

La página respeta los derechos de la cuenta sobre TrueNAS (**Ajustes → Usuarios**).

## Monitorización y notificaciones

TrueNAS forma parte de la [monitorización](./monitorizacion.md): estado, latencia, versión instalada, disponibilidad y **actualización disponible** cuando TrueNAS ofrece una.

Con las [notificaciones](./notificaciones.md) configuradas, se envía una notificación **Alerta de TrueNAS**:

- cuando un pool deja de estar en buen estado (degradado, averiado…);
- por cada alerta crítica de TrueNAS (critical, alert, emergency);
- cuando la CPU o la memoria se mantienen por encima de su umbral durante el tiempo elegido.

Una alerta crítica y un estado de pool se notifican **una vez**, cuando aparecen: sin recordatorio mientras duran, incluso después de reiniciar Hubarr. Un pool que vuelve a estar en buen estado, o una alerta resuelta o descartada (en Hubarr o en TrueNAS), se olvida: se notifica de nuevo si vuelve, igual que un pool que cambia de estado (degradado y después averiado).

El botón de ajustes de la página (administradores) define los umbrales de CPU y memoria (90 % por defecto), el tiempo (10 minutos por defecto) y las interfaces de red mostradas (las ocultas también salen del total de red del historial).

## Solución de problemas

- **"TrueNAS no responde"**: comprueba la dirección y que la interfaz web sea accesible desde el contenedor de Hubarr. Con `https`, un certificado autofirmado necesita **Aceptar un certificado autofirmado**.
- **"La clave de API de TrueNAS no tiene permiso para descartar alertas"**: la clave puede leer TrueNAS pero no modificar las alertas; usa una clave de una cuenta con acceso de escritura a las alertas.
- **"Clave de API rechazada"**: la clave se ha revocado (¿usada por `http`?) o está mal escrita; con TrueNAS 25.04 y posteriores, rellena el usuario de la clave.
