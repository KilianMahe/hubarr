// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux catalogue Audible (#459), monté sous `/audible` : Hubarr l'appelle via
// `HUBARR_AUDIBLE_API_URL` pendant les E2E (`/audible/<marché>/1.0/…` pour
// l'API, `/audible/images/I/<fichier>` pour les couvertures).
//
// Catalogue inventé, le même sur tous les marchés :
// - série « Les Chroniques du Phare » (`B0PHARE001`) : tome 1 et tome 2 sortis,
//   tome 3 annoncé dans 60 jours, et une fiche fantôme du tome 3 sans date
//   (`2200-01-01`), que Hubarr écarte ;
// - livre seul « Le Silence des Glaciers » (`B0GLACE001`), annoncé dans 30 jours ;
// - série « Saga des côtes » (`B0COTES001`) d'Adèle Marronnier, autrice du faux
//   Chaptarr (#461) : tome 1 « Les Marées de septembre » (`B0COTES101`, ASIN
//   du livre audio 12 de Chaptarr) sorti, tome 2 « Le Phare des brumes »
//   annoncé dans 20 jours.
// Chaque tome a un résumé HTML, un éditeur, une durée et sa version (#532).
// La recherche garde les fiches dont le titre et les auteurs contiennent tous
// les mots demandés (`keywords`), ou dont un auteur contient `author` ; le
// mot-clé `lenteur` fait attendre la réponse 15 s (recherche à annuler, #624),
// sans état partagé entre les projets Playwright qui tournent en parallèle.
// `POST /audible/__state` annonce un tome 4 (`{ "tome4": true }`), change la
// date du tome 3 (`{ "tome3Date": "AAAA-MM-JJ" }`) ou son titre
// (`{ "tome3Title": "…" }`, titre très long de #589) ; `POST /audible/__reset`
// rétablit le catalogue.

import type { FastifyPluginAsync } from 'fastify';

type Row = Record<string, unknown>;

const DAY = 86_400_000;
/** Mot-clé d'une recherche lente, et son délai (sous les 20 s de Hubarr). */
export const AUDIBLE_SLOW_KEYWORD = 'lenteur';
export const AUDIBLE_SLOW_MS = 15_000;
const day = (offset: number) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);

export const AUDIBLE_SERIES_ASIN = 'B0PHARE001';
export const AUDIBLE_BOOK_ASIN = 'B0GLACE001';
export const AUDIBLE_COTES_ASIN = 'B0COTES001';

interface State {
  tome3Date: string | null;
  tome3Title: string | null;
  tome4: boolean;
}
const state: State = { tome3Date: null, tome3Title: null, tome4: false };

const AUTHOR = [{ asin: 'B0AUTHOR01', name: 'Maëlle Kerbrat' }];
const NARRATOR = [{ name: 'Jean Lefort' }];

function book(asin: string, title: string, release: string, extra: Row = {}): Row {
  return {
    asin,
    title,
    subtitle: null,
    content_delivery_type: 'SinglePartBook',
    authors: AUTHOR,
    narrators: NARRATOR,
    language: 'french',
    release_date: release,
    // Groupes `product_desc` et `product_attrs` (fiche d'un tome, #532).
    publisher_summary: `<p>${title} : le phare de Kerbrat s'allume pour la dernière fois.</p><p>Un récit &laquo;&nbsp;lu d'une traite&nbsp;&raquo; &amp; plein d'embruns.</p>`,
    publisher_name: 'Éditions du Large',
    runtime_length_min: 612,
    format_type: 'unabridged',
    product_images: { 500: `https://m.media-amazon.com/images/I/${asin}._SL500_.jpg` },
    ...extra,
  };
}

function catalog(): Row[] {
  const series = (sequence: string) => ({
    series: [{ asin: AUDIBLE_SERIES_ASIN, title: 'Les Chroniques du Phare', sequence }],
  });
  const tomes = [
    book('B0PHARE101', 'La Lanterne', '2024-03-01', series('1')),
    book('B0PHARE102', 'La Tempête', '2025-06-10', series('2')),
    book('B0PHARE103', state.tome3Title ?? 'Le Dernier Gardien', state.tome3Date ?? day(60), {
      ...series('3'),
      product_images: {},
    }),
    // Fiche fantôme du tome 3 (ancienne édition sans date).
    book('B0PHARE199', 'Le Dernier Gardien', '2200-01-01', series('3')),
  ];
  if (state.tome4) tomes.push(book('B0PHARE104', 'La Marée Haute', day(120), series('4')));
  return [
    {
      asin: AUDIBLE_SERIES_ASIN,
      title: 'Les Chroniques du Phare',
      content_delivery_type: 'BookSeries',
      authors: AUTHOR,
      product_images: {},
      relationships: tomes.map((tome) => ({
        asin: tome.asin,
        relationship_type: 'series',
        relationship_to_product: 'child',
        sequence: (tome.series as { sequence: string }[])[0]?.sequence,
      })),
    },
    ...tomes,
    book(AUDIBLE_BOOK_ASIN, 'Le Silence des Glaciers', day(30), {
      subtitle: 'Un roman',
      authors: [{ name: 'Inès Varga' }],
    }),
    ...cotes(),
  ];
}

/** Série « Saga des côtes » (#461), d'Adèle Marronnier. */
function cotes(): Row[] {
  const authors = [{ name: 'Adèle Marronnier' }];
  const series = (sequence: string) => ({
    authors,
    series: [{ asin: AUDIBLE_COTES_ASIN, title: 'Saga des côtes', sequence }],
  });
  const tomes = [
    book('B0COTES101', 'Les Marées de septembre', '2025-09-01', series('1')),
    book('B0COTES102', 'Le Phare des brumes', day(20), series('2')),
  ];
  return [
    {
      asin: AUDIBLE_COTES_ASIN,
      title: 'Saga des côtes',
      content_delivery_type: 'BookSeries',
      authors,
      product_images: {},
      relationships: tomes.map((tome, index) => ({
        asin: tome.asin,
        relationship_type: 'series',
        relationship_to_product: 'child',
        sequence: String(index + 1),
      })),
    },
    ...tomes,
  ];
}

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Fiche sans `relationships` sauf demande (`response_groups`). */
function view(product: Row, groups: string): Row {
  if (groups.includes('relationships')) return product;
  const { relationships: _relationships, ...rest } = product;
  return rest;
}

// PNG 1 × 1 (couverture).
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

export const audibleMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', async () => {
    state.tome3Date = null;
    state.tome3Title = null;
    state.tome4 = false;
    return { ok: true };
  });

  app.post<{ Body: Partial<State> }>('/__state', async (request) => {
    if (typeof request.body.tome3Date === 'string') state.tome3Date = request.body.tome3Date;
    if (typeof request.body.tome3Title === 'string') state.tome3Title = request.body.tome3Title;
    if (typeof request.body.tome4 === 'boolean') state.tome4 = request.body.tome4;
    return { ok: true };
  });

  app.get<{ Params: { file: string } }>('/images/I/:file', async (request, reply) => {
    if (!/^B0[A-Z0-9]{8}\._SL500_\.jpg$/.test(request.params.file)) {
      return reply.code(404).send({ message: 'not found' });
    }
    return reply.type('image/png').send(PIXEL);
  });

  app.get<{
    Params: { market: string };
    Querystring: { keywords?: string; author?: string; asins?: string; response_groups?: string };
  }>('/:market/1.0/catalog/products', async (request) => {
    const groups = request.query.response_groups ?? '';
    const all = catalog();
    if (request.query.asins !== undefined) {
      const wanted = request.query.asins.split(',');
      return {
        products: all.filter((p) => wanted.includes(String(p.asin))).map((p) => view(p, groups)),
      };
    }
    const author = request.query.author;
    const words = fold(request.query.keywords ?? '')
      .split(/\s+/)
      .filter((word) => word !== '');
    if (words.includes(AUDIBLE_SLOW_KEYWORD)) {
      await new Promise((resolve) => setTimeout(resolve, AUDIBLE_SLOW_MS));
      return { products: [] };
    }
    const found = all.filter((p) => {
      const names = (p.authors as { name: string }[]).map((a) => fold(a.name));
      if (author !== undefined) return names.some((name) => name.includes(fold(author)));
      const haystack = `${fold(String(p.title))} ${names.join(' ')}`;
      return words.every((word) => haystack.includes(word));
    });
    return { products: found.filter((p) => p.asin !== 'B0PHARE199').map((p) => view(p, groups)) };
  });

  app.get<{
    Params: { market: string; asin: string };
    Querystring: { response_groups?: string };
  }>('/:market/1.0/catalog/products/:asin', async (request, reply) => {
    const product = catalog().find((p) => p.asin === request.params.asin);
    if (product === undefined) return reply.code(404).send({ message: 'Product not found' });
    return { product: view(product, request.query.response_groups ?? '') };
  });
};
