// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages d'Audible (#459, #532) : bouton flottant « Suivre » sur mobile, comme
// l'ajout d'un livre de Chaptarr ; il mène à la bibliothèque, qui ouvre la
// recherche (`useFabQueryAction`).

import type { RouteFab } from '../../app/navigation';
import { msAdd } from '../../components/symbols';

export const AUDIBLE_FAB: RouteFab = {
  icon: msAdd,
  labelKey: 'audible.action.follow',
  action: 'follow',
  index: 'audible',
  testId: 'audible-follow-open',
};
