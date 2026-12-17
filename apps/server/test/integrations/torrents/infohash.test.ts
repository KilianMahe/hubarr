// SPDX-License-Identifier: AGPL-3.0-or-later
// Info hash d'un `.torrent` (SHA-1 du dictionnaire `info` brut) et d'un
// magnet (hexadécimal ou base32), chaîne « Livres audio » (#531).

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { magnetInfoHash, torrentInfoHash } from '../../../src/integrations/torrents/infohash';

const INFO =
  'd6:lengthi1024e4:name8:book.m4b12:piece lengthi16384e6:pieces20:aaaaaaaaaaaaaaaaaaaae';
const sha1 = (value: string) => createHash('sha1').update(value).digest('hex');

describe('torrentInfoHash', () => {
  it('SHA-1 des octets du dictionnaire `info`, où qu’il soit placé', () => {
    const expected = sha1(INFO);
    const first = `d4:info${INFO}8:announce10:http://t/ae`;
    const last = `d8:announce10:http://t/a4:listl1:x1:ye4:info${INFO}e`;
    expect(torrentInfoHash(Buffer.from(first))).toBe(expected);
    expect(torrentInfoHash(Buffer.from(last))).toBe(expected);
  });

  it('illisible : `null` (pas un dictionnaire, tronqué, sans `info`)', () => {
    expect(torrentInfoHash(Buffer.from('<html>erreur</html>'))).toBeNull();
    expect(torrentInfoHash(Buffer.from(`d4:info${INFO.slice(0, 20)}`))).toBeNull();
    expect(torrentInfoHash(Buffer.from('d8:announce10:http://t/ae'))).toBeNull();
    expect(torrentInfoHash(Buffer.from('d4:infoi3ee'))).toBeNull();
    expect(torrentInfoHash(Buffer.from('di1e1:xe'))).toBeNull();
    expect(torrentInfoHash(Buffer.from('d4:info99999:xe'))).toBeNull();
  });

  it('imbrication démesurée : `null`, sans débordement de pile', () => {
    const deep = `d4:info${'l'.repeat(10_000)}${'e'.repeat(10_000)}e`;
    expect(torrentInfoHash(Buffer.from(deep))).toBeNull();
  });
});

describe('magnetInfoHash', () => {
  const hex = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';

  it('hexadécimal (en minuscules) ou base32', () => {
    expect(magnetInfoHash(`magnet:?xt=urn:btih:${hex.toUpperCase()}&dn=Livre`)).toBe(hex);
    expect(magnetInfoHash('magnet:?xt=urn:btih:YEX6DQDLXISUVHOJ6UM3GNNKPQJWPKEK')).toBe(hex);
  });

  it('plusieurs `xt` : le premier btih reconnu', () => {
    expect(magnetInfoHash(`magnet:?xt=urn:sha1:abc&xt=urn:btih:${hex}`)).toBe(hex);
  });

  it('ni magnet ni btih : `null`', () => {
    expect(magnetInfoHash('http://indexer/x.torrent')).toBeNull();
    expect(magnetInfoHash('magnet:?dn=Livre')).toBeNull();
    expect(magnetInfoHash('magnet:?xt=urn:btih:1234')).toBeNull();
  });
});
