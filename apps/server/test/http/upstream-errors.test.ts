// SPDX-License-Identifier: AGPL-3.0-or-later
// Erreur d'un service amont renvoyée au navigateur (#246) : le message court
// du service est gardé, sans URL ni adresse IP.

import { describe, expect, it } from 'vitest';
import { scrubAddresses, upstreamToApiError } from '../../src/http/errors';
import { UpstreamError } from '../../src/integrations/http/errors';

describe('upstreamToApiError', () => {
  it('message du service sans URL ni adresse', () => {
    const error = new UpstreamError('http', {
      service: 'radarr',
      status: 500,
      message: 'Unable to reach http://192.168.1.20:7878/api and 10.0.0.5:9091 or [fd00::1]:80',
    });
    const { status, body } = upstreamToApiError(error);
    expect(status).toBe(502);
    expect(body.message).toBe('Unable to reach [url] and [address] or [address]');
  });

  it('message sans adresse inchangé', () => {
    expect(scrubAddresses('Path does not exist: /movies/Dune (2021)')).toBe(
      'Path does not exist: /movies/Dune (2021)',
    );
    expect(scrubAddresses('Version 5.2.1.9000 required')).toBe('Version 5.2.1.9000 required');
  });
});
