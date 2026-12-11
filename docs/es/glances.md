# Conectar Glances

[Glances](https://github.com/nicolargo/glances) es un monitor del sistema que ofrece sus mediciones a través de una API REST. Hubarr las lee para mostrar los recursos de una máquina **y de sus contenedores** en la página **Glances**, sin tocar nunca Docker directamente: Glances guarda el socket de Docker de su lado. La página está reservada a los administradores y aparece en el menú lateral, en la sección **Infraestructura** (en **Más** en el móvil), una vez configurado Glances.

## Requisitos

- **Glances 5.0 o posterior**, iniciado en modo servidor web (`glances -w`). Hubarr usa la API v5 (`/api/5`); un Glances más antiguo solo ofrece `/api/4` y la página indica entonces que se necesita Glances 5.
- Un solo Glances, es decir, una sola máquina, por ahora.

Un ejemplo de Compose que ve la red, los discos y los contenedores de la máquina:

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    network_mode: host # interfaces de red de la máquina
    environment:
      - GLANCES_OPT=-w # modo servidor web (API en el puerto 61208)
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro # contenedores (solo Glances)
      - /:/rootfs:ro # sistemas de archivos de la máquina
```

- Sin `network_mode: host`, Glances solo ve la red de su propio contenedor.
- Sin la raíz montada (`/:/rootfs:ro`), solo ve los archivos de su propio contenedor; los archivos que Docker monta en él (`/etc/hosts`, `/etc/hostname`, `/etc/resolv.conf`) siempre se excluyen.
- Glances en un contenedor da como nombre de host el ID del contenedor: define un **nombre de máquina** en los ajustes de la página.

Para proteger la API, inicia Glances con `--password` (y, opcionalmente, `--username`, `glances` por defecto).

## Configuración

En **Ajustes → Servicios externos → Glances**:

| Campo      | Valor                                                                |
| ---------- | -------------------------------------------------------------------- |
| URL        | Dirección de Glances, p. ej. `http://192.168.1.10:61208`             |
| Usuario    | Solo si lo cambiaste con `--username` (se usa `glances` por defecto) |
| Contraseña | Solo si Glances se inició con `--password`                           |

**Probar** llama a `/api/5/version`. Glances aparece entonces en la página [Monitorización](./monitorizacion.md) con su versión, y sus actualizaciones se comprueban en GitHub.

## La página

La **cabecera** muestra el nombre de la máquina, el sistema, el kernel, el tiempo en funcionamiento y la versión de Glances. La página tiene cuatro pestañas (la pestaña abierta se guarda en la dirección, así que un enlace la abre directamente).

### Recursos

- **CPU**: modelo, uso medio, núcleos e hilos, barras por hilo, núcleo más caliente y **carga** en 1, 5 y 15 minutos;
- **Memoria**: programas, caché (liberada a demanda), memoria libre y swap;
- **Volúmenes**: espacio usado de cada sistema de archivos;
- **Discos**: velocidades de lectura y escritura de cada disco completo (las particiones se excluyen);
- **Temperaturas**: los sensores de temperatura, con sus umbrales cuando son plausibles;
- **Tarjetas gráficas**: carga, memoria y temperatura, cuando Glances informa de alguna;
- **Red**: una tarjeta por interfaz real (las interfaces virtuales de Docker se excluyen), velocidades actuales y la última hora; **Ocultar** quita una interfaz que no se usa, que se puede volver a mostrar desde los ajustes;
- **Historial**: CPU, memoria (programas, swap y todos los contenedores), temperatura de la CPU o red en 24 horas, 7 días o 30 días. Glances solo conserva unas pocas horas: Hubarr toma una medición en cada comprobación de monitorización (cada minuto por defecto), la conserva 48 horas, luego la promedia por hora y la conserva 30 días.

### Contenedores

Nombre e imagen, estado, CPU (100 % = un núcleo), memoria, velocidades de red y de disco, tiempo en funcionamiento. La lista se filtra por nombre o imagen y se ordena por cualquier columna (un menú de ordenación en el móvil), primero los más exigentes.

### Procesos

Contadores de Glances (procesos, en ejecución, en espera, hilos) y, después, los procesos con su PID, nombre y línea de comandos, usuario, estado, CPU, memoria (residente, con su proporción del total al pasar el ratón), hilos y velocidades de disco. La búsqueda (nombre, comando, usuario o PID) y la ordenación se aplican a toda la lista; se muestran los 100 primeros.

### Alertas

Los umbrales que vigila Glances (CPU, carga, memoria, swap, volúmenes, sensores…), con sus propios umbrales:

- **En curso**: las mediciones que siguen por encima de su umbral, con su nivel, su valor y desde cuándo;
- **Historial**: los últimos cambios de nivel que guarda Glances (hasta 200, que se pierden cuando Glances se reinicia), del más reciente al más antiguo, con los procesos más exigentes en el momento de una alerta de CPU.

La página lee Glances cada 10 segundos mientras está abierta (con la frecuencia de actualización **Sistema** de los ajustes de visualización), un plugin cada vez; el sistema y el número de núcleos solo se vuelven a leer cada 10 minutos, y los procesos y las alertas solo mientras su pestaña está abierta.

## Página de inicio

Sin [TrueNAS](./truenas.md), el widget **Carga del servidor** de la [página de inicio](./panel.md) toma la CPU y la red de la página Glances; sin Glances tampoco, las de la página [Host](./host.md).
