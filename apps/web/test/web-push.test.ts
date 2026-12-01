// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push côté navigateur : conversions base64url de la clé VAPID et des clés
// de l'abonnement, nom lisible de l'appareil.
import { describe, expect, it } from 'vitest';
import { base64UrlToBytes, bytesToBase64Url, deviceLabel } from '../src/features/profile/web-push';

describe('base64url', () => {
  it('aller-retour sans remplissage, alphabet URL', () => {
    const bytes = new Uint8Array([4, 251, 255, 0, 62, 63, 190]);
    const encoded = bytesToBase64Url(bytes.buffer);
    expect(encoded).toBe('BPv_AD4_vg');
    expect([...base64UrlToBytes(encoded)]).toEqual([...bytes]);
    expect(bytesToBase64Url(null)).toBe('');
  });
});

describe('deviceLabel', () => {
  it('navigateur et système', () => {
    expect(
      deviceLabel(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome · Android');
    expect(
      deviceLabel(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0',
      ),
    ).toBe('Edge · Windows');
    expect(
      deviceLabel(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari · iOS');
    expect(
      deviceLabel('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'),
    ).toBe('Firefox · Linux');
    expect(deviceLabel('curl/8')).toBe('');
  });
});
