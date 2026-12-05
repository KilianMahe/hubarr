// SPDX-License-Identifier: AGPL-3.0-or-later
import { LOGIN_THROTTLE } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  KNOWN_IP_TTL_MS,
  LoginThrottle,
  ProgressiveDelay,
  SlidingWindowLimiter,
} from '../../../src/modules/auth/login-throttle';
import { createClock } from '../../helpers';

const MINUTE = 60 * 1000;

describe('SlidingWindowLimiter', () => {
  it('bloque au-delà de la limite et libère quand la plus ancienne sort de la fenêtre', () => {
    const clock = createClock();
    const limiter = new SlidingWindowLimiter(2, 10 * MINUTE, clock.now);
    limiter.consume('k');
    clock.advance(MINUTE);
    limiter.consume('k');
    expect(limiter.retryAfter('k')).toBe(9 * MINUTE);
    clock.advance(9 * MINUTE);
    expect(limiter.retryAfter('k')).toBe(0);
  });
});

describe('ProgressiveDelay', () => {
  it('laisse passer les premières tentatives, puis double le délai jusqu’au plafond', () => {
    const clock = createClock();
    const delay = new ProgressiveDelay(2, 1000, 4000, 15 * MINUTE, clock.now);
    delay.consume('k');
    expect(delay.retryAfter('k')).toBe(0);
    delay.consume('k');
    expect(delay.retryAfter('k')).toBe(1000);
    clock.advance(1000);
    delay.consume('k');
    expect(delay.retryAfter('k')).toBe(2000);
    clock.advance(2000);
    delay.consume('k');
    expect(delay.retryAfter('k')).toBe(4000);
    clock.advance(4000);
    delay.consume('k');
    // Plafond atteint : le délai ne double plus.
    expect(delay.retryAfter('k')).toBe(4000);
  });

  it('repart de zéro après la période d’inactivité ou une remise à zéro', () => {
    const clock = createClock();
    const delay = new ProgressiveDelay(1, 1000, 60_000, 15 * MINUTE, clock.now);
    delay.consume('k');
    delay.consume('k');
    expect(delay.retryAfter('k')).toBeGreaterThan(0);
    clock.advance(15 * MINUTE);
    expect(delay.retryAfter('k')).toBe(0);
    delay.consume('k');
    delay.consume('k');
    delay.reset('k');
    expect(delay.retryAfter('k')).toBe(0);
  });
});

/** Tentatives sur un compte depuis des IP toutes différentes (rotation de X-Forwarded-For). */
function spread(throttle: LoginThrottle, email: string, count: number, from = 0): number[] {
  const waits: number[] = [];
  for (let i = from; i < from + count; i++) {
    waits.push(
      throttle.attempt(`10.${String(i >> 16)}.${String((i >> 8) & 255)}.${String(i & 255)}`, email),
    );
  }
  return waits;
}

describe('LoginThrottle', () => {
  it('autorise 5 tentatives par IP + e-mail, refuse la 6e pendant 15 min', () => {
    const clock = createClock();
    const throttle = new LoginThrottle(clock.now);
    for (let i = 0; i < LOGIN_THROTTLE.maxAttempts; i++)
      expect(throttle.attempt('1.2.3.4', 'a@b.c')).toBe(0);
    expect(throttle.attempt('1.2.3.4', 'a@b.c')).toBe(15 * MINUTE);
    // Une autre adresse ou un autre e-mail ne sont pas concernés.
    expect(throttle.attempt('5.6.7.8', 'a@b.c')).toBe(0);
    expect(throttle.attempt('1.2.3.4', 'x@b.c')).toBe(0);
    clock.advance(15 * MINUTE);
    expect(throttle.attempt('1.2.3.4', 'a@b.c')).toBe(0);
  });

  it('ne compte pas une tentative refusée (le blocage ne s’allonge pas)', () => {
    const clock = createClock();
    const throttle = new LoginThrottle(clock.now);
    for (let i = 0; i < 5; i++) throttle.attempt('ip', 'e');
    clock.advance(5 * MINUTE);
    expect(throttle.attempt('ip', 'e')).toBe(10 * MINUTE);
    clock.advance(10 * MINUTE);
    expect(throttle.attempt('ip', 'e')).toBe(0);
  });

  it('limite aussi l’IP seule à 25 tentatives, tous e-mails confondus', () => {
    const throttle = new LoginThrottle(createClock().now);
    for (let i = 0; i < LOGIN_THROTTLE.maxAttemptsPerIp; i++) {
      expect(throttle.attempt('ip', `user${String(i)}@x`)).toBe(0);
    }
    expect(throttle.attempt('ip', 'nouveau@x')).toBeGreaterThan(0);
  });

  it('remet à zéro le couple IP + e-mail après une connexion réussie', () => {
    const throttle = new LoginThrottle(createClock().now);
    for (let i = 0; i < 4; i++) throttle.attempt('ip', 'e');
    throttle.succeeded('ip', 'e');
    for (let i = 0; i < 5; i++) expect(throttle.attempt('ip', 'e')).toBe(0);
  });

  it('freine l’e-mail toutes IP confondues par un délai qui s’allonge (rotation de X-Forwarded-For)', () => {
    const clock = createClock();
    const throttle = new LoginThrottle(clock.now);
    const free = LOGIN_THROTTLE.accountFreeAttempts;
    expect(spread(throttle, 'admin@x', free)).toEqual(Array(free).fill(0));
    // Au-delà : 1 s, puis 2 s, 4 s… depuis la tentative précédente.
    expect(spread(throttle, 'admin@x', 1, free)).toEqual([LOGIN_THROTTLE.accountDelayBaseMs]);
    clock.advance(LOGIN_THROTTLE.accountDelayBaseMs);
    expect(spread(throttle, 'admin@x', 1, free)).toEqual([0]);
    expect(spread(throttle, 'admin@x', 1, free + 1)).toEqual([
      2 * LOGIN_THROTTLE.accountDelayBaseMs,
    ]);
    // Les autres comptes ne sont pas concernés.
    expect(throttle.attempt('10.9.9.9', 'autre@x')).toBe(0);
  });

  it('ne bloque jamais le compte plus que le délai maximal (PT-NOIR-02)', () => {
    const clock = createClock();
    const throttle = new LoginThrottle(clock.now);
    // Attaque soutenue : chaque tentative passe dès que le délai le permet.
    let next = 0;
    for (let i = 0; i < 200; i++) {
      const wait = spread(throttle, 'admin@x', 1, next)[0] ?? 0;
      if (wait > 0) clock.advance(wait);
      else next += 1;
      expect(wait).toBeLessThanOrEqual(LOGIN_THROTTLE.accountDelayMaxMs);
    }
    // Le propriétaire, depuis une IP neuve, attend au plus le délai maximal.
    const wait = throttle.attempt('192.0.2.50', 'admin@x');
    expect(wait).toBeLessThanOrEqual(LOGIN_THROTTLE.accountDelayMaxMs);
    clock.advance(wait);
    expect(throttle.attempt('192.0.2.50', 'admin@x')).toBe(0);
  });

  it('borne une attaque répartie à une tentative par délai maximal', () => {
    const clock = createClock();
    const throttle = new LoginThrottle(clock.now);
    let evaluated = 0;
    let next = 0;
    // Une heure d'attaque, une requête par seconde depuis des IP toujours neuves.
    for (let s = 0; s < 3600; s++) {
      if (spread(throttle, 'admin@x', 1, next)[0] === 0) {
        evaluated += 1;
        next += 1;
      }
      clock.advance(1000);
    }
    expect(evaluated).toBeLessThanOrEqual(LOGIN_THROTTLE.accountFreeAttempts + 70);
  });

  it('efface le délai après une connexion réussie', () => {
    const clock = createClock();
    const throttle = new LoginThrottle(clock.now);
    spread(throttle, 'admin@x', LOGIN_THROTTLE.accountFreeAttempts + 1);
    throttle.succeeded('192.0.2.1', 'admin@x');
    expect(throttle.attempt('192.0.2.2', 'admin@x')).toBe(0);
  });

  it('laisse se connecter depuis une IP connue malgré le délai par e-mail', () => {
    const throttle = new LoginThrottle(createClock().now);
    throttle.succeeded('192.0.2.1', 'admin@x');
    spread(throttle, 'admin@x', LOGIN_THROTTLE.accountFreeAttempts + 1);
    expect(throttle.attempt('10.250.9.9', 'admin@x')).toBeGreaterThan(0);
    expect(throttle.attempt('192.0.2.1', 'admin@x')).toBe(0);
  });

  it('garde la limite IP + e-mail pour une IP connue', () => {
    const throttle = new LoginThrottle(createClock().now);
    throttle.succeeded('ip', 'e');
    for (let i = 0; i < LOGIN_THROTTLE.maxAttempts; i++)
      expect(throttle.attempt('ip', 'e')).toBe(0);
    expect(throttle.attempt('ip', 'e')).toBeGreaterThan(0);
  });

  it('n’épargne pas le délai par e-mail à une IP connue d’un autre compte', () => {
    const throttle = new LoginThrottle(createClock().now);
    throttle.succeeded('192.0.2.1', 'autre@x');
    spread(throttle, 'admin@x', LOGIN_THROTTLE.accountFreeAttempts + 1);
    expect(throttle.attempt('192.0.2.1', 'admin@x')).toBeGreaterThan(0);
  });

  it('oublie une IP connue après 30 jours', () => {
    const clock = createClock();
    const throttle = new LoginThrottle(clock.now);
    throttle.succeeded('192.0.2.1', 'admin@x');
    clock.advance(KNOWN_IP_TTL_MS);
    spread(throttle, 'admin@x', LOGIN_THROTTLE.accountFreeAttempts + 1);
    expect(throttle.attempt('192.0.2.1', 'admin@x')).toBeGreaterThan(0);
  });
});
