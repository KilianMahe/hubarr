// SPDX-License-Identifier: AGPL-3.0-or-later
// Design system commun (P5b.3) : composants partagés par toutes les
// vues. Importer depuis ce module plutôt que réécrire une variante locale.

export { default as BulkActionBar } from './BulkActionBar.vue';
export { default as FilterChips } from './FilterChips.vue';
export type { FilterChipOption, SegmentedOption, ToggleChipOption, ViewModeOption } from './types';
export { default as ViewModeMenu } from './ViewModeMenu.vue';
export { default as MediaListItem } from './MediaListItem.vue';
export { default as MetaLine } from './MetaLine.vue';
export { default as PosterCard } from './PosterCard.vue';
export { default as PosterZoom } from './PosterZoom.vue';
export { default as ProgressRow } from './ProgressRow.vue';
export { default as PullToRefresh } from './PullToRefresh.vue';
export { default as QualityChip } from './QualityChip.vue';
export { default as SegmentedControl } from './SegmentedControl.vue';
export { default as ServiceDot } from './ServiceDot.vue';
export { default as PageHeader } from './PageHeader.vue';
export { default as SubPageHead } from './SubPageHead.vue';
export { default as SpeedIndicator } from './SpeedIndicator.vue';
export { default as StatTile } from './StatTile.vue';
export { default as ToggleChips } from './ToggleChips.vue';
export { default as StatusChip } from './StatusChip.vue';
export { default as StatusDot } from './StatusDot.vue';
export { STATUS_COLORS, STATUS_KINDS, type StatusKind } from './status';
export { progressColor, PROGRESS_HEIGHTS, type ProgressTone } from './progress';
export { pullDistance, PULL_THRESHOLD } from './pull';
export { default as DetailCard } from './DetailCard.vue';
export { default as DetailFacts } from './DetailFacts.vue';
export { default as DetailLayout } from './DetailLayout.vue';
export { default as DetailState } from './DetailState.vue';
export { default as SettingRow } from './SettingRow.vue';
export { default as SettingsCard } from './SettingsCard.vue';
