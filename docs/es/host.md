# Host

La página **Host** muestra los recursos de la máquina que ejecuta Hubarr, leídos directamente desde el contenedor de Hubarr: nada que configurar, ningún servicio adicional, ningún acceso a Docker. Está reservada a los administradores y aparece en el menú lateral, en la sección **Infraestructura** (en **Más** en móvil).

## La página

- **Cabecera**: nombre del host, versión del kernel y tiempo de actividad de la máquina;
- **CPU**: modelo, anillo de uso medio, núcleos e hilos, uso más alto, núcleo más caliente cuando la máquina expone temperaturas por núcleo, **carga** en 1, 5 y 15 minutos, y un gráfico de barras del uso de cada hilo;
- **Memoria**: memoria total, repartida entre programas, caché y búferes (que se devuelven bajo demanda) y memoria libre, y después la swap usada;
- **Hubarr**: CPU de su contenedor (100 % = un núcleo), memoria de su contenedor frente a su límite, memoria del proceso y su heap de JavaScript, retraso del bucle de eventos (media y percentil 99), tamaño de la base de datos SQLite y tiempo de actividad;
- **Volúmenes**: cada sistema de archivos montado en el contenedor (`/data` primero, y después tus carpetas multimedia), contado una sola vez aunque esté montado varias veces, con su espacio usado, en naranja 10 puntos por debajo del umbral de alerta y en rojo por encima;
- **Temperaturas**: los sensores que expone la máquina (procesador, unidades NVMe, chipset…), coloreados según sus propios umbrales o, si no los tienen, según la alerta de temperatura;
- **Red**: una tarjeta por interfaz, con su dirección, el estado del enlace, las tasas actuales de entrada y salida y la última hora. Un administrador oculta una interfaz que no se usa con su botón **Ocultar** y vuelve a mostrarla desde los ajustes de la página;
- **Historial**: CPU (máquina y Hubarr), memoria (programas, swap y contenedor de Hubarr), temperatura de la CPU o red en 24 horas, 7 días o 30 días. Se toma una medida en cada comprobación de [monitorización](./monitorizacion.md) (cada minuto por defecto), se conserva 48 horas y después se promedia por hora y se conserva 30 días.

## Lo que ve el contenedor

Hubarr lee `/proc`, `/sys` y su cgroup, que cualquier contenedor puede leer. Algunas cifras dependen de cómo se inicia el contenedor:

- **Red**: con la red bridge por defecto, Hubarr solo ve **su propia** interfaz, y la página lo indica. Para seguir la red de la máquina, inicia el contenedor con `network_mode: host` (Compose) o `--network host`; las interfaces virtuales de Docker (`veth…`, `br-…`, `docker0`) se omiten entonces.
- **Volúmenes**: solo se listan las carpetas montadas en el contenedor. Monta tus carpetas multimedia (basta con solo lectura) para seguir su espacio.
- **Temperaturas**: proceden de `/sys/class/hwmon` (o `/sys/class/thermal`); una máquina virtual o algunos NAS no muestran ninguna, y la sección se oculta entonces.
- **CPU, memoria, carga y tiempo de actividad** son siempre los de la máquina.

```yaml
services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    network_mode: host # red de la máquina en la página Host
    volumes:
      - hubarr_data:/data
      - /mnt/media:/media:ro # espacio del volumen multimedia en la página Host
```

## Notificaciones

Con las [notificaciones](./notificaciones.md) configuradas, se envía una **Alerta del host** a los administradores:

- cuando la CPU, la memoria o la temperatura de la CPU se mantiene por encima de su umbral durante el tiempo elegido;
- cuando un volumen supera su umbral de llenado (como mucho una vez cada 6 horas por volumen).

El botón de ajustes de la página define los umbrales de CPU y memoria (90 % por defecto), la temperatura de la CPU (85 °C), el tiempo (10 minutos), el umbral de llenado de un volumen (90 %) y las interfaces de red mostradas (las ocultas también salen del total de red del historial).

## Página de inicio

Sin [TrueNAS](./truenas.md) ni [Glances](./glances.md), el widget **Carga del servidor** de la [página de inicio](./panel.md) toma el procesador y la red de la página Host.
