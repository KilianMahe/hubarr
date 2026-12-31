# Conectar gpu-dashboard

[gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard) lee las tarjetas gráficas de un servidor Linux (NVIDIA, AMD e Intel) y ofrece sus medidas a través de una API REST. Hubarr las muestra en la página **Tarjeta gráfica** y en un widget de la página de inicio, por ejemplo para ver si una transcodificación usa realmente la tarjeta. La página está reservada a los administradores y aparece en el menú lateral, en la sección **Infraestructura** (en **Más** en el móvil), una vez configurado gpu-dashboard.

## Requisitos

gpu-dashboard se ejecuta en el servidor que tiene la tarjeta, y Hubarr debe poder acceder a él. Con una tarjeta NVIDIA:

```yaml
services:
  gpu-dashboard:
    image: ghcr.io/kilianmahe/gpu-dashboard:latest
    restart: unless-stopped
    init: true
    ports:
      - '7090:7090' # abierto a la red, para que Hubarr pueda acceder
    environment:
      NVIDIA_DRIVER_CAPABILITIES: utility
      GPU_DASHBOARD_PASSWORD: ${GPU_DASHBOARD_PASSWORD} # al menos 12 caracteres
      GPU_DASHBOARD_API_KEY: ${GPU_DASHBOARD_API_KEY} # al menos 24 caracteres
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

El ejemplo del proyecto solo abre el puerto en el propio servidor (`127.0.0.1:7090`): ábrelo como arriba si Hubarr se ejecuta en otro sitio o en otro contenedor. Para las tarjetas AMD e Intel (experimental) y todas las opciones, consulta la [documentación de gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard#readme).

## Configuración

En **Ajustes → Servicios externos → gpu-dashboard**:

| Campo     | Valor                                                         |
| --------- | ------------------------------------------------------------- |
| URL       | Dirección de gpu-dashboard, p. ej. `http://192.168.1.10:7090` |
| Clave API | El valor de `GPU_DASHBOARD_API_KEY`                           |

**Probar** llama a `/api/v1/version` con la clave. gpu-dashboard aparece entonces en la página [Monitorización](./monitorizacion.md) con su versión, y sus actualizaciones se comprueban en GitHub.

## La página

Para cada tarjeta, con su nombre y su controlador:

- **Uso**: carga de la tarjeta, codificación y decodificación de vídeo (un único motor de vídeo en Intel);
- **Memoria de vídeo**: usada, libre y total;
- **Estado**: temperatura (naranja 10 °C por debajo del umbral de alerta, rojo por encima), ventilador, consumo y frecuencias.

Una medida que la tarjeta no ofrece no se muestra, en lugar de mostrarse como cero: muchas tarjetas de consumo no indican su consumo, por ejemplo.

**Historial** dibuja el uso, el vídeo, la memoria, la temperatura o el consumo en 24 horas, 7 días o 30 días, para la tarjeta elegida en la lista si hay varias. Hubarr toma una medida en cada comprobación de la monitorización (cada minuto por defecto), la conserva 48 horas, luego calcula la media por hora y la conserva 30 días.

La página lee gpu-dashboard cada 10 segundos mientras está abierta (con la frecuencia de actualización **Sistema** de los ajustes de visualización). Cuando no se pueden leer las medidas, indica el motivo: inaccesible, clave rechazada o medidas congeladas desde hace más de 3 minutos.

## Notificaciones

Con las [notificaciones](./notificaciones.md) configuradas, se envía una **Alerta de la tarjeta gráfica** a los administradores cuando una tarjeta se mantiene por encima de su umbral de temperatura durante el tiempo elegido. El botón de ajustes de la página define el umbral (85 °C por defecto) y el tiempo (10 minutos).

## Página de inicio

El widget **Tarjeta gráfica** de la [página de inicio](./panel.md) muestra las mismas medidas, solo a los administradores.
