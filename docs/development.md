# Developing Hubarr

Contributor guide: environment, conventions, tests and releases. The code layout is described in [Technical architecture](./architecture.md).

## Environment: everything in Docker

Only **Docker Engine**, **Docker Compose v2**, `git` and `make` are needed. Node, pnpm, Playwright and the browsers live in containers; do not run `node` or `pnpm` on the host.

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd Hubarr
make hooks   # once: make check-staged on commit, make check on push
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
| `make publish VERSION=x.y.z`                 | Push `naroner/hubarr:x.y.z` and `latest` (not for a pre-release) to Docker Hub          |
| `make release VERSION=x.y.z`                 | Prepare a release (see below)                                                           |
| `make help`                                  | Every target                                                                            |

## Conventions

- **Strict TypeScript**, no `any` or `@ts-ignore` without a justification.
- **Contracts in `packages/shared`**: every endpoint declares its zod schemas in `packages/shared/src/schemas`; the front end infers its types from the same schemas.
- **No hard-coded text** in the front end: i18n keys, in French and English (`packages/shared/src/i18n`). The `no-raw-text` ESLint rule enforces it.
- **API errors** shaped as `{ code, message?, service?, details? }`; messages translated client side.
- **Security**: every route declares its access policy (the server refuses to start otherwise): `guardAdminModule()` on Hubarr's administration modules, `guardServiceModule()` on service modules (each route declares `config.service`, and `config.permission` when the HTTP method does not tell read from write), `config.access: 'user'` only for a personal route or an aggregate that filters by `request.access` (pinned list in `route-policies.test.ts`), CSRF token on every mutation, no service URL exposed to the browser (proxied images).
- **License**: `// SPDX-License-Identifier: AGPL-3.0-or-later` header in every source file (ESLint rule, fixable with `make lint-fix`). Accepted dependency licenses: MIT, Apache-2.0, ISC, BSD (checked by `tools/check-licenses.js`).
- **Factor out**: one module for Radarr/Sonarr administration, one view for the torrent clients.
- High-level documentation and comments in **French**, code and identifiers in **English**.
- **Commits** follow Conventional Commits, in French, with a scope: `feat(radarr): …`, `fix(auth): …`.

## Adding an integration

1. **Client** in `apps/server/src/integrations/<service>`, on `integrations/http` (timeouts, circuit breaker, authentication, `UpstreamError`). Types generated from OpenAPI when the service publishes a spec, zod schemas otherwise.
2. **Configuration**: declare the service in `packages/shared/src/constants/services.ts` (fields, connection test).
3. **Schemas** of the endpoints in `packages/shared/src/schemas/<service>.ts`.
4. **Fastify module** in `apps/server/src/modules/<service>`: routes, service guard and access (`guardServiceModule()`, `config.permission`), cache invalidation after mutations. On screen, hide write actions with `v-write` (or `useServiceAccess`).
5. **Screen** in `apps/web/src/features/<service>`, routes in `app/router`, side menu entry (`app/drawer.ts`), FR and EN i18n keys.
6. **Fake service** in `e2e/mocks/src/<service>` and a Playwright test.
7. **Page** in `docs/` (and `docs/fr/`).

## Tests

- **Vitest**: `apps/server/test` (routes via `fastify.inject`, clients against `MockAgent`, cache, in-memory database) and `apps/web/test` (components with `@vue/test-utils`). To run a subset: `docker compose -f compose.dev.yml run --rm server sh -c 'cd apps/server && pnpm exec vitest run test/modules/web'`.
- **Playwright**: the real production image (`e2e-app`, fresh in-memory database), the same image under a path prefix (`e2e-app-prefix`) and the fake services (`e2e-mocks`). Two projects, desktop (1440 px) and mobile (Pixel 7), plus accessibility checks.
- The git hook (`make hooks`) runs `make check-staged` before each commit: ESLint and Prettier (cached) on the staged files only, and an incremental type check of every package. Do not bypass it. The full type check of the front end (`vue-tsc`) needs about 3 GB: its scripts raise the Node heap to 4 GB (`NODE_OPTIONS`), the default limit (a quarter of the memory) being too low on a machine with less than 16 GB. `make check-fast` lints the whole repository, for a change that may break a file you did not touch. Run `make check` before pushing.
- **Vulnerabilities**: `make scan` runs Trivy on `pnpm-lock.yaml` and on the production image. It fails on a HIGH or CRITICAL vulnerability with a known fix in a production dependency or in the image (`trivy.yaml`); accepted exceptions go in `.trivyignore.yaml`, each with a justification and an expiry date.

## Releasing

```sh
make release VERSION=1.2.0
```

The target checks that you are on `main` with a clean tree, runs `make e2e` (the CI does not run the end-to-end tests, so this is their full run before a release), moves the "Unreleased" section of `CHANGELOG.md` under the new version, then creates the commit (which also includes the Playwright reference screenshots that `make e2e` has just regenerated in `e2e/playwright/screenshots`) and the `v1.2.0` tag. It does not run `make check`, which the CI already runs on every push to `main`, nor build the release image, which the CI builds itself (`make prod` builds `hubarr:local` to try the release locally).

Pushing the tag (`git push origin main --follow-tags`) starts the release pipeline of the project's CI, which publishes everything: the Docker Hub image (`1.2.0`, and `latest` unless the version is a pre-release such as `1.2.0-rc.1`), the public GitHub repository, the GitHub release and the Docker Hub description. It first checks that the tag is on `main`, that `package.json` and `CHANGELOG.md` carry the version, that the release commit only changes what `make release` changes, and that the `check` job passed on the `main` commit it starts from. Every step can be run again safely: a version already on GitHub is left as is and the release page is updated. A tag containing `dryrun` (for example `v0.0.0-dryrun.1`) runs the same pipeline without publishing anything: it builds the image, checks the Docker Hub login and the write access to GitHub, and prints the release notes.

The same steps can be run by hand:

- `make publish VERSION=1.2.0`: Docker Hub (builds the image first if it is missing);
- `make publish-github VERSION=1.2.0`: public GitHub repository, one commit per release (over SSH with the `github` remote, or over HTTPS with `GITHUB_PUSH_TOKEN`; `DRY_RUN=1` checks access without pushing);
- `GITHUB_TOKEN=… make github-release VERSION=1.2.0`: GitHub release page from the changelog (`DRY_RUN=1` previews it);
- `DOCKERHUB_TOKEN=… make dockerhub-description` (token scope "Read, Write, Delete"): Docker Hub description from `docker/DOCKERHUB.md`.
