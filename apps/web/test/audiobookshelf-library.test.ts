// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Audiobookshelf de la famille Livres (#618) : critères lus et écrits
// dans l'URL, badge d'écoute, position, images proxifiées, onglets.
import { describe, expect, it } from 'vitest';
import {
  audiobookshelfAuthorImage,
  audiobookshelfCoverById,
} from '../src/features/audiobookshelf/audiobookshelf-api';
import {
  AUDIOBOOKSHELF_PAGES,
  AUDIOBOOKSHELF_ROUTE_TABS,
} from '../src/features/audiobookshelf/audiobookshelf-pages';
import {
  audiobookshelfApiParams,
  audiobookshelfQueryOf,
  audiobookshelfRouteQuery,
  clockTime,
  listenStatusChip,
} from '../src/features/audiobookshelf/library';
import { BOOK_SERVICES, isBookService } from '../src/app/services';

describe('critères du parcours Audiobookshelf', () => {
  it('donne les valeurs par défaut sans critère', () => {
    expect(audiobookshelfQueryOf({})).toEqual({ q: '', status: 'all', sort: 'added', page: 1 });
  });

  it('lit les critères connus et écarte les valeurs inconnues', () => {
    expect(
      audiobookshelfQueryOf({
        q: '  martian ',
        library: 'lib-audiobooks',
        status: 'in_progress',
        sort: 'last_listened',
        page: '3',
      }),
    ).toEqual({
      q: 'martian',
      library: 'lib-audiobooks',
      status: 'in_progress',
      sort: 'last_listened',
      page: 3,
    });
    expect(
      audiobookshelfQueryOf({ library: '../x', status: 'podcast', sort: 'rating', page: '-1' }),
    ).toEqual({ q: '', status: 'all', sort: 'added', page: 1 });
  });

  it("n'écrit que les valeurs différentes du défaut", () => {
    expect(audiobookshelfRouteQuery({ q: '', status: 'all', sort: 'added', page: 1 })).toEqual({});
    const query = {
      q: 'dune',
      library: 'lib-2',
      status: 'finished',
      sort: 'title',
      page: 2,
    } as const;
    expect(audiobookshelfRouteQuery(query)).toEqual({
      q: 'dune',
      library: 'lib-2',
      status: 'finished',
      sort: 'title',
      page: '2',
    });
    expect(audiobookshelfApiParams(query).toString()).toBe(
      'q=dune&library=lib-2&status=finished&sort=title&page=2',
    );
  });
});

describe('affichage', () => {
  it("colore l'état d'écoute, sans badge pour un livre pas commencé", () => {
    expect(listenStatusChip('not_started')).toBeNull();
    expect(listenStatusChip('in_progress')).toEqual({ status: 'in_progress', color: 'info' });
    expect(listenStatusChip('finished')).toEqual({ status: 'finished', color: 'success' });
  });

  it('écrit une position en heures, minutes et secondes', () => {
    expect(clockTime(65)).toBe('1:05');
    expect(clockTime(3 * 3600 + 2 * 60 + 9.8)).toBe('3:02:09');
    expect(clockTime(-4)).toBe('0:00');
  });

  it('proxifie le portrait d’un auteur et la couverture par identifiant', () => {
    expect(audiobookshelfAuthorImage({ id: 'a1', hasImage: false, imageVersion: '1' })).toBeNull();
    expect(audiobookshelfAuthorImage({ id: 'a1', hasImage: true, imageVersion: '17' })).toBe(
      'api/audiobookshelf/authors/a1/image?t=17',
    );
    expect(audiobookshelfCoverById(null)).toBeNull();
    expect(audiobookshelfCoverById('li 1')).toBe('api/audiobookshelf/items/li%201/cover');
  });
});

describe('onglets et famille Livres', () => {
  it('propose livres, écoute, auteurs et séries ; une fiche active son onglet', () => {
    expect(AUDIOBOOKSHELF_PAGES.map((page) => page.name)).toEqual([
      'audiobookshelf',
      'audiobookshelf-listening',
      'audiobookshelf-authors',
      'audiobookshelf-series',
    ]);
    const active = (name: string) =>
      AUDIOBOOKSHELF_ROUTE_TABS.filter((tab) =>
        tab.matches?.({ name } as Parameters<NonNullable<typeof tab.matches>>[0]),
      ).map((tab) => (tab.to as { name: string }).name);
    expect(active('audiobookshelf-book')).toEqual(['audiobookshelf']);
    expect(active('audiobookshelf-serie')).toEqual(['audiobookshelf-series']);
    expect(active('audiobookshelf-author')).toEqual(['audiobookshelf-authors']);
  });

  it('range Audiobookshelf parmi les services de livres', () => {
    expect(BOOK_SERVICES).toContain('audiobookshelf');
    expect(isBookService('audiobookshelf')).toBe(true);
    expect(isBookService('radarr')).toBe(false);
  });
});
