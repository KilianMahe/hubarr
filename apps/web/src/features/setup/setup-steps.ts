// SPDX-License-Identifier: AGPL-3.0-or-later
// Étapes de l'assistant de premier démarrage (ticket #331), dans l'ordre :
// une route chacune, rang affiché par la frise et par le surtitre « Étape N
// sur 5 » de chaque carte.

import type { RouteRecordNameGeneric } from 'vue-router';

export const SETUP_STEPS = [
  { key: 'welcome', route: 'setup-welcome', label: 'setup.stepper.welcome' },
  { key: 'admin', route: 'setup-admin', label: 'setup.stepper.admin' },
  { key: 'services', route: 'setup-services', label: 'setup.stepper.services' },
  { key: 'preferences', route: 'setup-preferences', label: 'setup.stepper.preferences' },
  { key: 'done', route: 'setup-done', label: 'setup.stepper.done' },
] as const;

export type SetupStepKey = (typeof SETUP_STEPS)[number]['key'];

/** Rang (à partir de 0) de l'étape d'une route ; 0 pour une route inconnue. */
export function setupStepIndex(name: RouteRecordNameGeneric | null | undefined): number {
  const index = SETUP_STEPS.findIndex((step) => step.route === name);
  return index < 0 ? 0 : index;
}

/** Valeurs du surtitre « Étape N sur 5 » d'une étape. */
export function stepOf(key: SetupStepKey): { step: number; total: number } {
  return {
    step: SETUP_STEPS.findIndex((step) => step.key === key) + 1,
    total: SETUP_STEPS.length,
  };
}
