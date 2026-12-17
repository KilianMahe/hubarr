# Developing Hubarr

Contributor guide: environment, conventions, tests and releases. The code layout is described in [Technical architecture](./architecture.md).

## Environment: everything in Docker

Only **Docker Engine**, **Docker Compose v2**, `git` and `make` are needed. Node, pnpm, Playwright and the browsers live in containers; do not run `node` or `pnpm` on the host.

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd Hubarr
make hooks   # make check-staged on each commit (also enabled by any make command)
make dev     # API :7070, front end :5173, fake services :7171, docs :5174
```

Open `http://localhost:5173`. The front end (Vite) and the API (`tsx watch`) hot reload; the development database lives in `data-dev/`. The **fake services** (`e2e/mocks`) mimic Radarr, Sonarr, Prowlarr, Bazarr, Seerr, the download clients, Tautulli, Tracearr, Emby, Plex and TMDB: for example, enter `http://mocks:7171/radarr` with the key `e2e-radarr-key`. `make stack` adds a real stack (Radarr, Sonarr, Prowlarr, qBittorrent, SABnzbd) to test against the actual applications.

## Commands

| Command                                      | Effect                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| `make dev`, `make stack`, `make down`        | Development environment (with or without a real stack)                                  |
| `make install`                               | Install dependencies (after a `package.json` change)                                    |
| `make sh`                                    | Shell in the `server` container                                                         |
| `make lint`, `make typecheck`, `make test`   | ESLint + Prettier, types, Vitest tests                                                  |
| `make check-fast`                            | Lint + types of the whole repository                                                    |
| `make check-staged`                          | Pre-commit hook: lint and format of staged files (cached), incremental types            |
| `make check`                                 | Lint + types + tests + licenses                                                         |
| `make scan`                                  | Trivy vulnerability scan of the dependencies and of the `hubarr:local` image, on demand |
| `make e2e`                                   | Build the image then run Playwright on desktop and mobile (`GREP=pattern` to filter)    |
| `make screenshots`                           | Regenerate the documentation and README screenshots                                     |
| `make build`, `make prod`                    | `hubarr:local` image and production-like run                                            |
| `make db-generate NAME=…`, `make db-migrate` | Drizzle migration from `schema.ts`, apply                                               |
| `make openapi SERVICE=radarr`                | Regenerate a service's types from its OpenAPI specification                             |
| `make docs`                                  | Build the documentation                                                                 |
| `make publish VERSION=x.y.z`                 | Build and push `naroner/hubarr:x.y.z` and `latest` (amd64 + arm64) to Docker Hub        |
| `make smoke-arm64`                           | Start the arm64 image under QEMU emulation and check its health                         |
| `make release VERSION=x.y.z`                 | Prepare a release (see below)                                                           |
| `make help`                                  | Every target                                                                            |

## Conventions

- **Strict TypeScript**, no `any` or `@ts-ignore` without a justification.
- **Contracts in `packages/shared`**: every endpoint declares its zod schemas in `packages/shared/src/schemas`; the front end infers its types from the same schemas.
- **No hard-coded text** in the front end: i18n keys, translated in every supported language (`packages/shared/src/i18n`, see [Adding a language](#adding-a-language)). The `no-raw-text` ESLint rule enforces it. `apps/web/test/i18n-keys.test.ts` checks both ways: every key the code uses exists, and every key of the catalogs is used somewhere (front end, server or shared package); a key no longer used is removed from every catalog.
- **API errors** shaped as `{ code, message?, service?, details? }`; messages translated client side.
- **Security**: every route declares its access policy (the server refuses to start otherwise): `guardAdminModule()` on Hubarr's administration modules, `guardServiceModule()` on service modules (each route declares `config.service`, and `config.permission` when the HTTP method does not tell read from write), `config.access: 'user'` only for a personal route or an aggregate that filters by `request.access` (pinned list in `route-policies.test.ts`), CSRF token on every mutation, no service URL exposed to the browser (proxied images).
- **License**: `// SPDX-License-Identifier: AGPL-3.0-or-later` header in every source file (ESLint rule, fixable with `make lint-fix`). Accepted dependency licenses: MIT, Apache-2.0, ISC, BSD (checked by `tools/check-licenses.js`).
- **Factor out**: one module for Radarr/Sonarr administration, one view for the torrent clients.
- **Page margins**: every page's container carries the `.hb-page` class (`components/ds/design-system.css`), which applies the same margins everywhere: `--hb-page-margin` on the sides and at the top (8 px on mobile, 12 px on a computer) and `--hb-page-margin-bottom` at the bottom (0 on mobile, 16 px on a computer), defined in `app/theme/theme.css`. A page never sets its own padding.
- High-level documentation and comments in **French**, code and identifiers in **English**.
- **Commits** follow Conventional Commits, in French, with a scope: `feat(radarr): …`, `fix(auth): …`.

## Adding an integration

1. **Client** in `apps/server/src/integrations/<service>`, on `integrations/http` (timeouts, circuit breaker, authentication, `UpstreamError`). Types generated from OpenAPI when the service publishes a spec, zod schemas otherwise.
2. **Configuration**: declare the service in `packages/shared/src/constants/services.ts` (fields, connection test).
3. **Schemas** of the endpoints in `packages/shared/src/schemas/<service>.ts`.
4. **Fastify module** in `apps/server/src/modules/<service>`: routes, service guard and access (`guardServiceModule()`, `config.permission`), cache invalidation after mutations. On screen, hide write actions with `v-write` (or `useServiceAccess`).
5. **Screen** in `apps/web/src/features/<service>`, routes and menu entries (see [Where to add a page or a link](#where-to-add-a-page-or-a-link)), i18n keys in every language.
6. **Fake service** in `e2e/mocks/src/<service>` and a Playwright test.
7. **Page** in `docs/` (and `docs/fr/`).

## Where to add a page or a link

Navigation has several entry points, desktop and mobile; a new page or link usually touches several of them:

| Entry point                      | File                                                             | Role                                                                                                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route                            | `apps/web/src/app/router/index.ts`                               | URL (kept from the original), title (`meta.titleKey`), access (`meta.requiresAdmin`, `meta.service`), mobile tabs (`meta.tabs`), mobile back target (`meta.backTo`); a redirect keeps a former address working. |
| Side menu entries                | `apps/web/src/app/drawer.ts`                                     | Service and page entries, grouped by use (Home, Library, Pipeline…), filtered by configuration, visibility and access; drawn by `components/SidebarNavList.vue`, shared with the **More** page.                 |
| Side menu chrome                 | `apps/web/src/components/NavDrawer.vue`                          | Logo, search, account, settings and logout, bottom row (About, light/dark, collapse).                                                                                                                           |
| **More** page (mobile)           | `apps/web/src/features/more/MoreView.vue`                        | Mobile counterpart of the side menu: account, search, the same sections, then **App** (Settings, About, light/dark).                                                                                            |
| Floating dock (mobile)           | `apps/web/src/app/mobile-nav.ts`                                 | Up to four entries pinned by each account (preference `dock`, picked among the menu entries), then More, and which one is active for a route.                                                                   |
| Service tabs (mobile)            | `apps/web/src/app/route-tabs.ts`                                 | Tabs under the page title, from `meta.tabs` (types in `app/navigation.ts`).                                                                                                                                     |
| Settings sections                | `apps/web/src/features/settings/sections.ts`, `SettingsView.vue` | Groups, sections and their paths (`/admin/settings/<group>/<section>`).                                                                                                                                         |
| A service's administration pages | `apps/web/src/app/service-admin.ts`                              | Configuration and system pages of Radarr, Sonarr, Prowlarr and Seerr, opened from **Settings → Services**.                                                                                                      |

Check desktop (expanded and collapsed menu) and mobile (dock, **More**, back button), at 390 px, 1440 px and 1920 × 1080, in the light and dark themes, and cover the path with a Vitest test (`apps/web/test/shell.test.ts` for the shell) and a targeted E2E test.

## Adding a language

The interface and the documentation are translated as a whole: there is no fallback to English, a missing key fails the tests.

1. **List**: add the BCP 47 code to `SUPPORTED_LOCALES` (`packages/shared/src/constants/i18n.ts`), with its entry in `LOCALE_INFO`: native name (language pickers), size units (`octet` or `byte`) and documentation folder (`<code>/`, or the bare language for a regional code: `pt/` for `pt-PT`). The code is used as is for `Intl` (dates, numbers, plurals): write `pt-PT`, not `pt`. Everything else derives from this list: request schemas, the `display_language` preference, the language pickers of the setup wizard and of **Settings → Languages**, browser language detection (`Accept-Language`, then `navigator.languages`), the **Help** link.
2. **Catalog**: `packages/shared/src/i18n/<code>.json`, a full translation of `en.json`, and its loader in `catalogs.ts` (the `Record<Locale, …>` type refuses a language without one). `packages/shared/test/i18n.test.ts` checks strict parity with English: same keys, none missing or extra, no empty message, same ICU arguments, plural categories valid for the language (`Intl.PluralRules`) and an `other` case everywhere.
3. **Documentation**: `docs/.vitepress/locales/<code>.js` (label, description, menu, sidebar and theme labels, links relative to the language folder), added to `LOCALES` in `docs/.vitepress/config.js`, and every page translated under `docs/<code>/`, with page names in the language, as in `docs/fr/`.
4. **Tests**: `packages/shared` tests, then the targeted language E2E (`make e2e GREP="nom natif"`); check the screens in the new language (`?_locale=<code>` previews a page without saving anything).

## Tests

- **Vitest**: `apps/server/test` (routes via `fastify.inject`, clients against `MockAgent`, cache, in-memory database) and `apps/web/test` (components with `@vue/test-utils`). To run a subset: `docker compose -f compose.dev.yml run --rm server sh -c 'cd apps/server && pnpm exec vitest run test/modules/web'`.
- **Playwright**: the real production image (`e2e-app`, fresh in-memory database), the same image under a path prefix (`e2e-app-prefix`) and the fake services (`e2e-mocks`). Two projects, desktop (1440 px) and mobile (Pixel 7), plus accessibility checks. `specs/screens.spec.ts` writes reference screenshots of the main screens (`e2e/playwright/screenshots/`, desktop also in 1920 × 1080) and `make screenshots VERSION=x.y.z` the README and documentation ones (`specs/showcase.spec.ts`, 1920 × 1080 and 390 × 844).
- The git hook (`make hooks`) runs `make check-staged` before each commit: ESLint (warnings included) and Prettier, both cached by file content, on the staged files only, and an incremental type check of every package. Do not bypass it. `core.hooksPath` is not copied by `git clone`: any `make` command enables the hook in a clone where it is missing, and so does the start of a Claude Code session (`.claude/settings.json`). The tools read the working copy: a file changed again after `git add` is reported, since its staged version is not the one checked. The full type check of the front end (`vue-tsc`) needs about 3 GB: its scripts raise the Node heap to 4 GB (`NODE_OPTIONS`), the default limit (a quarter of the memory) being too low on a machine with less than 16 GB; ESLint gets the same limit, in `pnpm lint` and in the hook. `pnpm lint` and `pnpm lint:fix` run ESLint on 4 threads (`--concurrency=4`): its type-aware rules compute the types of the whole repository, about 4 minutes on a single thread against 1.5 minutes on 4, at the cost of about 13 GB of memory at peak (each thread has its own 4 GB heap limit). Core dumps are disabled in the development containers (`ulimits` in `compose.dev.yml`): a Node process that runs out of memory would otherwise write a `core.<pid>` file of several GB into the mounted repository. `make check-fast` lints the whole repository, for a change that may break a file you did not touch. The full suite (`pnpm check`) runs in the CI on each pull request.
- **Vulnerabilities**: `make scan` runs Trivy on `pnpm-lock.yaml` and on the production image. It fails on a HIGH or CRITICAL vulnerability with a known fix in a production dependency or in the image (`trivy.yaml`); accepted exceptions go in `.trivyignore.yaml`, each with a justification and an expiry date.

## Releasing

```sh
make release VERSION=1.2.0
```

The target checks that you are on `main` with a clean tree, runs `make e2e` (the CI does not run the end-to-end tests, so this is their full run before a release), moves the "Unreleased" section of `CHANGELOG.md` under the new version, regenerates the comparison links at the bottom of `CHANGELOG.md` (`tools/changelog-links.sh`: `[Unreleased]` against the new version, each version against the previous one), then creates the commit (which also includes the Playwright reference screenshots that `make e2e` has just regenerated in `e2e/playwright/screenshots`) and the `v1.2.0` tag. It does not run `make check`, which the CI already ran on the pull request merged into `main`, nor build the release image, which the CI builds itself (`make prod` builds `hubarr:local` to try the release locally).

Pushing the tag (`git push origin main --follow-tags`) starts the release pipeline of the project's CI, which publishes everything: the Docker Hub image (`1.2.0`, and `latest` unless the version is a pre-release such as `1.2.0-rc.1`, for amd64 and arm64, after a smoke test of the arm64 image under emulation), the public GitHub repository, the GitHub release and the Docker Hub description. It first checks that the tag is on `main`, that `package.json` and `CHANGELOG.md` carry the version, that the release commit only changes what `make release` changes, and that the `check` job passed on the `main` commit it starts from. Every step can be run again safely: a version already on GitHub is left as is and the release page is updated. A tag containing `dryrun` (for example `v0.0.0-dryrun.1`), also on a `main` commit, runs the same pipeline without publishing anything: it builds the image for both architectures, smoke-tests the arm64 one, checks the Docker Hub login and the write access to GitHub, and prints the release notes.

The same steps can be run by hand:

- `make publish VERSION=1.2.0`: Docker Hub, amd64 and arm64 in one multi-architecture image (`DRY_RUN=1` builds without pushing). On an amd64 machine, arm64 needs QEMU emulation, registered once per machine: `docker run --privileged --rm tonistiigi/binfmt --install arm64`;
- `make publish-github VERSION=1.2.0`: public GitHub repository, one commit per release (over SSH with the `github` remote, or over HTTPS with `GITHUB_PUSH_TOKEN`; `DRY_RUN=1` checks access without pushing);
- `GITHUB_TOKEN=… make github-release VERSION=1.2.0`: GitHub release page from the changelog (`DRY_RUN=1` previews it);
- `DOCKERHUB_TOKEN=… make dockerhub-description` (token scope "Read, Write, Delete"): Docker Hub description from `docker/DOCKERHUB.md`.
