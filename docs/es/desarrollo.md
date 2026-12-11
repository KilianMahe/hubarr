# Desarrollar Hubarr

Guía para colaboradores: entorno, convenciones, pruebas y versiones. La organización del código se describe en [Arquitectura técnica](./arquitectura.md).

## Entorno: todo en Docker

Solo se necesitan **Docker Engine**, **Docker Compose v2**, `git` y `make`. Node, pnpm, Playwright y los navegadores viven en contenedores; no ejecutes `node` ni `pnpm` en el host.

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd Hubarr
make hooks   # make check-staged en cada commit (también lo activa cualquier comando make)
make dev     # API :7070, front end :5173, servicios simulados :7171, documentación :5174
```

Abre `http://localhost:5173`. El front end (Vite) y la API (`tsx watch`) se recargan en caliente; la base de datos de desarrollo vive en `data-dev/`. Los **servicios simulados** (`e2e/mocks`) imitan Radarr, Sonarr, Prowlarr, Bazarr, Seerr, los clientes de descarga, Tautulli, Tracearr, Emby, Plex y TMDB: por ejemplo, introduce `http://mocks:7171/radarr` con la clave `e2e-radarr-key`. `make stack` añade una stack real (Radarr, Sonarr, Prowlarr, qBittorrent, SABnzbd) para probar con las aplicaciones de verdad.

## Comandos

| Comando                                      | Efecto                                                                                              |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `make dev`, `make stack`, `make down`        | Entorno de desarrollo (con o sin stack real)                                                        |
| `make install`                               | Instala las dependencias (tras un cambio de `package.json`)                                         |
| `make sh`                                    | Shell en el contenedor `server`                                                                     |
| `make lint`, `make typecheck`, `make test`   | ESLint + Prettier, tipos, pruebas Vitest                                                            |
| `make check-fast`                            | Lint + tipos de todo el repositorio                                                                 |
| `make check-staged`                          | Hook de pre-commit: lint y formato de los archivos indexados (con caché), tipos incrementales       |
| `make check`                                 | Lint + tipos + pruebas + licencias                                                                  |
| `make scan`                                  | Análisis de vulnerabilidades con Trivy de las dependencias y de la imagen `hubarr:local`, a demanda |
| `make e2e`                                   | Construye la imagen y ejecuta Playwright en escritorio y móvil (`GREP=patrón` para filtrar)         |
| `make screenshots`                           | Regenera las capturas de la documentación y del README                                              |
| `make build`, `make prod`                    | Imagen `hubarr:local` y ejecución similar a producción                                              |
| `make db-generate NAME=…`, `make db-migrate` | Migración de Drizzle a partir de `schema.ts`, aplicarla                                             |
| `make openapi SERVICE=radarr`                | Regenera los tipos de un servicio a partir de su especificación OpenAPI                             |
| `make docs`                                  | Construye la documentación                                                                          |
| `make publish VERSION=x.y.z`                 | Construye y sube `naroner/hubarr:x.y.z` y `latest` (amd64 + arm64) a Docker Hub                     |
| `make smoke-arm64`                           | Arranca la imagen arm64 con emulación QEMU y comprueba su estado                                    |
| `make release VERSION=x.y.z`                 | Prepara una versión (ver más abajo)                                                                 |
| `make help`                                  | Todos los objetivos                                                                                 |

## Convenciones

- **TypeScript estricto**, sin `any` ni `@ts-ignore` sin justificación.
- **Contratos en `packages/shared`**: cada endpoint declara sus esquemas zod en `packages/shared/src/schemas`; el front end infiere sus tipos de esos mismos esquemas.
- **Ningún texto fijo** en el front end: claves i18n, traducidas en todos los idiomas admitidos (`packages/shared/src/i18n`, ver [Añadir un idioma](#anadir-un-idioma)). La regla ESLint `no-raw-text` lo impone. `apps/web/test/i18n-keys.test.ts` comprueba en ambos sentidos: toda clave que usa el código existe, y toda clave de los catálogos se usa en algún sitio (front end, servidor o paquete compartido); una clave que ya no se usa se elimina de todos los catálogos.
- **Errores de la API** con la forma `{ code, message?, service?, details? }`; mensajes traducidos en el cliente.
- **Seguridad**: cada ruta declara su política de acceso (si no, el servidor se niega a arrancar): `guardAdminModule()` en los módulos de administración de Hubarr, `guardServiceModule()` en los módulos de servicio (cada ruta declara `config.service`, y `config.permission` cuando el método HTTP no distingue lectura de escritura), `config.access: 'user'` solo para una ruta personal o un agregado que filtra por `request.access` (lista fijada en `route-policies.test.ts`), token CSRF en cada mutación, ninguna URL de servicio expuesta al navegador (imágenes a través de proxy).
- **Licencia**: cabecera `// SPDX-License-Identifier: AGPL-3.0-or-later` en cada archivo fuente (regla ESLint, corregible con `make lint-fix`). Licencias de dependencias aceptadas: MIT, Apache-2.0, ISC, BSD (comprobadas por `tools/check-licenses.js`).
- **Factorizar**: un solo módulo para la administración de Radarr/Sonarr, una sola vista para los clientes torrent.
- **Márgenes de página**: el contenedor de cada página lleva la clase `.hb-page` (`components/ds/design-system.css`), que aplica los mismos márgenes en todas partes: `--hb-page-margin` a los lados y arriba (8 px en móvil, 12 px en ordenador) y `--hb-page-margin-bottom` abajo (0 en móvil, 16 px en ordenador), definidos en `app/theme/theme.css`. Una página nunca define su propio relleno.
- Documentación de alto nivel y comentarios en **francés**, código e identificadores en **inglés**.
- Los **commits** siguen Conventional Commits, en francés, con un ámbito: `feat(radarr): …`, `fix(auth): …`.

## Añadir una integración

1. **Cliente** en `apps/server/src/integrations/<service>`, sobre `integrations/http` (tiempos de espera, disyuntor, autenticación, `UpstreamError`). Tipos generados desde OpenAPI cuando el servicio publica una especificación, esquemas zod en caso contrario.
2. **Configuración**: declara el servicio en `packages/shared/src/constants/services.ts` (campos, prueba de conexión).
3. **Esquemas** de los endpoints en `packages/shared/src/schemas/<service>.ts`.
4. **Módulo Fastify** en `apps/server/src/modules/<service>`: rutas, guardia de servicio y acceso (`guardServiceModule()`, `config.permission`), invalidación de la caché tras las mutaciones. En pantalla, oculta las acciones de escritura con `v-write` (o `useServiceAccess`).
5. **Pantalla** en `apps/web/src/features/<service>`, rutas y entradas de menú (ver [Dónde añadir una página o un enlace](#donde-anadir-una-pagina-o-un-enlace)), claves i18n en todos los idiomas.
6. **Servicio simulado** en `e2e/mocks/src/<service>` y una prueba Playwright.
7. **Página** en `docs/` (y `docs/fr/`).

## Dónde añadir una página o un enlace

La navegación tiene varios puntos de entrada, en escritorio y en móvil; una página o un enlace nuevos suelen tocar varios de ellos:

| Punto de entrada                         | Archivo                                                          | Función                                                                                                                                                                                                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ruta                                     | `apps/web/src/app/router/index.ts`                               | URL (conservada del original), título (`meta.titleKey`), acceso (`meta.requiresAdmin`, `meta.service`), pestañas móviles (`meta.bottomNav`), destino del botón atrás en móvil (`meta.backTo`); una redirección mantiene en funcionamiento una dirección antigua. |
| Entradas del menú lateral                | `apps/web/src/app/drawer.ts`                                     | Entradas de servicios y páginas, agrupadas por uso (Inicio, Biblioteca, Pipeline…), filtradas por configuración, visibilidad y acceso; las dibuja `components/SidebarNavList.vue`, compartido con la página **Más**.                                             |
| Marco del menú lateral                   | `apps/web/src/components/NavDrawer.vue`                          | Logotipo, búsqueda, cuenta, ajustes y cierre de sesión, fila inferior (Acerca de, claro/oscuro, contraer).                                                                                                                                                       |
| Página **Más** (móvil)                   | `apps/web/src/features/more/MoreView.vue`                        | Equivalente móvil del menú lateral: cuenta, búsqueda, las mismas secciones y después **Aplicación** (Ajustes, Acerca de, claro/oscuro).                                                                                                                          |
| Dock flotante (móvil)                    | `apps/web/src/app/mobile-nav.ts`                                 | Hasta cuatro entradas fijadas por cada cuenta (preferencia `dock`, elegidas entre las entradas del menú), después Más, y cuál está activa para una ruta.                                                                                                         |
| Pestañas de servicio (móvil)             | `apps/web/src/app/route-tabs.ts`                                 | Pestañas bajo el título de la página, a partir de `meta.bottomNav` (tipos en `app/navigation.ts`).                                                                                                                                                               |
| Secciones de Ajustes                     | `apps/web/src/features/settings/sections.ts`, `SettingsView.vue` | Grupos, secciones y sus rutas (`/admin/settings/<group>/<section>`).                                                                                                                                                                                             |
| Páginas de administración de un servicio | `apps/web/src/app/service-admin.ts`                              | Páginas de configuración y de sistema de Radarr, Sonarr, Prowlarr y Seerr, abiertas desde **Ajustes → Servicios**.                                                                                                                                               |

Comprueba el escritorio (menú desplegado y contraído) y el móvil (dock, **Más**, botón atrás), a 390 px, 1440 px y 1920 × 1080, en los temas claro y oscuro, y cubre el recorrido con una prueba Vitest (`apps/web/test/shell.test.ts` para el marco de la aplicación) y una prueba E2E específica.

## Añadir un idioma

La interfaz y la documentación se traducen por completo: no hay vuelta al inglés y una clave que falta hace fallar las pruebas.

1. **Lista**: añade el código BCP 47 a `SUPPORTED_LOCALES` (`packages/shared/src/constants/i18n.ts`), con su entrada en `LOCALE_INFO`: nombre nativo (selectores de idioma), unidades de tamaño (`octet` o `byte`) y carpeta de documentación (`<code>/`, o solo el idioma para un código regional: `pt/` para `pt-PT`). El código se usa tal cual para `Intl` (fechas, números, plurales): escribe `pt-PT`, no `pt`. Todo lo demás deriva de esta lista: esquemas de las peticiones, la preferencia `display_language`, los selectores de idioma del asistente de configuración y de **Ajustes → Idiomas**, la detección del idioma del navegador (`Accept-Language` y después `navigator.languages`), el enlace **Ayuda**.
2. **Catálogo**: `packages/shared/src/i18n/<code>.json`, una traducción completa de `en.json`, y su cargador en `catalogs.ts` (el tipo `Record<Locale, …>` rechaza un idioma que no lo tenga). `packages/shared/test/i18n.test.ts` comprueba la paridad estricta con el inglés: mismas claves, ninguna que falte o sobre, ningún mensaje vacío, mismos argumentos ICU, categorías de plural válidas para el idioma (`Intl.PluralRules`) y un caso `other` en todas partes.
3. **Documentación**: `docs/.vitepress/locales/<code>.js` (etiqueta, descripción, menú, barra lateral y etiquetas del tema, enlaces relativos a la carpeta del idioma), añadido a `LOCALES` en `docs/.vitepress/config.js`, y todas las páginas traducidas en `docs/<code>/`, con los nombres de página en el idioma, como en `docs/fr/`.
4. **Pruebas**: pruebas de `packages/shared` y después el E2E específico de idiomas (`make e2e GREP="nom natif"`); revisa las pantallas en el nuevo idioma (`?_locale=<code>` muestra una vista previa de una página sin guardar nada).

## Pruebas

- **Vitest**: `apps/server/test` (rutas mediante `fastify.inject`, clientes contra `MockAgent`, caché, base de datos en memoria) y `apps/web/test` (componentes con `@vue/test-utils`). Para ejecutar un subconjunto: `docker compose -f compose.dev.yml run --rm server sh -c 'cd apps/server && pnpm exec vitest run test/modules/web'`.
- **Playwright**: la imagen de producción real (`e2e-app`, base de datos nueva en memoria), la misma imagen bajo un prefijo de ruta (`e2e-app-prefix`) y los servicios simulados (`e2e-mocks`). Dos proyectos, escritorio (1440 px) y móvil (Pixel 7), además de comprobaciones de accesibilidad. `specs/screens.spec.ts` escribe capturas de referencia de las pantallas principales (`e2e/playwright/screenshots/`, el escritorio también en 1920 × 1080) y `make screenshots VERSION=x.y.z` las del README y la documentación (`specs/showcase.spec.ts`, 1920 × 1080 y 390 × 844).
- El hook de git (`make hooks`) ejecuta `make check-staged` antes de cada commit: ESLint (avisos incluidos) y Prettier, ambos con caché según el contenido de los archivos, solo sobre los archivos indexados, y una comprobación incremental de tipos de todos los paquetes. No lo eludas. `git clone` no copia `core.hooksPath`: cualquier comando `make` activa el hook en un clon donde falte, y también el inicio de una sesión de Claude Code (`.claude/settings.json`). Las herramientas leen la copia de trabajo: se avisa de un archivo modificado de nuevo después de `git add`, ya que su versión indexada no es la comprobada. La comprobación completa de tipos del front end (`vue-tsc`) necesita unos 3 GB: sus scripts suben el heap de Node a 4 GB (`NODE_OPTIONS`), ya que el límite por defecto (un cuarto de la memoria) es demasiado bajo en una máquina con menos de 16 GB; ESLint recibe el mismo límite, en `pnpm lint` y en el hook. Los volcados de memoria están desactivados en los contenedores de desarrollo (`ulimits` en `compose.dev.yml`): de lo contrario, un proceso de Node que se queda sin memoria escribiría un archivo `core.<pid>` de varios GB en el repositorio montado. `make check-fast` pasa el lint por todo el repositorio, para un cambio que podría romper un archivo que no has tocado. La batería completa (`pnpm check`) se ejecuta en la CI en cada pull request.
- **Vulnerabilidades**: `make scan` ejecuta Trivy sobre `pnpm-lock.yaml` y sobre la imagen de producción. Falla ante una vulnerabilidad HIGH o CRITICAL con corrección conocida en una dependencia de producción o en la imagen (`trivy.yaml`); las excepciones aceptadas van en `.trivyignore.yaml`, cada una con una justificación y una fecha de caducidad.

## Publicar una versión

```sh
make release VERSION=1.2.0
```

El objetivo comprueba que estás en `main` con el árbol limpio, ejecuta `make e2e` (la CI no ejecuta las pruebas de extremo a extremo, así que esta es su ejecución completa antes de una versión), mueve la sección "Unreleased" de `CHANGELOG.md` bajo la nueva versión, regenera los enlaces de comparación al final de `CHANGELOG.md` (`tools/changelog-links.sh`: `[Unreleased]` frente a la nueva versión, cada versión frente a la anterior) y después crea el commit (que incluye también las capturas de referencia de Playwright que `make e2e` acaba de regenerar en `e2e/playwright/screenshots`) y la etiqueta `v1.2.0`. No ejecuta `make check`, que la CI ya ejecutó en la pull request fusionada en `main`, ni construye la imagen de la versión, que construye la propia CI (`make prod` construye `hubarr:local` para probar la versión en local).

Subir la etiqueta (`git push origin main --follow-tags`) inicia el pipeline de publicación de la CI del proyecto, que lo publica todo: la imagen de Docker Hub (`1.2.0`, y `latest` salvo que la versión sea una preversión como `1.2.0-rc.1`, para amd64 y arm64, tras una prueba de humo de la imagen arm64 con emulación), el repositorio público de GitHub, la release de GitHub y la descripción de Docker Hub. Primero comprueba que la etiqueta está en `main`, que `package.json` y `CHANGELOG.md` llevan la versión, que el commit de la versión solo cambia lo que cambia `make release` y que el job `check` pasó en el commit de `main` del que parte. Cada paso puede volver a ejecutarse sin riesgo: una versión que ya está en GitHub se deja como está y la página de la release se actualiza. Una etiqueta que contiene `dryrun` (por ejemplo `v0.0.0-dryrun.1`), también sobre un commit de `main`, ejecuta el mismo pipeline sin publicar nada: construye la imagen para ambas arquitecturas, hace la prueba de humo de la arm64, comprueba el inicio de sesión en Docker Hub y el acceso de escritura a GitHub, y muestra las notas de la versión.

Los mismos pasos pueden ejecutarse a mano:

- `make publish VERSION=1.2.0`: Docker Hub, amd64 y arm64 en una sola imagen multiarquitectura (`DRY_RUN=1` construye sin subir). En una máquina amd64, arm64 necesita emulación QEMU, registrada una vez por máquina: `docker run --privileged --rm tonistiigi/binfmt --install arm64`;
- `make publish-github VERSION=1.2.0`: repositorio público de GitHub, un commit por versión (por SSH con el remoto `github`, o por HTTPS con `GITHUB_PUSH_TOKEN`; `DRY_RUN=1` comprueba el acceso sin subir);
- `GITHUB_TOKEN=… make github-release VERSION=1.2.0`: página de la release de GitHub a partir del changelog (`DRY_RUN=1` muestra una vista previa);
- `DOCKERHUB_TOKEN=… make dockerhub-description` (alcance del token "Read, Write, Delete"): descripción de Docker Hub a partir de `docker/DOCKERHUB.md`.
