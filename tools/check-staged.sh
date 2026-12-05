#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# Vérification du hook pre-commit (`make check-staged`), dans le conteneur de
# développement : les fichiers indexés passés en arguments (calculés sur
# l'hôte par le Makefile) sont lintés (ESLint avec cache, avertissements
# bloquants) et leur format vérifié (Prettier avec cache) ; le typage de tous
# les paquets est complet mais incrémental (`typecheck:fast`, caches dans les
# volumes node_modules). La vérification complète reste `make check-fast`, et
# la CI relance tout (`pnpm check`) sur chaque pull request.
set -eu

lint=''
format=''
for file in "$@"; do
  [ -f "$file" ] || continue
  format="$format $file"
  case "$file" in
    *.ts | *.mts | *.cts | *.vue | *.js | *.mjs | *.cjs) lint="$lint $file" ;;
  esac
done

# Les outils lisent la copie de travail : la version indexée d'un fichier
# modifié depuis son `git add` n'est pas celle qui est vérifiée.
# shellcheck disable=SC2086
partial=$(git diff --name-only -- $format 2>/dev/null || true)
if [ -n "$partial" ]; then
  echo 'Attention : modifiés depuis leur indexation (la copie de travail est vérifiée, pas le commit) :'
  echo "$partial" | sed 's/^/  /'
fi

# Listes séparées par des espaces : les chemins du dépôt n'en contiennent pas.
if [ -n "$lint" ]; then
  # Même plafond mémoire que `pnpm lint` (sinon ESLint manque de tas sur un gros lot).
  # Cache fondé sur le contenu (et non la date de modification) ; avertissements
  # bloquants, pour que la CI n'ait rien à signaler sur les fichiers du commit.
  # shellcheck disable=SC2086
  NODE_OPTIONS=--max-old-space-size=4096 pnpm exec eslint --cache --cache-strategy content \
    --cache-location node_modules/.cache/eslint/ --max-warnings 0 --no-warn-ignored $lint
fi
if [ -n "$format" ]; then
  # shellcheck disable=SC2086
  pnpm exec prettier --check --cache --cache-strategy content --ignore-unknown $format
fi
pnpm -r typecheck:fast
