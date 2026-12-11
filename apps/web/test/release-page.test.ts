// SPDX-License-Identifier: AGPL-3.0-or-later
// Page de la release d'un fichier (#407) : grab du dernier import (relié par
// `downloadId`), sinon dernier grab avec une URL, sinon rien.

import { describe, expect, it } from 'vitest';
import { releasePage, type ReleaseHistoryEvent } from '../src/components/release-page';

const event = (
  eventType: string,
  date: string,
  downloadId: string | null,
  infoUrl: string | null = null,
  indexer: string | null = 'Idx',
): ReleaseHistoryEvent => ({ eventType, date, downloadId, infoUrl, indexer });

describe('releasePage', () => {
  it('grab du téléchargement importé en dernier, casse ignorée', () => {
    expect(
      releasePage([
        event('grabbed', '2026-11-01T00:00:00Z', 'OLD', 'https://idx.test/old'),
        event('grabbed', '2026-11-03T00:00:00Z', 'NEWER', 'https://idx.test/newer', 'Autre'),
        event('downloadFolderImported', '2026-11-02T00:00:00Z', 'OLD'),
      ]),
    ).toEqual({ url: 'https://idx.test/old', indexer: 'Idx' });
    expect(
      releasePage([
        event('grabbed', '2026-11-01T00:00:00Z', 'abc', 'https://idx.test/abc'),
        event('downloadFolderImported', '2026-11-02T00:00:00Z', 'ABC'),
      ])?.url,
    ).toBe('https://idx.test/abc');
  });

  it('sans import relié : dernier grab avec une URL ; sinon rien', () => {
    expect(
      releasePage([
        event('grabbed', '2026-11-01T00:00:00Z', 'A', 'https://idx.test/a'),
        event('grabbed', '2026-11-02T00:00:00Z', 'B', null),
        event('downloadFolderImported', '2026-11-03T00:00:00Z', 'MANUEL'),
      ]),
    ).toEqual({ url: 'https://idx.test/a', indexer: 'Idx' });
    expect(releasePage([event('downloadFolderImported', '2026-11-03T00:00:00Z', 'X')])).toBeNull();
    expect(releasePage([])).toBeNull();
  });
});
