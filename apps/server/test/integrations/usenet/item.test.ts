// SPDX-License-Identifier: AGPL-3.0-or-later
// Un téléchargement usenet lu par son identifiant (import dans BookOrbit,
// #511) : file puis historique, dossier final (`storage` de SABnzbd,
// `FinalDir` sinon `DestDir` de NZBGet), échec, inconnu.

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
const json = { headers: { 'content-type': 'application/json' } };

describe('SABnzbd', () => {
  function sab(queue: object[], history: object[]) {
    const pool = agent.get('http://sab.test');
    pool
      .intercept({ path: (path) => path.includes('mode=queue') && path.includes('nzo_ids=') })
      .reply(200, { queue: { slots: queue } }, json)
      .persist();
    pool
      .intercept({ path: (path) => path.includes('mode=history') && path.includes('nzo_ids=') })
      .reply(200, { history: { slots: history } }, json)
      .persist();
    return new SabnzbdClient(http('sabnzbd', 'http://sab.test'));
  }

  it('en file : progression, pas encore de dossier', async () => {
    const client = sab([{ nzo_id: 'n1', status: 'Downloading', percentage: '42' }], []);
    expect(await client.item('n1')).toEqual({
      status: 'downloading',
      percentage: 42,
      path: null,
      fail: null,
    });
  });

  it('terminé : dossier final ; en échec : motif ; inconnu : `null`', async () => {
    const client = sab(
      [],
      [
        { nzo_id: 'n1', status: 'Completed', storage: '/downloads/complete/Book' },
        { nzo_id: 'n2', status: 'Failed', fail_message: 'Repair failed' },
      ],
    );
    expect(await client.item('n1')).toEqual({
      status: 'completed',
      percentage: 100,
      path: '/downloads/complete/Book',
      fail: null,
    });
    expect(await client.item('n2')).toMatchObject({ status: 'failed', fail: 'Repair failed' });
    expect(await client.item('n3')).toBeNull();
  });
});

describe('NZBGet', () => {
  function nzbget(groups: object[], history: object[]) {
    agent
      .get('http://nzbget.test')
      .intercept({ path: '/jsonrpc', method: 'POST' })
      .reply(({ body }) => {
        const method = (JSON.parse(body as string) as { method: string }).method;
        return {
          statusCode: 200,
          data: { result: method === 'listgroups' ? groups : history },
          responseOptions: json,
        };
      })
      .persist();
    return new NzbgetClient(http('nzbget', 'http://nzbget.test'));
  }

  it('en file, puis dans l’historique (`FinalDir` avant `DestDir`)', async () => {
    const client = nzbget(
      [{ NZBID: 7, Status: 'DOWNLOADING', FileSizeLo: 100, RemainingSizeLo: 25 }],
      [
        { NZBID: 8, Status: 'SUCCESS/ALL', DestDir: '/dl/Book', FinalDir: '/done/Book' },
        { NZBID: 9, Status: 'SUCCESS/ALL', DestDir: '/dl/Other', FinalDir: '' },
        { NZBID: 10, Status: 'FAILURE/PAR' },
      ],
    );
    expect(await client.item('7')).toEqual({
      status: 'downloading',
      percentage: 75,
      path: null,
      fail: null,
    });
    expect(await client.item('8')).toMatchObject({ status: 'completed', path: '/done/Book' });
    expect(await client.item('9')).toMatchObject({ path: '/dl/Other' });
    expect(await client.item('10')).toMatchObject({ status: 'failed', fail: 'FAILURE/PAR' });
    expect(await client.item('11')).toBeNull();
  });
});
