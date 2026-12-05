// SPDX-License-Identifier: AGPL-3.0-or-later
// Limitation des tentatives de connexion, portage de `login_throttling` de
// Symfony (`DefaultLoginRateLimiter`) :
// - une limite par couple IP + e-mail (5 / 15 min) et une limite par IP (25 / 15 min) ;
// - un délai progressif par e-mail toutes IP confondues, propre à Hubarr : l'IP
//   d'un client derrière un proxy de confiance est déclarative
//   (`X-Forwarded-For`) et ne suffit pas à borner une attaque par dictionnaire.
//   Après 10 tentatives, chacune attend un délai qui double depuis la
//   précédente (1 s, 2 s, 4 s… 60 s au plus) ; 15 minutes sans tentative
//   l'effacent. Un délai plutôt qu'un blocage : un anonyme qui connaît
//   l'adresse d'un compte ne peut plus l'interdire 15 minutes à son
//   propriétaire (PT-NOIR-02, ticket #228) ;
// - chaque tentative consomme les trois, **avant** la vérification du mot de passe :
//   au-delà, la tentative est refusée sans être évaluée ;
// - une connexion réussie remet à zéro les limites IP + e-mail et e-mail (pas
//   celle de l'IP, qu'un compte valide ne doit pas pouvoir réinitialiser) ;
// - une IP depuis laquelle le compte s'est connecté dans les 30 derniers jours
//   n'est pas soumise au délai par e-mail ; elle reste soumise aux limites
//   IP + e-mail et IP.
// Fenêtre glissante exacte, en mémoire : un redémarrage remet les compteurs à zéro.

import { LOGIN_THROTTLE } from '@hubarr/shared';

export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  private recent(key: string, current: number): number[] {
    const kept = (this.hits.get(key) ?? []).filter((at) => at > current - this.windowMs);
    if (kept.length === 0) this.hits.delete(key);
    else this.hits.set(key, kept);
    return kept;
  }

  /** Délai (ms) avant qu'une tentative soit de nouveau possible ; 0 si elle l'est. */
  retryAfter(key: string): number {
    const current = this.now();
    const recent = this.recent(key, current);
    if (recent.length < this.limit) return 0;
    const oldest = recent[recent.length - this.limit] ?? current;
    return Math.max(1, oldest + this.windowMs - current);
  }

  consume(key: string): void {
    const current = this.now();
    this.hits.set(key, [...this.recent(key, current), current]);
    // Borne la mémoire face à un balayage d'adresses ou d'e-mails.
    if (this.hits.size > 10_000) this.sweep(current);
  }

  reset(key: string): void {
    this.hits.delete(key);
  }

  private sweep(current: number): void {
    for (const key of [...this.hits.keys()]) this.recent(key, current);
  }
}

/**
 * Délai qui double à chaque tentative au-delà des `free` premières, borné à
 * `maxMs`, compté depuis la tentative précédente. Une clé sans tentative
 * depuis `idleMs` repart de zéro.
 */
export class ProgressiveDelay {
  private readonly state = new Map<string, { attempts: number; last: number }>();

  constructor(
    private readonly free: number,
    private readonly baseMs: number,
    private readonly maxMs: number,
    private readonly idleMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  private current(key: string, at: number) {
    const entry = this.state.get(key);
    if (entry === undefined) return undefined;
    if (at - entry.last >= this.idleMs) {
      this.state.delete(key);
      return undefined;
    }
    return entry;
  }

  /** Délai imposé à la prochaine tentative (ms), compté depuis la précédente. */
  delayAfter(attempts: number): number {
    if (attempts < this.free) return 0;
    return Math.min(this.maxMs, this.baseMs * 2 ** (attempts - this.free));
  }

  /** Délai (ms) avant qu'une tentative soit de nouveau possible ; 0 si elle l'est. */
  retryAfter(key: string): number {
    const at = this.now();
    const entry = this.current(key, at);
    if (entry === undefined) return 0;
    return Math.max(0, entry.last + this.delayAfter(entry.attempts) - at);
  }

  consume(key: string): void {
    const at = this.now();
    const entry = this.current(key, at);
    this.state.set(key, { attempts: (entry?.attempts ?? 0) + 1, last: at });
    // Borne la mémoire face à un balayage d'e-mails.
    if (this.state.size > 10_000) {
      for (const stale of [...this.state.keys()]) this.current(stale, at);
    }
  }

  reset(key: string): void {
    this.state.delete(key);
  }
}

/** Durée pendant laquelle une IP reste connue d'un compte après une connexion réussie. */
export const KNOWN_IP_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Nombre maximal de couples IP + e-mail connus (les plus anciens sont oubliés). */
const KNOWN_IP_MAX = 10_000;

export class LoginThrottle {
  private readonly perAccount: SlidingWindowLimiter;
  private readonly perIp: SlidingWindowLimiter;
  private readonly perEmail: ProgressiveDelay;
  /** Couple `ip|email` → échéance, dans l'ordre d'insertion (le plus ancien en tête). */
  private readonly knownIps = new Map<string, number>();

  constructor(private readonly now: () => number = Date.now) {
    this.perAccount = new SlidingWindowLimiter(
      LOGIN_THROTTLE.maxAttempts,
      LOGIN_THROTTLE.windowMs,
      now,
    );
    this.perIp = new SlidingWindowLimiter(
      LOGIN_THROTTLE.maxAttemptsPerIp,
      LOGIN_THROTTLE.windowMs,
      now,
    );
    this.perEmail = new ProgressiveDelay(
      LOGIN_THROTTLE.accountFreeAttempts,
      LOGIN_THROTTLE.accountDelayBaseMs,
      LOGIN_THROTTLE.accountDelayMaxMs,
      LOGIN_THROTTLE.windowMs,
      now,
    );
  }

  /**
   * Enregistre une tentative. Renvoie 0 si elle peut être évaluée, sinon le délai
   * d'attente en millisecondes (la tentative refusée n'est pas comptée).
   */
  attempt(ip: string, email: string): number {
    const accountKey = `${ip}|${email}`;
    const known = this.isKnown(accountKey);
    const wait = Math.max(
      this.perAccount.retryAfter(accountKey),
      this.perIp.retryAfter(ip),
      known ? 0 : this.perEmail.retryAfter(email),
    );
    if (wait > 0) return wait;
    this.perAccount.consume(accountKey);
    this.perIp.consume(ip);
    if (!known) this.perEmail.consume(email);
    return 0;
  }

  succeeded(ip: string, email: string): void {
    const accountKey = `${ip}|${email}`;
    this.perAccount.reset(accountKey);
    this.perEmail.reset(email);
    // Réinsertion : le couple passe en fin de file avec une nouvelle échéance.
    this.knownIps.delete(accountKey);
    this.knownIps.set(accountKey, this.now() + KNOWN_IP_TTL_MS);
    for (const key of this.knownIps.keys()) {
      if (this.knownIps.size <= KNOWN_IP_MAX) break;
      this.knownIps.delete(key);
    }
  }

  private isKnown(accountKey: string): boolean {
    const expiresAt = this.knownIps.get(accountKey);
    if (expiresAt === undefined) return false;
    if (expiresAt > this.now()) return true;
    this.knownIps.delete(accountKey);
    return false;
  }
}
