#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# Publication locale (`make release VERSION=x.y.z`) : prépare la version, la
# CI Forgejo la vérifie et la publie.
#
#  1. vérifie la version (semver), la branche (`main`), l'arbre de travail
#     (propre) et le tag (absent) ;
#  2. lance `make e2e` (la CI ne lance pas les E2E : c'est leur passage
#     complet avant la version) ; `make check` n'est pas relancé : la CI le
#     passe sur chaque push sur `main`, et la publication attend qu'il soit
#     vert sur le commit de la version ;
#  3. reporte la section "Unreleased" du CHANGELOG sous la nouvelle version
#     (si `CHANGELOG.md` contient déjà la section de la version, il la garde),
#     régénère les liens de comparaison du bas (`tools/changelog-links.sh`),
#     met à jour la version des package.json ;
#  4. crée le commit `chore(release): x.y.z` et le tag annoté `vx.y.z` ; le
#     commit inclut les captures de référence que `make e2e` vient de
#     régénérer (`e2e/playwright/screenshots`), état visuel de la version.
# Aucune image n'est construite ici : la CI construit celle qu'elle publie
# (`make prod` construit `hubarr:local` pour essayer la version en local ;
# `make smoke-arm64` teste l'image arm64 par émulation).
# La publication suit le push du tag (`git push origin main --follow-tags`) :
# la CI Forgejo (`.forgejo/workflows/release.yml`) attend le `check` vert du
# commit, pousse l'image sur Docker Hub, publie le dépôt public GitHub, la
# release et la description Docker Hub. À la main, à défaut : `make publish`
# (construit et pousse l'image amd64 + arm64), `make publish-github`,
# `make github-release` et `make dockerhub-description`.
set -eu

VERSION="${1:-}"
case "$VERSION" in
  '' ) echo 'VERSION est requis, par exemple : make release VERSION=1.0.0' >&2; exit 2 ;;
esac
if ! printf '%s' "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$'; then
  echo "Version invalide : $VERSION (attendu : x.y.z)" >&2; exit 2
fi
TAG="v$VERSION"
if [ "$(git rev-parse --abbrev-ref HEAD)" != main ]; then
  echo "Une version se prépare sur main (la publication refuse un tag hors de main)." >&2; exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "L'arbre de travail n'est pas propre : committez ou remisez d'abord." >&2; exit 1
fi
if git rev-parse -q --verify "refs/tags/$TAG" >/dev/null; then
  echo "Le tag $TAG existe déjà." >&2; exit 1
fi

make e2e

TODAY="$(date +%Y-%m-%d)"
if ! grep -q "^## \[$VERSION\]" CHANGELOG.md; then
  # Nouvelle section sous "Unreleased", qui reste en tête et vide.
  awk -v version="$VERSION" -v today="$TODAY" '
    { print }
    /^## \[Unreleased\]/ && !done { print ""; print "## [" version "] - " today; done = 1 }
  ' CHANGELOG.md > CHANGELOG.md.tmp && mv CHANGELOG.md.tmp CHANGELOG.md
fi
# Liens de comparaison (`[Unreleased]`, `[x.y.z]`) d'après les sections.
sh tools/changelog-links.sh CHANGELOG.md
for manifest in package.json apps/server/package.json apps/web/package.json packages/shared/package.json docs/package.json; do
  sed -i "0,/\"version\": \"[^\"]*\"/s//\"version\": \"$VERSION\"/" "$manifest"
done

git add CHANGELOG.md package.json apps/server/package.json apps/web/package.json packages/shared/package.json docs/package.json
git add e2e/playwright/screenshots
git commit -m "chore(release): $VERSION"
git tag -a "$TAG" -m "Hubarr $VERSION"

echo "Version $VERSION prête : commit et tag $TAG."
echo "Publier : git push origin main --follow-tags (la CI Forgejo attend le check vert, puis publie l'image, GitHub et les notes)."
