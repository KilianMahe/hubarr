// SPDX-License-Identifier: AGPL-3.0-or-later
// Avatar d'un utilisateur sans photo (Tracearr, Seerr) : initiales et couleur
// du thème tirée du nom (la même pour un même nom, d'une page à l'autre).

/** Deux initiales au plus (« Alice Martin » → « AM »), « ? » sans nom. */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? '?')
    .trim()
    .split(/[\s._@-]+/)
    .filter((part) => part !== '');
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}

const AVATAR_COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'error'];

export function avatarColor(name: string | null | undefined): string {
  let hash = 0;
  for (const char of name ?? '') hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? 'primary';
}
