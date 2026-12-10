// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi des demandes (#380) : frise, couleur de l'état et action d'un blocage
// selon les droits du compte.

import type { RequestTrackItem } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  STAGE_COUNT,
  stageIndex,
  trackAction,
  trackColor,
} from '../src/features/dashboard/request-tracking';

const target = { service: 'radarr' as const, slug: 'films', id: 7 };
const item = (over: Partial<RequestTrackItem> = {}) => ({
  stage: 'searching' as RequestTrackItem['stage'],
  issue: null as RequestTrackItem['issue'],
  target,
  ...over,
});
const all = () => true;
const none = () => false;

describe('frise et couleur', () => {
  it('six étapes, de demandée à disponible', () => {
    expect(STAGE_COUNT).toBe(6);
    expect(stageIndex({ stage: 'requested' })).toBe(0);
    expect(stageIndex({ stage: 'available' })).toBe(5);
  });

  it('erreur, avertissement, disponible, en cours', () => {
    expect(trackColor(item({ issue: 'download_error' }))).toBe('error');
    expect(trackColor(item({ issue: 'seerr_failed' }))).toBe('error');
    expect(trackColor(item({ issue: 'no_release' }))).toBe('warning');
    expect(trackColor(item({ stage: 'available' }))).toBe('success');
    expect(trackColor(item())).toBe('primary');
  });
});

describe('action d’un blocage', () => {
  it('sans blocage : aucune action', () => {
    expect(trackAction(item(), all)).toBeNull();
  });

  it('import bloqué, erreur : file de l’instance', () => {
    expect(trackAction(item({ issue: 'import_blocked' }), all)).toEqual({
      to: { name: 'radarr-queue', params: { slug: 'films' } },
      labelKey: 'dashboard.request_tracking.action_import',
    });
    expect(
      trackAction(
        item({ issue: 'download_error', target: { service: 'sonarr', slug: 'tv', id: 3 } }),
        all,
      )?.to,
    ).toEqual({ name: 'sonarr-queue', params: { slug: 'tv' } });
  });

  it('aucune release, non surveillée : fiche', () => {
    expect(trackAction(item({ issue: 'no_release' }), all)).toEqual({
      to: { name: 'radarr-movie', params: { slug: 'films', id: '7' } },
      labelKey: 'dashboard.request_tracking.action_open',
    });
    expect(trackAction(item({ issue: 'not_monitored', target: null }), all)).toBeNull();
  });

  it('envoi Seerr en échec : demandes Seerr', () => {
    expect(trackAction(item({ issue: 'seerr_failed', target: null }), all)?.to).toEqual({
      name: 'seerr',
    });
  });

  it('sans droit de lecture : aucune action', () => {
    expect(trackAction(item({ issue: 'import_blocked' }), none)).toBeNull();
    expect(trackAction(item({ issue: 'seerr_failed' }), none)).toBeNull();
  });
});
