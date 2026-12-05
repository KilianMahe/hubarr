// SPDX-License-Identifier: AGPL-3.0-or-later
// Administration simulée du faux Lidarr (lot 35b) : profils de qualité
// (définitions, limites ; aucun format personnalisé), profils de métadonnées
// (modèle `/schema`) et dossiers racine (nom et profils par défaut exigés,
// comme le validateur de Lidarr). État en mémoire, remis à zéro avec le service.

import type { FastifyInstance } from 'fastify';
import {
  METADATA_PROFILES,
  METADATA_PROFILE_SCHEMA,
  QUALITY_DEFINITIONS,
  QUALITY_PROFILES,
  ROOT_FOLDERS,
} from './fixtures';

type Item = Record<string, unknown> & { id: number };

const clone = <T>(value: T): T => structuredClone(value);

function initialState() {
  return {
    qualityProfiles: clone(QUALITY_PROFILES) as Item[],
    definitions: clone(QUALITY_DEFINITIONS) as Item[],
    metadataProfiles: clone(METADATA_PROFILES) as Item[],
    rootFolders: clone(ROOT_FOLDERS) as Item[],
    nextId: 100,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Enregistre les routes d'administration ; renvoie la remise à zéro. */
export function lidarrAdmin(app: FastifyInstance): { reset(): void } {
  let state = initialState();
  const notFound = { message: 'NotFound' };

  /** Ressource CRUD simple (liste, ajout, modification, suppression). */
  function resource(path: string, list: () => Item[], validate?: (body: Item) => string | null) {
    app.get(path, async () => list());
    app.post(path, async (request, reply) => {
      const body = { ...(isRecord(request.body) ? request.body : {}) } as Item;
      const error = validate?.(body) ?? null;
      if (error !== null) {
        return reply.code(400).send([{ propertyName: 'Name', errorMessage: error }]);
      }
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

  resource('/api/v1/qualityprofile', () => state.qualityProfiles);
  app.get('/api/v1/qualitydefinition', async () => state.definitions);
  app.put('/api/v1/qualitydefinition/update', async (request) => {
    if (Array.isArray(request.body)) state.definitions = request.body as Item[];
    return state.definitions;
  });
  app.get('/api/v1/qualitydefinition/limits', async () => ({ min: 0, max: 1500 }));
  app.get('/api/v1/customformat', async () => []);

  app.get('/api/v1/metadataprofile/schema', async () => clone(METADATA_PROFILE_SCHEMA));
  resource(
    '/api/v1/metadataprofile',
    () => state.metadataProfiles,
    (body) =>
      typeof body.name === 'string' && body.name.trim() !== '' ? null : "'Name' must not be empty.",
  );

  resource(
    '/api/v1/rootfolder',
    () => state.rootFolders,
    (body) => {
      if (typeof body.name !== 'string' || body.name === '') return "'Name' must not be empty.";
      const profile = (list: Item[], id: unknown) => list.some((item) => item.id === id);
      if (!profile(state.qualityProfiles, body.defaultQualityProfileId)) {
        return 'Quality profile does not exist';
      }
      if (!profile(state.metadataProfiles, body.defaultMetadataProfileId)) {
        return 'Metadata profile does not exist';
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
