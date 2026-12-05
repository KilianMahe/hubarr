// SPDX-License-Identifier: AGPL-3.0-or-later
// Alias lisibles des types générés depuis la spécification OpenAPI de Lidarr.

import type { components, paths } from './openapi';

export type LidarrPaths = paths;
type Schemas = components['schemas'];

export type LidarrArtistResource = Schemas['ArtistResource'];
export type LidarrAlbumResource = Schemas['AlbumResource'];
export type LidarrTrackResource = Schemas['TrackResource'];
export type LidarrTrackFileResource = Schemas['TrackFileResource'];
export type LidarrQueueResource = Schemas['QueueResource'];
export type LidarrHistoryResource = Schemas['HistoryResource'];
export type LidarrManualImportResource = Schemas['ManualImportResource'];
export type LidarrQueueResourcePage = Schemas['QueueResourcePagingResource'];
export type LidarrMediaCover = Schemas['MediaCover'];
export type LidarrMetadataProfileResource = Schemas['MetadataProfileResource'];
export type LidarrAddArtistOptions = Schemas['AddArtistOptions'];
