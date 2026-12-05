// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration simulée du faux Chaptarr (lot 36b) : profils de qualité par
// format (modèle `/schema?mediaType=`), définitions, profils de métadonnées
// (modèle `/schema`, `profileType` numérique) et dossiers racine typés (profils
// exigés pour les formats du dossier, refusés pour l'autre, comme le
// validateur de Chaptarr). Les listes filtrent par `mediaType`, comme
// l'ajout d'un livre les lit. État en mémoire, remis à zéro avec le service.

import type { FastifyInstance } from 'fastify';
import {
  AUDIOBOOK_QUALITIES,
  EBOOK_QUALITIES,
  METADATA_PROFILES,
  METADATA_PROFILE_SCHEMA,
  QUALITY_DEFINITIONS,
  QUALITY_PROFILES,
  ROOT_FOLDERS,
  qualityItems,
} from './fixtures';

type Item = Record<string, unknown> & { id: number };
type MediaType = 'ebook' | 'audiobook';

const clone = <T>(value: T): T => structuredClone(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const mediaTypeOf = (value: unknown): MediaType | null =>
  value === 'ebook' || value === 'audiobook' ? value : null;
/** `MetadataProfileType` / `FolderType` de Chaptarr : 1 livre audio, 2 livre. */
const TYPE_NUMBER: Record<MediaType, number> = { audiobook: 1, ebook: 2 };

function initialState() {
  return {
    qualityProfiles: clone(QUALITY_PROFILES) as Item[],
    definitions: clone(QUALITY_DEFINITIONS) as Item[],
    metadataProfiles: clone(METADATA_PROFILES) as Item[],
    rootFolders: clone(ROOT_FOLDERS) as Item[],
    nextId: 100,
  };
}

/** Enregistre les routes d'administration ; renvoie la remise à zéro. */
export function chaptarrAdmin(app: FastifyInstance): { reset(): void } {
  let state = initialState();
  const notFound = { message: 'NotFound' };
  const queryType = (query: unknown) => mediaTypeOf(isRecord(query) ? query.mediaType : undefined);
  const validation = (message: string) => [{ propertyName: 'Name', errorMessage: message }];

  /** Ajout, modification et suppression d'une ressource (liste fournie). */
  function writable(path: string, list: () => Item[], validate?: (body: Item) => string | null) {
    app.post(path, async (request, reply) => {
      const body = { ...(isRecord(request.body) ? request.body : {}) } as Item;
      const error = validate?.(body) ?? null;
      if (error !== null) return reply.code(400).send(validation(error));
      const item = { ...body, id: (state.nextId += 1) };
      list().push(item);
      return reply.code(201).send(item);
    });
    app.put(`${path}/:id`, async (request, reply) => {
      const id = Number((request.params as { id: string }).id);
      const items = list();
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) return reply.code(404).send(notFound);
      const item = { ...(isRecord(request.body) ? request.body : {}), id } as Item;
      items[index] = item;
      return reply.code(202).send(item);
    });
    app.delete(`${path}/:id`, async (request, reply) => {
      const id = Number((request.params as { id: string }).id);
      const items = list();
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) return reply.code(404).send(notFound);
      items.splice(index, 1);
      return reply.code(200).send({});
    });
  }
  const named = (body: Item) =>
    typeof body.name === 'string' && body.name.trim() !== '' ? null : "'Name' must not be empty.";

  // ── Qualité ─────────────────────────────────────────────────────────────────
  app.get('/api/v1/qualityprofile', async (request) => {
    const mediaType = queryType(request.query);
    return state.qualityProfiles.filter(
      (profile) => mediaType === null || profile.profileType === mediaType,
    );
  });
  app.get('/api/v1/qualityprofile/schema', async (request) => {
    const mediaType = queryType(request.query) ?? 'ebook';
    return {
      name: '',
      profileType: mediaType,
      upgradeAllowed: false,
      cutoff: 0,
      items: qualityItems(mediaType === 'ebook' ? EBOOK_QUALITIES : AUDIOBOOK_QUALITIES, []),
      formatItems: [],
      minFormatScore: 0,
      cutoffFormatScore: 0,
    };
  });
  writable(
    '/api/v1/qualityprofile',
    () => state.qualityProfiles,
    (body) =>
      named(body) ?? (mediaTypeOf(body.profileType) === null ? 'ProfileType is required' : null),
  );
  app.get('/api/v1/qualitydefinition', async () => state.definitions);
  app.put('/api/v1/qualitydefinition/update', async (request) => {
    if (Array.isArray(request.body)) state.definitions = request.body as Item[];
    return state.definitions;
  });
  app.get('/api/v1/customformat', async () => []);

  // ── Profils de métadonnées ────────────────────────────────────────────────
  app.get('/api/v1/metadataprofile', async (request) => {
    const mediaType = queryType(request.query);
    return state.metadataProfiles.filter(
      (profile) =>
        mediaType === null ||
        profile.profileType === 0 ||
        profile.profileType === TYPE_NUMBER[mediaType],
    );
  });
  app.get('/api/v1/metadataprofile/schema', async () => clone(METADATA_PROFILE_SCHEMA));
  writable('/api/v1/metadataprofile', () => state.metadataProfiles, named);

  // ── Dossiers racine ───────────────────────────────────────────────────────
  app.get('/api/v1/rootfolder', async (request) => {
    const mediaType = queryType(request.query);
    return state.rootFolders.filter(
      (folder) =>
        mediaType === null ||
        folder.folderType === 0 ||
        folder.folderType === TYPE_NUMBER[mediaType],
    );
  });
  writable(
    '/api/v1/rootfolder',
    () => state.rootFolders,
    (body) => {
      const error = named(body);
      if (error !== null) return error;
      if (typeof body.path !== 'string' || !body.path.startsWith('/')) return 'Path is invalid';
      const type = body.folderType;
      if (type !== 0 && type !== 1 && type !== 2) return 'Invalid folder type.';
      const formats: MediaType[] =
        type === 0 ? ['ebook', 'audiobook'] : [type === 1 ? 'audiobook' : 'ebook'];
      for (const format of ['ebook', 'audiobook'] as const) {
        const quality = body[`${format}QualityProfileId`];
        const metadata = body[`${format}MetadataProfileId`];
        if (!formats.includes(format)) {
          if (quality != null || metadata != null) {
            return format === 'ebook'
              ? 'Audiobook-only folders cannot have ebook settings'
              : 'Ebook-only folders cannot have audiobook settings';
          }
          continue;
        }
        if (
          !state.qualityProfiles.some((item) => item.id === quality && item.profileType === format)
        ) {
          return `A valid ${format} quality profile is required`;
        }
        if (!state.metadataProfiles.some((item) => item.id === metadata)) {
          return `An ${format} metadata profile is required`;
        }
      }
      return null;
    },
  );

  return {
    reset() {
      state = initialState();
    },
  };
}
