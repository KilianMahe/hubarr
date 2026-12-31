// SPDX-License-Identifier: AGPL-3.0-or-later
// Rail d'une case compacte de l'accueil (`MeterRails.vue`).

export interface MeterRail {
  key: string;
  label: string;
  /** Nom accessible et infobulle, quand le libellé court ne suffit pas. */
  title?: string;
  /** Longueur du rail (%), `null` si la mesure manque. */
  percent: number | null;
  /** Texte à droite, quand la mesure n'est pas un pourcentage. */
  text?: string;
  /** Couleur du thème. */
  color: string;
}
