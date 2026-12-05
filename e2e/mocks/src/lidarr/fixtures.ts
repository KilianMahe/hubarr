// SPDX-License-Identifier: AGPL-3.0-or-later
// Fixtures du faux Lidarr (lot 35) : trois artistes fictifs, leurs albums et
// leurs pistes (avec ou sans fichier), profils, dossiers racine et artistes
// proposés par la recherche. Les dates sont relatives au jour de l'essai pour
// que les sorties à venir le restent.

export interface MockArtist {
  id: number;
  artistName: string;
  sortName: string;
  foreignArtistId: string;
  disambiguation: string;
  artistType: string;
  status: 'continuing' | 'ended';
  overview: string;
  genres: string[];
  path: string;
  qualityProfileId: number;
  metadataProfileId: number;
  monitored: boolean;
  added: string;
}

export interface MockAlbum {
  id: number;
  artistId: number;
  title: string;
  foreignAlbumId: string;
  albumType: 'Album' | 'EP' | 'Single';
  secondaryTypes: string[];
  releaseDate: string;
  monitored: boolean;
  duration: number;
  overview: string;
}

export interface MockTrack {
  id: number;
  albumId: number;
  artistId: number;
  title: string;
  trackNumber: string;
  absoluteTrackNumber: number;
  mediumNumber: number;
  duration: number;
  trackFileId: number;
}

export interface MockTrackFile {
  id: number;
  albumId: number;
  artistId: number;
  size: number;
  quality: string;
}

const DAY = 86_400_000;
const isoDay = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString();

/** Qualités audio de Lidarr (définitions et éléments des profils). */
export const QUALITIES = [
  { id: 1, name: 'MP3-192' },
  { id: 4, name: 'MP3-320' },
  { id: 6, name: 'FLAC' },
  { id: 21, name: 'FLAC 24bit' },
];
const qualityItems = (allowed: number[]) =>
  QUALITIES.map((quality) => ({ quality, items: [], allowed: allowed.includes(quality.id) }));

export const QUALITY_PROFILES = [
  {
    id: 1,
    name: 'Lossless',
    upgradeAllowed: true,
    cutoff: 6,
    items: qualityItems([6, 21]),
    minFormatScore: 0,
    cutoffFormatScore: 0,
    formatItems: [],
  },
  {
    id: 2,
    name: 'Standard',
    upgradeAllowed: false,
    cutoff: 4,
    items: qualityItems([1, 4]),
    minFormatScore: 0,
    cutoffFormatScore: 0,
    formatItems: [],
  },
];

export const QUALITY_DEFINITIONS = QUALITIES.map((quality, index) => ({
  id: index + 1,
  quality,
  title: quality.name,
  weight: index + 1,
  minSize: 0,
  maxSize: 1500,
  preferredSize: 1000,
}));

const choices = (key: 'albumType' | 'releaseStatus', names: string[], allowed: string[]) =>
  names.map((name, id) => ({ [key]: { id, name }, allowed: allowed.includes(name) }));
const PRIMARY = ['Album', 'EP', 'Single', 'Broadcast', 'Other'];
const SECONDARY = ['Studio', 'Compilation', 'Soundtrack', 'Live', 'Remix', 'DJ-mix'];
const STATUSES = ['Official', 'Promotion', 'Bootleg', 'Pseudo-Release'];

/** Profil de métadonnées (types d'album et statuts retenus). */
export const metadataProfile = (
  id: number | undefined,
  name: string,
  primary: string[],
  secondary: string[],
  statuses: string[],
) => ({
  ...(id === undefined ? {} : { id }),
  name,
  primaryAlbumTypes: choices('albumType', PRIMARY, primary),
  secondaryAlbumTypes: choices('albumType', SECONDARY, secondary),
  releaseStatuses: choices('releaseStatus', STATUSES, statuses),
});

export const METADATA_PROFILES = [
  metadataProfile(1, 'Standard', ['Album', 'EP'], ['Studio'], ['Official']),
  metadataProfile(2, 'Albums seulement', ['Album'], ['Studio'], ['Official']),
];
/** Modèle d'un nouveau profil (`/metadataprofile/schema`) : rien de retenu. */
export const METADATA_PROFILE_SCHEMA = metadataProfile(undefined, '', [], [], []);

export const ROOT_FOLDERS = [
  {
    id: 1,
    name: 'Musique',
    path: '/music',
    accessible: true,
    freeSpace: 800_000_000_000,
    totalSpace: 2_000_000_000_000,
    defaultQualityProfileId: 1,
    defaultMetadataProfileId: 1,
    defaultMonitorOption: 'all',
    defaultNewItemMonitorOption: 'all',
    defaultTags: [],
  },
];

/** Artistes proposés par la recherche (`/artist/lookup`), hors bibliothèque. */
export const LOOKUP_CANDIDATES = [
  {
    foreignArtistId: 'mb-orage-lent',
    artistName: 'Orage Lent',
    disambiguation: 'groupe de post-rock',
    artistType: 'Group',
    overview: 'Long morceaux instrumentaux et nappes de guitares.',
    genres: ['Post-Rock'],
  },
  {
    foreignArtistId: 'mb-lune-cuivree',
    artistName: 'Lune Cuivrée',
    disambiguation: '',
    artistType: 'Person',
    overview: 'Chanteuse de jazz vocal.',
    genres: ['Jazz'],
  },
];

export function seedLibrary(): {
  artists: MockArtist[];
  albums: MockAlbum[];
  tracks: MockTrack[];
  files: MockTrackFile[];
} {
  const artists: MockArtist[] = [
    {
      id: 1,
      artistName: 'Les Phares',
      sortName: 'phares',
      foreignArtistId: 'mb-les-phares',
      disambiguation: 'groupe de rock nantais',
      artistType: 'Group',
      status: 'continuing',
      overview: 'Rock à guitares, trois albums et un EP.',
      genres: ['Rock', 'Indie'],
      path: '/music/Les Phares',
      qualityProfileId: 1,
      metadataProfileId: 1,
      monitored: true,
      added: isoDay(-200),
    },
    {
      id: 2,
      artistName: 'Écho Polaire',
      sortName: 'echo polaire',
      foreignArtistId: 'mb-echo-polaire',
      disambiguation: '',
      artistType: 'Person',
      status: 'continuing',
      overview: 'Électronique ambiante.',
      genres: ['Electronic', 'Ambient'],
      path: '/music/Écho Polaire',
      qualityProfileId: 2,
      metadataProfileId: 1,
      monitored: true,
      added: isoDay(-30),
    },
    {
      id: 3,
      artistName: 'Vieux Port',
      sortName: 'vieux port',
      foreignArtistId: 'mb-vieux-port',
      disambiguation: '',
      artistType: 'Group',
      status: 'ended',
      overview: 'Chanson française, séparé en 2010.',
      genres: ['Chanson'],
      path: '/music/Vieux Port',
      qualityProfileId: 2,
      metadataProfileId: 2,
      monitored: false,
      added: isoDay(-400),
    },
  ];
  const albums: MockAlbum[] = [
    {
      id: 11,
      artistId: 1,
      title: 'Marée Haute',
      foreignAlbumId: 'mb-maree-haute',
      albumType: 'Album',
      secondaryTypes: [],
      releaseDate: isoDay(-900),
      monitored: true,
      duration: 2_400_000,
      overview: 'Premier album.',
    },
    {
      id: 12,
      artistId: 1,
      title: 'Brise-Lames',
      foreignAlbumId: 'mb-brise-lames',
      albumType: 'Album',
      secondaryTypes: [],
      releaseDate: isoDay(-200),
      monitored: true,
      duration: 2_700_000,
      overview: '',
    },
    {
      id: 13,
      artistId: 1,
      title: 'Lumières du Large',
      foreignAlbumId: 'mb-lumieres',
      albumType: 'EP',
      secondaryTypes: [],
      releaseDate: isoDay(20),
      monitored: true,
      duration: 1_200_000,
      overview: 'EP à paraître.',
    },
    {
      id: 21,
      artistId: 2,
      title: 'Aurores',
      foreignAlbumId: 'mb-aurores',
      albumType: 'Album',
      secondaryTypes: [],
      releaseDate: isoDay(-60),
      monitored: true,
      duration: 3_000_000,
      overview: '',
    },
    {
      id: 22,
      artistId: 2,
      title: 'Banquise (Live)',
      foreignAlbumId: 'mb-banquise',
      albumType: 'Album',
      secondaryTypes: ['Live'],
      releaseDate: isoDay(-5),
      monitored: false,
      duration: 3_300_000,
      overview: '',
    },
    {
      id: 31,
      artistId: 3,
      title: 'Quai des Brumes',
      foreignAlbumId: 'mb-quai',
      albumType: 'Album',
      secondaryTypes: [],
      releaseDate: isoDay(-6000),
      monitored: false,
      duration: 2_500_000,
      overview: '',
    },
  ];
  const tracks: MockTrack[] = [];
  const files: MockTrackFile[] = [];
  // Pistes : `owned` premières pistes présentes sur `count`.
  const plan: [albumId: number, count: number, owned: number, quality: string][] = [
    [11, 4, 4, 'FLAC'],
    [12, 4, 2, 'FLAC'],
    [13, 3, 0, 'FLAC'],
    [21, 3, 3, 'MP3-320'],
    [22, 3, 0, 'MP3-320'],
    [31, 2, 2, 'MP3-256'],
  ];
  let trackId = 100;
  let fileId = 500;
  for (const [albumId, count, owned, quality] of plan) {
    const album = albums.find((entry) => entry.id === albumId);
    if (album === undefined) continue;
    for (let index = 1; index <= count; index += 1) {
      trackId += 1;
      let trackFileId = 0;
      if (index <= owned) {
        fileId += 1;
        trackFileId = fileId;
        files.push({ id: fileId, albumId, artistId: album.artistId, size: 30_000_000, quality });
      }
      tracks.push({
        id: trackId,
        albumId,
        artistId: album.artistId,
        title: `${album.title} — piste ${index}`,
        trackNumber: String(index),
        absoluteTrackNumber: index,
        mediumNumber: 1,
        duration: Math.round(album.duration / count),
        trackFileId,
      });
    }
  }
  return { artists, albums, tracks, files };
}
