# Desenvolver o Hubarr

Guia do contribuidor: ambiente, convenções, testes e versões. A organização do código está descrita em [Arquitetura técnica](./arquitetura.md).

## Ambiente: tudo em Docker

Só são necessários o **Docker Engine**, o **Docker Compose v2**, o `git` e o `make`. O Node, o pnpm, o Playwright e os navegadores vivem em contentores; não execute `node` nem `pnpm` no host.

```sh
git clone https://github.com/KilianMahe/hubarr.git
cd Hubarr
make hooks   # make check-staged on each commit (also enabled by any make command)
make dev     # API :7070, front end :5173, fake services :7171, docs :5174
```

Abra `http://localhost:5173`. O front-end (Vite) e a API (`tsx watch`) recarregam a quente; a base de dados de desenvolvimento fica em `data-dev/`. Os **serviços simulados** (`e2e/mocks`) imitam o Radarr, o Sonarr, o Prowlarr, o Bazarr, o Seerr, os clientes de transferências, o Tautulli, o Tracearr, o Emby, o Plex e o TMDB: por exemplo, introduza `http://mocks:7171/radarr` com a chave `e2e-radarr-key`. `make stack` acrescenta uma stack real (Radarr, Sonarr, Prowlarr, qBittorrent, SABnzbd) para testar com as aplicações verdadeiras.

## Comandos

| Comando                                      | Efeito                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `make dev`, `make stack`, `make down`        | Ambiente de desenvolvimento (com ou sem stack real)                                                      |
| `make install`                               | Instalar as dependências (após uma alteração de `package.json`)                                          |
| `make sh`                                    | Shell no contentor `server`                                                                              |
| `make lint`, `make typecheck`, `make test`   | ESLint + Prettier, tipos, testes Vitest                                                                  |
| `make check-fast`                            | Lint + tipos de todo o repositório                                                                       |
| `make check-staged`                          | Hook de pre-commit: lint e formatação dos ficheiros indexados (com cache), tipos incrementais            |
| `make check`                                 | Lint + tipos + testes + licenças                                                                         |
| `make scan`                                  | Análise de vulnerabilidades Trivy das dependências e da imagem `hubarr:local`, a pedido                  |
| `make e2e`                                   | Construir a imagem e depois executar o Playwright em desktop e em telemóvel (`GREP=padrão` para filtrar) |
| `make screenshots`                           | Regenerar as capturas de ecrã da documentação e do README                                                |
| `make build`, `make prod`                    | Imagem `hubarr:local` e execução semelhante à produção                                                   |
| `make db-generate NAME=…`, `make db-migrate` | Migração Drizzle a partir de `schema.ts`, aplicação                                                      |
| `make openapi SERVICE=radarr`                | Regenerar os tipos de um serviço a partir da sua especificação OpenAPI                                   |
| `make docs`                                  | Construir a documentação                                                                                 |
| `make publish VERSION=x.y.z`                 | Construir e enviar `naroner/hubarr:x.y.z` e `latest` (amd64 + arm64) para o Docker Hub                   |
| `make smoke-arm64`                           | Arrancar a imagem arm64 em emulação QEMU e verificar o seu estado                                        |
| `make release VERSION=x.y.z`                 | Preparar uma versão (ver abaixo)                                                                         |
| `make help`                                  | Todos os alvos                                                                                           |

## Convenções

- **TypeScript estrito**, sem `any` nem `@ts-ignore` sem justificação.
- **Contratos em `packages/shared`**: cada endpoint declara os seus esquemas zod em `packages/shared/src/schemas`; o front-end infere os seus tipos a partir desses mesmos esquemas.
- **Nenhum texto fixo no código** do front-end: chaves i18n, traduzidas em todos os idiomas suportados (`packages/shared/src/i18n`, ver [Adicionar um idioma](#adicionar-um-idioma)). A regra ESLint `no-raw-text` impõe-no. `apps/web/test/i18n-keys.test.ts` verifica nos dois sentidos: todas as chaves usadas pelo código existem, e todas as chaves dos catálogos são usadas algures (front-end, servidor ou pacote partilhado); uma chave que deixou de ser usada é removida de todos os catálogos.
- **Erros da API** no formato `{ code, message?, service?, details? }`; mensagens traduzidas do lado do cliente.
- **Segurança**: cada rota declara a sua política de acesso (caso contrário, o servidor recusa-se a arrancar): `guardAdminModule()` nos módulos de administração do Hubarr, `guardServiceModule()` nos módulos de serviço (cada rota declara `config.service`, e `config.permission` quando o método HTTP não distingue a leitura da escrita), `config.access: 'user'` apenas para uma rota pessoal ou um agregado que filtra por `request.access` (lista fixada em `route-policies.test.ts`), token CSRF em todas as mutações, nenhum URL de serviço exposto ao navegador (imagens via proxy).
- **Licença**: cabeçalho `// SPDX-License-Identifier: AGPL-3.0-or-later` em cada ficheiro fonte (regra ESLint, corrigível com `make lint-fix`). Licenças de dependências aceites: MIT, Apache-2.0, ISC, BSD (verificadas por `tools/check-licenses.js`).
- **Fatorizar**: um único módulo para a administração do Radarr/Sonarr, uma única vista para os clientes torrent.
- **Margens das páginas**: o contentor de cada página tem a classe `.hb-page` (`components/ds/design-system.css`), que aplica as mesmas margens em todo o lado: `--hb-page-margin` nas laterais e no topo (8 px em telemóvel, 12 px num computador) e `--hb-page-margin-bottom` em baixo (0 em telemóvel, 16 px num computador), definidas em `app/theme/theme.css`. Uma página nunca define o seu próprio padding.
- Documentação de alto nível e comentários em **francês**, código e identificadores em **inglês**.
- Os **commits** seguem os Conventional Commits, em francês, com um âmbito: `feat(radarr): …`, `fix(auth): …`.

## Adicionar uma integração

1. **Cliente** em `apps/server/src/integrations/<service>`, sobre `integrations/http` (timeouts, disjuntor, autenticação, `UpstreamError`). Tipos gerados a partir do OpenAPI quando o serviço publica uma especificação, esquemas zod caso contrário.
2. **Configuração**: declarar o serviço em `packages/shared/src/constants/services.ts` (campos, teste de ligação).
3. **Esquemas** dos endpoints em `packages/shared/src/schemas/<service>.ts`.
4. **Módulo Fastify** em `apps/server/src/modules/<service>`: rotas, proteção do serviço e acessos (`guardServiceModule()`, `config.permission`), invalidação da cache após as mutações. No ecrã, ocultar as ações de escrita com `v-write` (ou `useServiceAccess`).
5. **Ecrã** em `apps/web/src/features/<service>`, rotas e entradas de menu (ver [Onde adicionar uma página ou uma ligação](#onde-adicionar-uma-pagina-ou-uma-ligacao)), chaves i18n em todos os idiomas.
6. **Serviço simulado** em `e2e/mocks/src/<service>` e um teste Playwright.
7. **Página** em `docs/` (e `docs/fr/`).

## Onde adicionar uma página ou uma ligação

A navegação tem vários pontos de entrada, em desktop e em telemóvel; uma nova página ou ligação toca normalmente em vários deles:

| Ponto de entrada                       | Ficheiro                                                         | Função                                                                                                                                                                                                                                                             |
| -------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rota                                   | `apps/web/src/app/router/index.ts`                               | URL (mantido do original), título (`meta.titleKey`), acesso (`meta.requiresAdmin`, `meta.service`), separadores móveis (`meta.bottomNav`), destino do botão de retrocesso em telemóvel (`meta.backTo`); um redirecionamento mantém um endereço antigo a funcionar. |
| Entradas do menu lateral               | `apps/web/src/app/drawer.ts`                                     | Entradas de serviços e de páginas, agrupadas por utilização (Início, Biblioteca, Pipeline…), filtradas pela configuração, pela visibilidade e pelos acessos; desenhadas por `components/SidebarNavList.vue`, partilhadas com a página **Mais**.                    |
| Moldura do menu lateral                | `apps/web/src/components/NavDrawer.vue`                          | Logótipo, pesquisa, conta, definições e terminar sessão, linha inferior (Sobre, claro/escuro, recolher).                                                                                                                                                           |
| Página **Mais** (telemóvel)            | `apps/web/src/features/more/MoreView.vue`                        | Equivalente móvel do menu lateral: conta, pesquisa, as mesmas secções e depois **Aplicação** (Definições, Sobre, claro/escuro).                                                                                                                                    |
| Dock flutuante (telemóvel)             | `apps/web/src/app/mobile-nav.ts`                                 | Até quatro entradas fixadas por cada conta (preferência `dock`, escolhidas entre as entradas do menu), depois Mais, e qual delas está ativa para uma rota.                                                                                                         |
| Separadores de serviço (telemóvel)     | `apps/web/src/app/route-tabs.ts`                                 | Separadores sob o título da página, a partir de `meta.bottomNav` (tipos em `app/navigation.ts`).                                                                                                                                                                   |
| Secções das definições                 | `apps/web/src/features/settings/sections.ts`, `SettingsView.vue` | Grupos, secções e os seus caminhos (`/admin/settings/<group>/<section>`).                                                                                                                                                                                          |
| Páginas de administração de um serviço | `apps/web/src/app/service-admin.ts`                              | Páginas de configuração e de sistema do Radarr, do Sonarr, do Prowlarr e do Seerr, abertas a partir de **Definições → Serviços**.                                                                                                                                  |

Verifique em desktop (menu expandido e recolhido) e em telemóvel (dock, **Mais**, botão de retrocesso), a 390 px, 1440 px e 1920 × 1080, nos temas claro e escuro, e cubra o percurso com um teste Vitest (`apps/web/test/shell.test.ts` para a estrutura da aplicação) e um teste E2E direcionado.

## Adicionar um idioma

A interface e a documentação são traduzidas na íntegra: não há recurso ao inglês, uma chave em falta faz falhar os testes.

1. **Lista**: acrescente o código BCP 47 a `SUPPORTED_LOCALES` (`packages/shared/src/constants/i18n.ts`), com a sua entrada em `LOCALE_INFO`: nome nativo (seletores de idioma), unidades de tamanho (`octet` ou `byte`) e pasta da documentação (`<code>/`, ou a língua simples para um código regional: `pt/` para `pt-PT`). O código é usado tal como está para o `Intl` (datas, números, plurais): escreva `pt-PT`, não `pt`. Tudo o resto deriva desta lista: esquemas dos pedidos, a preferência `display_language`, os seletores de idioma do assistente de configuração e de **Definições → Idiomas**, a deteção do idioma do navegador (`Accept-Language`, depois `navigator.languages`), a ligação **Ajuda**.
2. **Catálogo**: `packages/shared/src/i18n/<code>.json`, uma tradução completa de `en.json`, e o seu carregador em `catalogs.ts` (o tipo `Record<Locale, …>` recusa um idioma sem carregador). `packages/shared/test/i18n.test.ts` verifica a paridade estrita com o inglês: as mesmas chaves, nenhuma em falta ou a mais, nenhuma mensagem vazia, os mesmos argumentos ICU, categorias de plural válidas para o idioma (`Intl.PluralRules`) e um caso `other` em todo o lado.
3. **Documentação**: `docs/.vitepress/locales/<code>.js` (rótulo, descrição, menu, barra lateral e rótulos do tema, ligações relativas à pasta do idioma), acrescentado a `LOCALES` em `docs/.vitepress/config.js`, e todas as páginas traduzidas em `docs/<code>/`, com nomes de página no idioma, como em `docs/fr/`.
4. **Testes**: testes de `packages/shared`, depois o E2E de idioma direcionado (`make e2e GREP="nom natif"`); verifique os ecrãs no novo idioma (`?_locale=<code>` pré-visualiza uma página sem guardar nada).

## Testes

- **Vitest**: `apps/server/test` (rotas via `fastify.inject`, clientes contra `MockAgent`, cache, base de dados em memória) e `apps/web/test` (componentes com `@vue/test-utils`). Para executar um subconjunto: `docker compose -f compose.dev.yml run --rm server sh -c 'cd apps/server && pnpm exec vitest run test/modules/web'`.
- **Playwright**: a verdadeira imagem de produção (`e2e-app`, base de dados nova em memória), a mesma imagem sob um prefixo de caminho (`e2e-app-prefix`) e os serviços simulados (`e2e-mocks`). Dois projetos, desktop (1440 px) e telemóvel (Pixel 7), mais verificações de acessibilidade. `specs/screens.spec.ts` grava as capturas de referência dos ecrãs principais (`e2e/playwright/screenshots/`, desktop também em 1920 × 1080) e `make screenshots VERSION=x.y.z` as do README e da documentação (`specs/showcase.spec.ts`, 1920 × 1080 e 390 × 844).
- O hook git (`make hooks`) executa `make check-staged` antes de cada commit: ESLint (avisos incluídos) e Prettier, ambos com cache pelo conteúdo dos ficheiros, apenas nos ficheiros indexados, e uma verificação de tipos incremental de todos os pacotes. Não o contorne. O `core.hooksPath` não é copiado por `git clone`: qualquer comando `make` ativa o hook num clone onde falte, tal como o início de uma sessão do Claude Code (`.claude/settings.json`). As ferramentas leem a cópia de trabalho: um ficheiro alterado de novo após `git add` é assinalado, pois a sua versão indexada não é a verificada. A verificação de tipos completa do front-end (`vue-tsc`) precisa de cerca de 3 GB: os seus scripts aumentam a heap do Node para 4 GB (`NODE_OPTIONS`), sendo o limite predefinido (um quarto da memória) demasiado baixo numa máquina com menos de 16 GB; o ESLint tem o mesmo limite, em `pnpm lint` e no hook. Os core dumps estão desativados nos contentores de desenvolvimento (`ulimits` em `compose.dev.yml`): caso contrário, um processo Node que esgote a memória escreveria um ficheiro `core.<pid>` de vários GB no repositório montado. `make check-fast` faz o lint de todo o repositório, para uma alteração que possa partir um ficheiro em que não tocou. A suite completa (`pnpm check`) é executada na CI em cada pull request.
- **Vulnerabilidades**: `make scan` executa o Trivy sobre `pnpm-lock.yaml` e sobre a imagem de produção. Falha perante uma vulnerabilidade HIGH ou CRITICAL com correção conhecida numa dependência de produção ou na imagem (`trivy.yaml`); as exceções aceites vão para `.trivyignore.yaml`, cada uma com uma justificação e uma data de expiração.

## Publicar uma versão

```sh
make release VERSION=1.2.0
```

O alvo verifica que está em `main` com uma árvore limpa, executa `make e2e` (a CI não executa os testes end-to-end, pelo que esta é a sua execução completa antes de uma versão), move a secção "Unreleased" de `CHANGELOG.md` para a nova versão, regenera as ligações de comparação no fundo de `CHANGELOG.md` (`tools/changelog-links.sh`: `[Unreleased]` face à nova versão, cada versão face à anterior), e depois cria o commit (que inclui também as capturas de referência do Playwright que `make e2e` acabou de regenerar em `e2e/playwright/screenshots`) e a tag `v1.2.0`. Não executa `make check`, que a CI já executou na pull request integrada em `main`, nem constrói a imagem da versão, que a própria CI constrói (`make prod` constrói `hubarr:local` para experimentar a versão localmente).

O envio da tag (`git push origin main --follow-tags`) inicia o pipeline de publicação da CI do projeto, que publica tudo: a imagem no Docker Hub (`1.2.0`, e `latest` exceto se a versão for uma pré-versão como `1.2.0-rc.1`, para amd64 e arm64, após um teste de fumo da imagem arm64 em emulação), o repositório público no GitHub, a release do GitHub e a descrição no Docker Hub. Primeiro verifica que a tag está em `main`, que `package.json` e `CHANGELOG.md` indicam a versão, que o commit da versão só altera o que `make release` altera, e que o job `check` passou no commit de `main` de que parte. Cada etapa pode ser executada de novo sem risco: uma versão já presente no GitHub fica como está e a página da release é atualizada. Uma tag que contenha `dryrun` (por exemplo `v0.0.0-dryrun.1`), também num commit de `main`, executa o mesmo pipeline sem publicar nada: constrói a imagem para as duas arquiteturas, faz o teste de fumo da arm64, verifica a autenticação no Docker Hub e o acesso de escrita ao GitHub, e mostra as notas da versão.

As mesmas etapas podem ser executadas à mão:

- `make publish VERSION=1.2.0`: Docker Hub, amd64 e arm64 numa única imagem multiarquitetura (`DRY_RUN=1` constrói sem enviar). Numa máquina amd64, o arm64 precisa da emulação QEMU, registada uma vez por máquina: `docker run --privileged --rm tonistiigi/binfmt --install arm64`;
- `make publish-github VERSION=1.2.0`: repositório público no GitHub, um commit por versão (por SSH com o remoto `github`, ou por HTTPS com `GITHUB_PUSH_TOKEN`; `DRY_RUN=1` verifica o acesso sem enviar);
- `GITHUB_TOKEN=… make github-release VERSION=1.2.0`: página da release do GitHub a partir do changelog (`DRY_RUN=1` pré-visualiza-a);
- `DOCKERHUB_TOKEN=… make dockerhub-description` (âmbito do token "Read, Write, Delete"): descrição no Docker Hub a partir de `docker/DOCKERHUB.md`.
