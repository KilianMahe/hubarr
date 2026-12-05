#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# Liens de comparaison en bas du CHANGELOG (`[Unreleased]: …compare/vx.y.z...main`,
# `[x.y.z]: …compare/vprécédente...vx.y.z`, la plus ancienne vers sa release),
# régénérés d'après les titres `## [x.y.z]` : appelé par `tools/release.sh` à
# chaque version, ou à la main (`sh tools/changelog-links.sh`).
set -eu

FILE="${1:-CHANGELOG.md}"
REPO='https://github.com/KilianMahe/hubarr'

awk -v repo="$REPO" '
  # Anciens liens de référence vers le dépôt : remplacés par le bloc régénéré.
  index($0, "]: " repo "/") && /^\[(Unreleased|[0-9][^]]*)\]: / { next }
  {
    lines[++count] = $0
    if (match($0, /^## \[[0-9][^]]*\]/)) versions[++n] = substr($0, 5, RLENGTH - 5)
  }
  END {
    # Lignes vides de fin retirées, une seule avant le bloc.
    while (count > 0 && lines[count] == "") count--
    for (i = 1; i <= count; i++) print lines[i]
    if (n == 0) exit
    print ""
    print "[Unreleased]: " repo "/compare/v" versions[1] "...main"
    for (i = 1; i < n; i++) print "[" versions[i] "]: " repo "/compare/v" versions[i + 1] "...v" versions[i]
    print "[" versions[n] "]: " repo "/releases/tag/v" versions[n]
  }
' "$FILE" > "$FILE.tmp" && mv "$FILE.tmp" "$FILE"
