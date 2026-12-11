# Sugerencias de limpieza

Es fácil olvidarse de las películas y series que ocupan espacio sin que nadie las vea, o que todo el mundo ya ha visto. La página **Limpieza** (`/nettoyage`, administradores) las enumera, ordenadas por el espacio que liberarían, y te permite eliminarlas, dejar de monitorizarlas o excluirlas. **Nunca se elimina nada automáticamente**: cada acción se confirma.

La página es la pestaña **Limpieza** de la página **Mantenimiento**, al final de la sección **Biblioteca** del menú lateral (en móvil: **Más › Biblioteca › Mantenimiento**), para los administradores con Radarr o Sonarr. La otra pestaña es [Archivos huérfanos](./archivos-huerfanos.md).

## De dónde vienen las reproducciones

- **Tracearr**: las reproducciones que Hubarr copia de Tracearr para las cuentas vinculadas a un usuario de Tracearr (ver [Tracearr](./tracearr.md)).
- **Plex**: el estado "visto" y la última reproducción de cada usuario del servidor Plex (propietario y usuarios con acceso compartido), leídos con el token propio de cada usuario.

Al menos una de ellas debe estar configurada: sin reproducciones, todos los títulos parecerían no vistos, así que la página no muestra nada. Emby y Tautulli no se usan.

## Reglas

Se definen en **Ajustes › Automatización › Limpieza**:

- **Sugerir lo que no se ha visto desde hace mucho tiempo** (activada por defecto, 12 meses): ninguna reproducción de nadie durante N meses. No se sugiere un título añadido durante ese periodo, ni una serie con un episodio emitido durante ese periodo (una temporada nueva aún no ha tenido tiempo de verse).
- **Sugerir lo que todas las cuentas elegidas han visto por completo** (desactivada por defecto): elige cuentas de Hubarr vinculadas a Plex o Tracearr. Una película debe haberla visto cada una de ellas; una serie se sugiere entera cuando han visto todas las temporadas que hay en disco (sin contar los especiales) y, si no, temporada a temporada. Una cuenta cuenta como si hubiera visto un título cuando cualquiera de sus fuentes lo indica. Si a una cuenta elegida no le queda ninguna fuente, la regla no sugiere nada y la página lo indica.

Protecciones, que mantienen un título fuera de la lista:

- **Etiquetas protegidas**: etiquetas de Radarr y Sonarr, por nombre (sin distinguir mayúsculas y minúsculas);
- **Solicitudes de Seerr respetadas**: un título solicitado en Seerr hace menos de N días (30 por defecto, 0 para desactivarlo). Si Seerr no responde, el cálculo falla en lugar de sugerir un título que se acaba de solicitar;
- **Títulos excluidos**: títulos que has excluido de la página; quita uno de la lista para volver a verlo. Excluir una serie también abarca sus temporadas.

## Cálculo

El cálculo se ejecuta en segundo plano como la tarea programada **Sugerencias de limpieza** (**Ajustes › Automatización › Tareas**, desactivada por defecto, desde cada hora hasta cada 24 horas), o desde **Recalcular** en la página. El resultado se conserva hasta el siguiente cálculo. Si una fuente configurada (Plex, Seerr) no responde, el cálculo falla y se mantiene el resultado anterior, con un aviso: una vista parcial podría hacer que títulos vistos parecieran no vistos. Una instancia de Radarr o Sonarr inaccesible se omite y se menciona en un aviso.

## La página

- Cabecera: cuándo se calculó el resultado, **Recalcular** y un botón hacia las reglas.
- Indicadores: espacio recuperable, número de sugerencias, nunca vistos, vistos por todos (los dos últimos filtran la lista). Dos filtros: **Todo / Películas / Series** (las temporadas cuentan como series; los indicadores lo siguen) y **Todo / Nunca vistos / Vistos por todos**. La lista muestra 50 títulos por página.
- Una línea por título (o temporada): póster, instancia, año, última reproducción y quién lo vio, el motivo, **No monitorizado** cuando el título ya no está monitorizado, y su tamaño. Toca una línea para seleccionarla; el menú de una línea abre la página del título o lanza una acción.
- Con una selección, la barra de selección flotante muestra el tamaño seleccionado y aplica **Eliminar**, **Dejar de monitorizar** o **Excluir** a todos los títulos seleccionados, uno tras otro.

## Acciones

Cada acción abre una confirmación con la lista de los títulos afectados:

- **Eliminar**: quita la película o la serie de Radarr o Sonarr, con sus archivos (**Eliminar también los archivos**, marcado por defecto) y, si lo marcas, sus solicitudes de Seerr. Una **temporada** siempre pierde sus archivos, y antes se deja de monitorizar para que no vuelvan; la serie se queda.
- **Dejar de monitorizar**: Radarr o Sonarr dejan de buscar una nueva release (para una temporada: solo esa temporada). Los archivos se quedan.
- **Excluir**: el título deja de sugerirse (ver **Títulos excluidos** más arriba).

Cada acción queda anotada en el [registro de actividad](./ajustes.md#registro-de-actividad) (**Título eliminado (limpieza)**, **Título dejado de monitorizar (limpieza)**, **Título excluido de la limpieza**), con el título, la instancia y, para una eliminación, las opciones y el tamaño.
