// SPDX-License-Identifier: AGPL-3.0-or-later
// Alias lisibles des types générés depuis la spécification OpenAPI de Chaptarr.

import type { components, paths } from './openapi';

export type ChaptarrPaths = paths;
type Schemas = components['schemas'];

export type ChaptarrAuthorResource = Schemas['AuthorResource'];
export type ChaptarrBookResource = Schemas['BookResource'];
export type ChaptarrBookFileResource = Schemas['BookFileResource'];
export type ChaptarrQueueResource = Schemas['QueueResource'];
export type ChaptarrMediaCover = Schemas['MediaCover'];
export type ChaptarrSeriesResource = Schemas['SeriesResource'];
export type ChaptarrQualityProfileResource = Schemas['QualityProfileResource'];
export type ChaptarrMetadataProfileResource = Schemas['MetadataProfileResource'];
export type ChaptarrRootFolderResource = Schemas['RootFolderResource'];
export type ChaptarrProviderAmbiguityResource = Schemas['ProviderAmbiguityResource'];
export type ChaptarrPendingBookRequestResource = Schemas['PendingBookRequestResource'];
export type ChaptarrManualImportResource = Schemas['ManualImportResource'];
export type ChaptarrHistoryResource = Schemas['HistoryResource'];
