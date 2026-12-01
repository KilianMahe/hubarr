#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# Vérification du hook pre-commit (`make check-staged`), dans le conteneur de
# développement : les fichiers indexés passés en arguments (calculés sur
# l'hôte par le Makefile) sont lintés (ESLint avec cache) et leur format
# vérifié (Prettier avec cache) ; le typage de tous les paquets est complet
# mais incrémental (`typecheck:fast`, caches dans les volumes node_modules).
# La vérification complète reste `make check-fast`, et la CI relance tout
# (`pnpm check`) sur chaque pull request.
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

# Listes séparées par des espaces : les chemins du dépôt n'en contiennent pas.
if [ -n "$lint" ]; then
  # shellcheck disable=SC2086
  pnpm exec eslint --cache --cache-location node_modules/.cache/eslint/ --no-warn-ignored $lint
fi
if [ -n "$format" ]; then
  # shellcheck disable=SC2086
  pnpm exec prettier --check --cache --ignore-unknown $format
fi
pnpm -r typecheck:fast
