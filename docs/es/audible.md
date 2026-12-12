# Seguir los lanzamientos de Audible

La página **Audible** sigue series y audiolibros en el catálogo público de Audible: Hubarr te avisa cuando se anuncia un nuevo volumen de una serie, cuando sale un libro y cuando cambia su fecha de salida. Hubarr lee el catálogo público, así que no hace falta ni cuenta de Audible ni clave.

Cada cuenta tiene sus propios seguimientos. La página está en el menú lateral, en la sección **Bibliotecas** (en **Más** en el móvil), una vez activado Audible.

## Configuración

En **Ajustes → Servicios externos → Audible**:

| Ajuste                 | Valor                                                                                                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interruptor            | Activa el servicio. Audible está desactivado hasta que un administrador lo active.                                                                                                                                                            |
| Mercado predeterminado | El mercado de Audible propuesto en la búsqueda: `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` o `audible.co.jp`. Cada seguimiento conserva su mercado. |
| Comprobar seguimientos | Cada cuánto Hubarr comprueba los seguimientos: cada 1, 3, 6 (por defecto), 12 o 24 horas.                                                                                                                                                     |

**Probar** pide un producto al catálogo de `audible.com`. Hubarr debe alcanzar `api.audible.<mercado>` y las portadas en `m.media-amazon.com`; las portadas pasan siempre por Hubarr, el navegador nunca contacta con Amazon.

Para abrir la página a una cuenta que no es administradora, marca **Audible** en sus accesos (**Ajustes → Usuarios**; **Lectura** basta para seguir y dejar de seguir).

## Seguir una serie o un libro

**Seguir** abre una búsqueda en el mercado predeterminado (modificable en la ventana). Escribe un título, un autor, una serie, un ASIN o pega el enlace de una página de Audible (`https://www.audible.es/pd/…`): se usa directamente el ASIN del enlace.

Cada resultado se sigue tal cual: una **serie** o un **libro** suelto. Un libro que forma parte de una serie propone también **Seguir la serie**. Los resultados ya seguidos lo indican. Una cuenta puede seguir hasta 200 elementos.

Al añadir un seguimiento, Hubarr registra los volúmenes ya conocidos **sin notificar nada**: solo se envían los cambios posteriores.

## La página

La página tiene tres pestañas, conservadas en la dirección: **Seguimientos**, **Próximamente** y **Lanzamientos**.

Los seguimientos se muestran en una cuadrícula de portadas, como la biblioteca de Series. En cada portada, la insignia indica los volúmenes disponibles de los conocidos de una serie (con una barra de progreso), o el estado de un libro seguido solo; bajo la portada, el título y el próximo volumen anunciado con su fecha (si no, el autor). Si la última comprobación falló, la insignia indica **Error** (el motivo está en el detalle); el seguimiento se comprueba de nuevo en la siguiente pasada.

Un clic en una portada abre el detalle: autor, mercado, próximo volumen anunciado, hora de la última comprobación y los volúmenes, ordenados por número, cada uno con su estado: **Disponible**, **Anunciado** (fecha futura) o **Fecha desconocida**. **Abrir en Audible** abre la página del libro. **Comprobar** comprueba este seguimiento al instante; **Dejar de seguir** lo elimina. **Comprobar todo**, en la cabecera, comprueba todos tus seguimientos.

La pestaña **Próximamente** lista los 15 próximos volúmenes anunciados de tus seguimientos, del más cercano al más lejano; los que Audible aún no fecha van al final, con **Fecha desconocida**. La pestaña **Lanzamientos** lista los 15 últimos volúmenes salidos de tus seguimientos, del más reciente al más antiguo. Ambas muestran la serie, el autor y la fecha de salida; un clic abre el seguimiento, la flecha abre el libro en Audible.

### Chaptarr

Cuando [Chaptarr](./chaptarr.md) está configurado y tu cuenta puede leerlo, cada volumen muestra **En Chaptarr** (mismo ASIN, si no mismo título y autor) con un enlace a su ficha, o si no **Añadir a Chaptarr**, que abre la ventana de añadido habitual de Chaptarr, ya rellena con el título y el autor, como audiolibro. Nada se añade a Chaptarr automáticamente.

### Seguir desde Chaptarr

En la página de un libro de [Chaptarr](./chaptarr.md), **Seguir en Audible** (en **Más** en móvil) busca el libro en el mercado predeterminado (modificable en la ventana): por el ASIN que conoce Chaptarr, si no por título y autor. Si coinciden varias ediciones, elige la correcta. Sigue el propio libro o su serie. Una vez seguido el libro, solo o por su serie, el botón pasa a ser **Dejar de seguir en Audible**, con confirmación.

En la página de un autor, **Seguir en Audible** lista sus series encontradas en el mercado, con el número de tomos encontrados: marca las que quieras seguir y luego **Seguir**. Las series ya seguidas aparecen marcadas y en gris.

El botón solo aparece si Audible está activado y tu cuenta puede leer Audible y Chaptarr. Nuevas rutas: `GET /api/audible/chaptarr/livres/:id` y `GET /api/audible/chaptarr/auteurs/:id` (`market` opcional).

## Comprobaciones y notificaciones

En cada pasada, Hubarr lee una sola vez cada elemento seguido, aunque lo sigan varias cuentas, con una pausa de un segundo entre dos elementos. Se notifica:

- **Anunciado**: aparece un nuevo volumen en una serie o se anuncia un libro seguido (con su fecha prevista o «fecha desconocida»);
- **Disponible**: se alcanza la fecha de salida de un volumen (una sola vez);
- **Fecha de salida modificada**: cambia la fecha conocida de un volumen por venir (fecha antigua → nueva).

Las fechas posteriores a 2100, que Audible usa para los libros sin fecha, cuentan como desconocidas. Un duplicado sin fecha de un volumen que ya tiene una ficha fechada se ignora.

El evento se llama **Lanzamiento en Audible**:

- va a las **notificaciones del navegador** de la cuenta que sigue el elemento, en cada dispositivo donde **Lanzamiento en Audible** está marcado (**Perfil → Notificaciones**). Los dispositivos nuevos lo tienen marcado; uno suscrito antes debe marcarlo;
- los seguimientos de los **administradores** van también a los [canales](./notificaciones.md) (ntfy, Discord, Pushover, webhook) que marcaron **Lanzamiento en Audible** en **Ajustes → Notificaciones**.

Cada notificación lleva la portada, abre la página Audible de Hubarr y añade un botón **Abrir en Audible** (acción ntfy, enlace en Discord, URL de Pushover, campo `link` del webhook). Los accesos se comprueban de nuevo en cada envío.
