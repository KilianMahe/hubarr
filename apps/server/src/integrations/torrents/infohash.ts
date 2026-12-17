// SPDX-License-Identifier: AGPL-3.0-or-later
// Identifiant (« info hash » v1) d'un torrent, pour retrouver chez le client
// un téléchargement envoyé par Hubarr (chaîne « Livres audio », #531) :
// - fichier `.torrent` : SHA-1 des octets bruts du dictionnaire `info`, lus
//   par un parcours bencode minimal (aucune valeur décodée, seulement les
//   bornes) ;
// - magnet : paramètre `xt=urn:btih:`, en hexadécimal (40) ou base32 (32).
// Résultat en hexadécimal minuscule, comme qBittorrent, Transmission et Deluge.

import { createHash } from 'node:crypto';

/** Profondeur d'imbrication maximale acceptée (un `.torrent` réel en a 4 ou 5). */
const MAX_DEPTH = 64;

class BencodeError extends Error {}

/** Fin (exclue) de la valeur bencode qui commence à `start`. */
function skipValue(data: Uint8Array, start: number, depth: number): number {
  if (depth > MAX_DEPTH) throw new BencodeError('too deep');
  const byte = data[start];
  if (byte === undefined) throw new BencodeError('truncated');
  // Entier : i<chiffres>e
  if (byte === 0x69) {
    const end = data.indexOf(0x65, start + 1);
    if (end < 0) throw new BencodeError('truncated integer');
    return end + 1;
  }
  // Liste ou dictionnaire : l…e, d…e
  if (byte === 0x6c || byte === 0x64) {
    let cursor = start + 1;
    while (data[cursor] !== 0x65) {
      if (cursor >= data.length) throw new BencodeError('truncated container');
      cursor = skipValue(data, cursor, depth + 1);
    }
    return cursor + 1;
  }
  // Chaîne : <longueur>:<octets>
  if (byte >= 0x30 && byte <= 0x39) {
    const colon = data.indexOf(0x3a, start);
    if (colon < 0 || colon - start > 12) throw new BencodeError('bad string length');
    const length = Number(Buffer.from(data.subarray(start, colon)).toString('ascii'));
    const end = colon + 1 + length;
    if (!Number.isSafeInteger(length) || end > data.length) throw new BencodeError('truncated');
    return end;
  }
  throw new BencodeError('unexpected byte');
}

/** Info hash d'un fichier `.torrent`, `null` s'il n'est pas lisible. */
export function torrentInfoHash(data: Uint8Array): string | null {
  if (data[0] !== 0x64) return null;
  try {
    let cursor = 1;
    while (data[cursor] !== 0x65) {
      if (cursor >= data.length) return null;
      // Clé (chaîne), puis sa valeur.
      const first = data[cursor] ?? 0;
      if (first < 0x30 || first > 0x39) return null;
      const keyEnd = skipValue(data, cursor, 1);
      const colon = data.indexOf(0x3a, cursor);
      const key = Buffer.from(data.subarray(colon + 1, keyEnd)).toString('latin1');
      const valueEnd = skipValue(data, keyEnd, 1);
      if (key === 'info') {
        if (data[keyEnd] !== 0x64) return null;
        return createHash('sha1').update(data.subarray(keyEnd, valueEnd)).digest('hex');
      }
      cursor = valueEnd;
    }
    return null;
  } catch (error) {
    if (error instanceof BencodeError) return null;
    throw error;
  }
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32ToHex(value: string): string | null {
  let bits = '';
  for (const char of value.toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) return null;
    bits += index.toString(2).padStart(5, '0');
  }
  let hex = '';
  for (let i = 0; i + 4 <= bits.length; i += 4)
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

/** Info hash d'un lien magnet (`xt=urn:btih:`), `null` s'il n'en a pas. */
export function magnetInfoHash(uri: string): string | null {
  if (!uri.toLowerCase().startsWith('magnet:?')) return null;
  const params = new URLSearchParams(uri.slice('magnet:?'.length));
  for (const xt of params.getAll('xt')) {
    const match = /^urn:btih:([0-9a-z]+)$/i.exec(xt);
    const value = match?.[1];
    if (value === undefined) continue;
    if (/^[0-9a-f]{40}$/i.test(value)) return value.toLowerCase();
    if (value.length === 32) return base32ToHex(value);
  }
  return null;
}
