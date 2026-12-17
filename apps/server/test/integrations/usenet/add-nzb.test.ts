// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi d'un NZB avec l'identifiant du téléchargement en retour (chaîne
// « Livres audio », #531) : `nzo_ids` de SABnzbd, `NZBID` de NZBGet.

import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HttpClient, ServiceHealthCache } from '../../../src/integrations/http';
import { NzbgetClient, SabnzbdClient } from '../../../src/integrations/usenet/clients';

let agent: MockAgent;
beforeEach(() => {
  agent = new MockAgent();
  agent.disableNetConnect();
});
afterEach(async () => {
  await agent.close();
});

const http = (service: 'sabnzbd' | 'nzbget', baseUrl: string) =>
  new HttpClient({ service, baseUrl, health: new ServiceHealthCache(), dispatcher: agent });
const nzb = { name: 'book.nzb', content: Buffer.from('<nzb/>') };

describe('addNzb', () => {
  it('SABnzbd : premier `nzo_id`, `null` s’il n’y en a pas', async () => {
    const pool = agent.get('http://sab.test');
    const reply = (body: object) =>
      pool
        .intercept({
          path: (path) => path.startsWith('/api?') && path.includes('mode=addfile'),
          method: 'POST',
        })
        .reply(200, body, { headers: { 'content-type': 'application/json' } });
    reply({ status: true, nzo_ids: ['SABnzbd_nzo_1'] });
    reply({ status: true, nzo_ids: [] });
    const client = new SabnzbdClient(http('sabnzbd', 'http://sab.test'));
    expect(await client.addNzb(nzb, 'audiobooks')).toBe('SABnzbd_nzo_1');
    expect(await client.addNzb(nzb, null)).toBeNull();
  });

  it('NZBGet : `NZBID` en texte ; `true` des anciennes versions : `null`', async () => {
    const pool = agent.get('http://nzbget.test');
    const reply = (result: unknown) =>
      pool
        .intercept({ path: '/jsonrpc', method: 'POST' })
        .reply(200, { result }, { headers: { 'content-type': 'application/json' } });
    reply(42);
    reply(true);
    const client = new NzbgetClient(http('nzbget', 'http://nzbget.test'));
    expect(await client.addNzb(nzb, 'audiobooks')).toBe('42');
    expect(await client.addNzb(nzb, null)).toBeNull();
  });
});
