# Idiomas automáticos (Plex)

Plex recuerda la pista de audio y los subtítulos que elige cada usuario, pero episodio por episodio: pasar una serie a inglés con subtítulos en español en un episodio deja los siguientes con las pistas por defecto. Con los **idiomas automáticos**, Hubarr aplica la misma elección a los demás episodios de la serie, solo para ese usuario. La idea viene de [Plex-Auto-Languages](https://github.com/JourneyDocker/Plex-Auto-Languages) (MIT); Hubarr tiene su propia implementación.

Los ajustes están en **Ajustes → Automatización → Idiomas automáticos** (`/admin/settings/automation/plex-languages`, administradores). La función necesita el servicio [Plex](./plex.md) y está **desactivada por defecto**.

## Cómo funciona

- **Reproducción**: cuando alguien reproduce un episodio, Hubarr lee las pistas elegidas en él con el token de Plex de esa persona y configura las pistas correspondientes en los demás episodios de la serie. Los cambios de pista durante la reproducción también se tienen en cuenta. Una elección ya aplicada no se vuelve a aplicar.
- **Episodios nuevos** (opcional, activado por defecto): cuando Plex añade un episodio, cada usuario recibe las pistas del último episodio de la serie que vio, si el episodio nuevo está dentro del alcance indicado más abajo. Los usuarios que no han visto la serie no se tocan.
- **Usuarios**: el propietario del servidor y cada usuario con el que se comparte el servidor Plex, cada uno con su propio token (leído en plex.tv, nunca enviado al navegador). Las elecciones de cada usuario solo cambian sus propias pistas.

Hubarr escucha los eventos de Plex mediante una conexión WebSocket. Cuando la conexión no está disponible, comprueba en su lugar las reproducciones en curso cada 30 segundos; los episodios nuevos se configuran entonces en la siguiente reproducción. El estado se muestra bajo el título de la sección: **Escuchando a Plex**, **Conexión con Plex no disponible** o **Detenido**.

## Correspondencia de pistas

Para cada episodio, Hubarr elige la pista más parecida a la elegida:

- **Audio**: mismo idioma; una pista de audiodescripción o de comentarios solo si es lo que se eligió; después puntúan más el mismo códec, la misma disposición de canales y el mismo título. Cuando todas las candidatas tienen el mismo título, si se eligió una pista estéreo se prefiere una envolvente.
- **Subtítulos**: mismo idioma, subtítulos forzados si se eligieron forzados, SDH (para personas con discapacidad auditiva) si se eligieron SDH; después, el mismo título y códec. Con los subtítulos desactivados, solo se conservan los subtítulos forzados en el idioma del audio; si no, los subtítulos se desactivan.

Un episodio sin pista correspondiente conserva sus propias pistas.

## Ajustes

| Ajuste                          | Significado                                                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Episodios actualizados          | **Episodios siguientes de la serie** (por defecto), **Temporada completa** o **Serie completa**                          |
| Seguir también los subtítulos   | Desactivado: solo se traslada la pista de audio                                                                          |
| Configurar los episodios nuevos | Aplica las pistas del último episodio visto a los episodios recién añadidos                                              |
| Notificar cada cambio           | Envía una [notificación](./notificaciones.md) **Acción automática** por cada serie actualizada (desactivado por defecto) |
| Usuarios                        | Un interruptor por usuario de Plex: desactivado, sus pistas nunca se cambian                                             |

Una cuenta de Hubarr vinculada a Plex (consulta [Cuentas de Plex](./usuarios.md#cuentas-de-plex)) también puede desactivar la función para sí misma en **Perfil → Idiomas automáticos**; el interruptor aparece entonces desactivado en la lista de usuarios.

**Últimos cambios** lista los 20 últimos cambios: serie, usuario, pistas elegidas, episodio de referencia, desencadenante (reproducción o episodio nuevo) y número de episodios cambiados.
