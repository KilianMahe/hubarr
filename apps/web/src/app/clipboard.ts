// SPDX-License-Identifier: AGPL-3.0-or-later
// Copie d'un texte dans le presse-papiers. `navigator.clipboard` n'existe qu'en
// contexte sécurisé (HTTPS ou `localhost`) : une instance ouverte en HTTP sur
// une adresse du réseau local passe par l'ancien `execCommand('copy')`, sur un
// champ temporaire hors de l'écran.

export async function copyText(text: string): Promise<void> {
  // Absent hors contexte sécurisé, malgré le type de `lib.dom`.
  const clipboard = navigator.clipboard as Clipboard | undefined;
  if (clipboard !== undefined) {
    await clipboard.writeText(text);
    return;
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  field.style.pointerEvents = 'none';
  document.body.append(field);
  const focused = document.activeElement;
  field.select();
  try {
    // API dépréciée, seul recours hors contexte sécurisé.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    if (!document.execCommand('copy')) throw new Error('copy refused');
  } finally {
    field.remove();
    if (focused instanceof HTMLElement) focused.focus();
  }
}
