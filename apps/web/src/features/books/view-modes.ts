// SPDX-License-Identifier: AGPL-3.0-or-later
// Modes d'affichage des bibliothèques de livres (Chaptarr, BookOrbit, Audible,
// #558 ; Audiobookshelf, #618) : options de `ViewModeMenu`, mode d'ouverture d'après la préférence
// du compte (`auto` : mode propre à chaque page) et entrée des onglets Auteurs
// et Séries (`BookGroupList`).
import { BOOK_VIEW_MODES, type BookMediaType, type BookViewMode } from '@hubarr/shared';
import type { ViewModeOption } from '../../components/ds/types';
import { msGridViewFill, msViewAgenda, msViewList, msViewModule } from '../../components/symbols';

const VIEW_ICONS: Record<BookViewMode, string> = {
  grid: msGridViewFill,
  wall: msViewModule,
  extended: msViewAgenda,
  table: msViewList,
};

/** Entrées du sélecteur, nommées par `books.view.<mode>`. */
export function bookViewOptions(t: (key: string) => string): ViewModeOption<BookViewMode>[] {
  return BOOK_VIEW_MODES.map((value) => ({
    value,
    icon: VIEW_ICONS[value],
    label: t(`books.view.${value}`),
  }));
}

/** Mode d'ouverture : préférence du compte, ou `auto` (mode par défaut de la page). */
export function initialBookViewMode(
  preference: BookViewMode | 'auto',
  auto: BookViewMode,
): BookViewMode {
  return preference === 'auto' ? auto : preference;
}

/** Auteur ou série d'un onglet Auteurs ou Séries (Chaptarr, BookOrbit, Audiobookshelf). */
export interface BookGroupItem<Id extends number | string = number> {
  id: Id;
  title: string;
  /** Légende sous l'affiche (grille). */
  subtitle: string;
  image: string | null;
  /** Auteurs d'une série, `null` pour un auteur. */
  authors: string | null;
  books: number;
  /** Badge de l'affiche (`3/5`) ; son titre (« Complète »…) fait l'état des lignes. */
  status: { label: string; color: string; title: string } | null;
  /** Avancement 0-100 (livres présents ou lus). */
  progress: number | null;
  /** Libellé de l'avancement sans badge (« 2 lus sur 5 »). */
  progressLabel: string | null;
  mediaType: BookMediaType | null;
}
