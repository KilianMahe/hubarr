// SPDX-License-Identifier: AGPL-3.0-or-later
// Lecture plafonnée des corps de réponse (#250) : un service malveillant ou
// compromis qui envoie des gigaoctets (`Transfer-Encoding: chunked`) ne doit
// pas épuiser la mémoire. La lecture s'arrête au plafond et le flux est
// détruit, sans tout recevoir.

/** Plafonds par nature de réponse. */
export const BODY_LIMITS = {
  /** JSON et texte : bibliothèques Radarr/Sonarr de plusieurs milliers d'éléments comprises. */
  text: 64 * 1024 * 1024,
  /** Images et fichiers (affiches, avatars, sous-titres). */
  bytes: 16 * 1024 * 1024,
  /** Corps d'une réponse d'erreur, d'une sonde ou d'un service d'authentification. */
  small: 1024 * 1024,
} as const;

export class BodyTooLargeError extends Error {
  constructor(readonly limit: number) {
    super(`response body over ${String(limit)} bytes`);
    this.name = 'BodyTooLargeError';
  }
}

/** Flux de réponse d'undici (ou tout itérable asynchrone d'octets). */
export interface ReadableBody extends AsyncIterable<Uint8Array | string> {
  destroy?(error?: Error): unknown;
}

/**
 * Lit au plus `limit` octets ; au-delà, détruit le flux et lève
 * `BodyTooLargeError`. Un `content-length` annoncé trop grand est refusé
 * avant toute lecture.
 */
export async function readCapped(
  body: ReadableBody,
  limit: number,
  contentLength?: string | string[],
): Promise<Buffer> {
  const announced = Number(Array.isArray(contentLength) ? contentLength[0] : contentLength);
  if (Number.isFinite(announced) && announced > limit) {
    body.destroy?.();
    throw new BodyTooLargeError(limit);
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of body) {
    const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk);
    size += buffer.length;
    if (size > limit) {
      body.destroy?.();
      throw new BodyTooLargeError(limit);
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks, size);
}

/** Texte UTF-8 lu avec `readCapped`. */
export async function readCappedText(
  body: ReadableBody,
  limit: number,
  contentLength?: string | string[],
): Promise<string> {
  return (await readCapped(body, limit, contentLength)).toString('utf8');
}
