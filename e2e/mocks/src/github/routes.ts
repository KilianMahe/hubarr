// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux GitHub (`HUBARR_GITHUB_API_URL` pendant les E2E) : dernière release des
// dépôts suivis par le monitoring, et tags de qBittorrent (projet sans
// releases). SABnzbd et qBittorrent ont une version plus récente que celle des
// faux services ; les autres sont à jour. Hubarr (avis de nouvelle version,
// lot 27) a une release 1.5.1 avec ses notes, plus récente que la version des
// E2E (`HUBARR_VERSION` 1.5.0 dans compose.dev.yml). Un dépôt inconnu répond 404.

import type { FastifyPluginAsync } from 'fastify';

const RELEASES: Record<string, string> = {
  'sabnzbd/sabnzbd': '4.5.0',
  'transmission/transmission': '4.0.6',
  'nzbgetcom/nzbget': 'v24.3',
  'Tautulli/Tautulli': 'v2.14.6',
  'MediaBrowser/Emby.Releases': '4.8.0.0',
  'jellyfin/jellyfin': 'v10.10.7',
  'seerr-team/seerr': 'v2.7.3',
  'morpheus65535/bazarr': 'v1.5.1',
  'connorgallopo/Tracearr': 'v3.3.0',
};

/** Release de Hubarr : notes au format de `tools/publish-notes.js` (section du CHANGELOG). */
const HUBARR_RELEASE = {
  tag_name: 'v1.5.1',
  name: 'Hubarr 1.5.1',
  html_url: 'https://github.com/KilianMahe/hubarr/releases/tag/v1.5.1',
  draft: false,
  prerelease: false,
  published_at: '2026-12-02T09:00:00Z',
  body: [
    '### Added',
    '',
    '- **New version notice**: administrators see a dot on the **About** button when a new version of Hubarr is out, with its [release notes](https://github.com/KilianMahe/hubarr/releases).',
    '',
    '### Fixed',
    '',
    '- `docker stop` no longer waits for open browser tabs.',
  ].join('\n'),
};

const TAGS: Record<string, string[]> = {
  'qbittorrent/qBittorrent': ['release-5.1.0beta1', 'release-5.0.2', 'release-5.0.0'],
  'deluge-torrent/deluge': ['deluge-2.1.1', 'deluge-2.1.0'],
};

export const githubMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', async () => ({ ok: true }));

  app.get<{ Params: { owner: string; repo: string } }>(
    '/repos/:owner/:repo/releases/latest',
    async (request, reply) => {
      const repo = `${request.params.owner}/${request.params.repo}`;
      if (repo === 'KilianMahe/hubarr') return HUBARR_RELEASE;
      const tag = RELEASES[repo];
      if (tag === undefined) return reply.code(404).send({ message: 'Not Found' });
      return { tag_name: tag, html_url: `https://github.com/${repo}/releases/tag/${tag}` };
    },
  );

  app.get<{ Params: { owner: string; repo: string } }>(
    '/repos/:owner/:repo/tags',
    async (request, reply) => {
      const tags = TAGS[`${request.params.owner}/${request.params.repo}`];
      if (tags === undefined) return reply.code(404).send({ message: 'Not Found' });
      return tags.map((name) => ({ name }));
    },
  );
};
