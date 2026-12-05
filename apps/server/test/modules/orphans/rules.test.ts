// SPDX-License-Identifier: AGPL-3.0-or-later
// Fichiers orphelins (lot 16) : chemins (normalisation, correspondances et leur
// détection) et classement des dossiers, sans appel réseau ; dossiers Lidarr
// (fichiers audio, lot 35c).

import { describe, expect, it } from 'vitest';
import {
  classifyRootFile,
  classifyTitleFolder,
  classifyUnknownFolder,
  isExcluded,
  mediaPresence,
  type ClassifyContext,
  type MediaCoverage,
  type ScannedFile,
  type ScannedFolder,
} from '../../../src/modules/orphans/classify';
import {
  applyMapping,
  detectMappings,
  isUnder,
  normalizePath,
  parentOf,
  relativeTo,
  reverseMapping,
} from '../../../src/modules/orphans/paths';
import { parseOrphanKey } from '../../../src/modules/orphans/service';

function file(path: string, size = 100): ScannedFile {
  return { name: path.slice(path.lastIndexOf('/') + 1), path, size, modifiedAt: null };
}

function folder(
  path: string,
  files: ScannedFile[] = [],
  folders: ScannedFolder[] = [],
): ScannedFolder {
  return { name: path.slice(path.lastIndexOf('/') + 1), path, modifiedAt: null, files, folders };
}

function context(media: MediaCoverage[] = []): ClassifyContext {
  return { service: 'radarr', slug: 'radarr', instance: 'Radarr', root: '/movies', media };
}

describe('chemins', () => {
  it('normalise les séparateurs et le / final', () => {
    expect(normalizePath('/movies/')).toBe('/movies');
    expect(normalizePath('D:\\Films\\Dune\\')).toBe('D:/Films/Dune');
    expect(normalizePath('/')).toBe('/');
  });

  it('reconnaît un chemin sous un dossier, à la frontière d’un segment', () => {
    expect(isUnder('/movies/Dune', '/movies')).toBe(true);
    expect(isUnder('/movies', '/movies')).toBe(true);
    expect(isUnder('/movies2/Dune', '/movies')).toBe(false);
    expect(isUnder('/movies', '/')).toBe(true);
    expect(parentOf('/movies/Dune/a.mkv')).toBe('/movies/Dune');
    expect(relativeTo('/movies/Dune/a.mkv', '/movies')).toBe('Dune/a.mkv');
  });

  it('applique le préfixe le plus long, et sa correspondance inverse', () => {
    const mappings = [
      { from: '/data', to: '/other' },
      { from: '/data/movies', to: '/movies' },
    ];
    expect(applyMapping('/data/movies/Dune/a.mkv', mappings)).toBe('/movies/Dune/a.mkv');
    expect(applyMapping('/data/tv/x.mkv', mappings)).toBe('/other/tv/x.mkv');
    expect(applyMapping('/elsewhere/x.mkv', mappings)).toBe('/elsewhere/x.mkv');
    expect(reverseMapping('/movies/Dune', mappings)).toBe('/data/movies/Dune');
  });

  it('détecte la correspondance d’après les fichiers communs', () => {
    const arr = [
      '/movies/Dune (2021)/Dune.mkv',
      '/movies/Alien (1979)/Alien.mkv',
      '/movies/Up (2009)/Up.mkv',
    ];
    const media = arr.map((path) => path.replace('/movies', '/data/media/movies'));
    expect(detectMappings(arr, media)).toEqual([{ from: '/data/media/movies', to: '/movies' }]);
    // Mêmes chemins des deux côtés : aucune correspondance nécessaire.
    expect(detectMappings(arr, arr)).toEqual([]);
  });

  it('écarte une paire isolée sur une grosse bibliothèque', () => {
    const arr = Array.from({ length: 6 }, (_, i) => `/movies/T${i}/T${i}.mkv`);
    const media = [...arr.map((path) => path.replace('/movies', '/data/movies'))];
    media[0] = '/weird/T0/T0.mkv';
    expect(detectMappings(arr, media)).toEqual([{ from: '/data/movies', to: '/movies' }]);
  });

  it('décompose une clé, chemin avec deux-points compris', () => {
    expect(parseOrphanKey('sonarr:sonarr-4k:D:/TV/Show')).toEqual({
      service: 'sonarr',
      slug: 'sonarr-4k',
      path: 'D:/TV/Show',
    });
    expect(parseOrphanKey('lidarr:musique:/music/a.flac')).toEqual({
      service: 'lidarr',
      slug: 'musique',
      path: '/music/a.flac',
    });
    expect(parseOrphanKey('bazarr:x:/a')).toBeNull();
  });
});

describe('présence sur les serveurs média', () => {
  const plex: MediaCoverage = {
    server: 'plex',
    roots: ['/movies'],
    files: new Set(['/movies/A/a.mkv']),
  };
  const emby: MediaCoverage = { server: 'emby', roots: ['/movies'], files: new Set() };

  it('inconnue si aucun serveur ne couvre le dossier', () => {
    expect(mediaPresence('/tv/x.mkv', [plex])).toEqual({ inMediaServer: null, missingFrom: [] });
  });

  it('présente sur l’un, absente de l’autre', () => {
    expect(mediaPresence('/movies/A/a.mkv', [plex, emby])).toEqual({
      inMediaServer: true,
      missingFrom: ['emby'],
    });
    expect(mediaPresence('/movies/B/b.mkv', [plex])).toEqual({
      inMediaServer: false,
      missingFrom: ['plex'],
    });
  });
});

describe('classement', () => {
  it('dossier inconnu : une entrée de vidéos, d’annexes, d’autres fichiers ou vide', () => {
    const videos = folder('/movies/Inconnu', [
      file('/movies/Inconnu/x.mkv', 500),
      file('/movies/Inconnu/x.srt', 5),
    ]);
    expect(classifyUnknownFolder(context(), videos)).toMatchObject([
      {
        kind: 'untracked',
        folder: true,
        fileCount: 2,
        sizeBytes: 505,
        name: 'Inconnu',
        title: null,
      },
    ]);
    expect(
      classifyUnknownFolder(context(), folder('/movies/Vide', [file('/movies/Vide/.DS_Store')])),
    ).toMatchObject([{ kind: 'empty_folder', fileCount: 0 }]);
    expect(
      classifyUnknownFolder(context(), folder('/movies/N', [file('/movies/N/a.nfo')]))[0]?.kind,
    ).toBe('extra');
    expect(
      classifyUnknownFolder(context(), folder('/movies/T', [file('/movies/T/a.txt')]))[0]?.kind,
    ).toBe('other');
  });

  it('dossier inconnu dont une vidéo est connue du serveur média', () => {
    const media: MediaCoverage[] = [
      { server: 'plex', roots: ['/movies'], files: new Set(['/movies/I/x.mkv']) },
    ];
    const [item] = classifyUnknownFolder(
      context(media),
      folder('/movies/I', [file('/movies/I/x.mkv')]),
    );
    expect(item).toMatchObject({ kind: 'untracked', inMediaServer: true });
  });

  it('dossier d’un film : vidéo non suivie, annexes isolées, bonus Plex et sous-dossier vide', () => {
    const tree = folder(
      '/movies/Dune (2021)',
      [
        file('/movies/Dune (2021)/Dune.mkv'),
        file('/movies/Dune (2021)/Dune.fr.srt'),
        file('/movies/Dune (2021)/poster.jpg'),
        file('/movies/Dune (2021)/Dune.old.avi'),
        file('/movies/Dune (2021)/Dune-trailer.mp4'),
        file('/movies/Dune (2021)/Autre.en.srt'),
        file('/movies/Dune (2021)/release.txt'),
        file('/movies/Dune (2021)/.plexmatch'),
      ],
      [
        folder('/movies/Dune (2021)/Featurettes', [
          file('/movies/Dune (2021)/Featurettes/Making of.mkv'),
        ]),
        folder('/movies/Dune (2021)/Subs', [file('/movies/Dune (2021)/Subs/2_English.srt')]),
        folder('/movies/Dune (2021)/Vide'),
      ],
    );
    const items = classifyTitleFolder(
      context(),
      tree,
      'Dune',
      new Set(['/movies/Dune (2021)/Dune.mkv']),
    );
    expect(items.map((item) => [item.kind, item.name])).toEqual([
      ['untracked', 'Dune (2021)/Dune.old.avi'],
      ['extra', 'Dune (2021)/Autre.en.srt'],
      ['other', 'Dune (2021)/release.txt'],
      ['empty_folder', 'Dune (2021)/Vide'],
    ]);
    expect(items[0]?.title).toBe('Dune');
  });

  it('dossier d’un film sans vidéo : images et .nfo isolés', () => {
    const tree = folder('/movies/Up', [
      file('/movies/Up/poster.jpg'),
      file('/movies/Up/movie.nfo'),
    ]);
    expect(classifyTitleFolder(context(), tree, 'Up', new Set()).map((item) => item.kind)).toEqual([
      'extra',
      'extra',
    ]);
    // Dossier du titre vide : film encore manquant, rien à signaler.
    expect(classifyTitleFolder(context(), folder('/movies/Up'), 'Up', new Set())).toEqual([]);
  });

  it('vidéo suivie absente du serveur média qui couvre le dossier', () => {
    const media: MediaCoverage[] = [{ server: 'plex', roots: ['/movies'], files: new Set() }];
    const tree = folder('/movies/A', [file('/movies/A/a.mkv')]);
    expect(
      classifyTitleFolder(context(media), tree, 'A', new Set(['/movies/A/a.mkv'])),
    ).toMatchObject([{ kind: 'not_in_media_server', missingFrom: ['plex'], inMediaServer: false }]);
    // Sans serveur média : rien à signaler.
    expect(classifyTitleFolder(context(), tree, 'A', new Set(['/movies/A/a.mkv']))).toEqual([]);
  });

  it('fichiers posés à la racine', () => {
    expect(classifyRootFile(context(), file('/movies/film.mkv'))[0]?.kind).toBe('untracked');
    expect(classifyRootFile(context(), file('/movies/notes.txt'))[0]?.kind).toBe('other');
    expect(classifyRootFile(context(), file('/movies/Thumbs.db'))).toEqual([]);
  });

  it('exclusion d’un dossier : son contenu aussi', () => {
    const [item] = classifyRootFile(context(), file('/movies/film.mkv'));
    expect(item).toBeDefined();
    if (item === undefined) return;
    expect(isExcluded(item, ['radarr:radarr:/movies/film.mkv'])).toBe(true);
    expect(isExcluded(item, ['radarr:radarr:/movies'])).toBe(true);
    expect(isExcluded(item, ['radarr:autre:/movies'])).toBe(false);
    expect(isExcluded(item, ['radarr:radarr:/movies/film'])).toBe(false);
  });
});

describe('dossiers Lidarr (lot 35c)', () => {
  const music: ClassifyContext = {
    service: 'lidarr',
    slug: 'musique',
    instance: 'Musique',
    root: '/music',
    media: [],
  };

  it('dossier d’un artiste : pistes non suivies, annexes d’album, paroles', () => {
    const album = '/music/Artiste/Album (2026)';
    const tree = folder(
      '/music/Artiste',
      [file('/music/Artiste/artist.jpg')],
      [
        folder(album, [
          file(`${album}/01 - Titre.flac`),
          file(`${album}/02 - Titre.flac`),
          file(`${album}/01 - Titre.lrc`),
          file(`${album}/cover.jpg`),
          file(`${album}/Album.cue`),
          file(`${album}/rip.log`),
          file(`${album}/Paroles.lrc`),
          file(`${album}/notes.txt`),
        ]),
        folder('/music/Artiste/Trailers', [file('/music/Artiste/Trailers/live-trailer.mp3')]),
      ],
    );
    const items = classifyTitleFolder(
      music,
      tree,
      'Artiste',
      new Set([`${album}/01 - Titre.flac`]),
    );
    expect(items.map((item) => [item.kind, item.name])).toEqual([
      ['untracked', 'Artiste/Album (2026)/02 - Titre.flac'],
      ['extra', 'Artiste/Album (2026)/Paroles.lrc'],
      ['other', 'Artiste/Album (2026)/notes.txt'],
      // Pas de bonus Plex pour la musique : un mp3 est une piste.
      ['untracked', 'Artiste/Trailers/live-trailer.mp3'],
    ]);
    expect(items[0]?.inMediaServer).toBeNull();
  });

  it('dossier inconnu de pistes et fichier audio à la racine : non suivis', () => {
    expect(
      classifyUnknownFolder(music, folder('/music/Inconnu', [file('/music/Inconnu/a.opus')])),
    ).toMatchObject([
      { kind: 'untracked', service: 'lidarr', key: 'lidarr:musique:/music/Inconnu' },
    ]);
    expect(classifyRootFile(music, file('/music/piste.mp3'))[0]?.kind).toBe('untracked');
    // Une vidéo n'est pas un média pour Lidarr.
    expect(classifyRootFile(music, file('/music/clip.mkv'))[0]?.kind).toBe('other');
    expect(classifyRootFile(context(), file('/movies/theme.mp3'))[0]?.kind).toBe('extra');
  });
});
