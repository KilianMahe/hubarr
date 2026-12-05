// SPDX-License-Identifier: AGPL-3.0-or-later
// Envoi hebdomadaire du résumé de la semaine (lot 39), au jour et à l'heure
// réglés dans Paramètres › Notifications (fuseau du serveur, lundi 9 h par
// défaut).
//
// - Un minuteur vise la prochaine échéance ; il est replanifié quand le réglage
//   change et après chaque envoi.
// - Rattrapage : au démarrage, une échéance passée depuis moins de six heures
//   est envoyée aussitôt (redémarrage ou mise à jour à l'heure de l'envoi).
//   L'anti-répétition du bus (clé = jour de l'échéance, six jours) empêche
//   tout doublon, même après plusieurs redémarrages.
// - Le résumé n'est calculé que si un canal ou un appareil reçoit l'événement
//   (`hasRecipients`) : sans destinataire, aucun appel aux services.
// - Contenu de la notification : nombre de films, d'épisodes, d'albums et de
//   livres importés, et le titre le plus regardé ; un clic ouvre la page.

import type { WeeklyDigest, WeeklyDigestSchedule } from '@hubarr/shared';
import type { Translate } from '../../i18n/translator';
import type { FastifyInstance } from 'fastify';
import { translator } from '../../i18n/translator';
import { readGeneral } from '../notifications/config';
import { readResolvedPreferences } from '../settings/preferences';
import { buildWeeklyDigest } from './digest';

const HOUR_MS = 60 * 60_000;
/** Une échéance manquée de moins de six heures est rattrapée au démarrage. */
export const WEEKLY_DIGEST_CATCH_UP_MS = 6 * HOUR_MS;
/** Page ouverte au clic sur la notification. */
export const WEEKLY_DIGEST_PATH = '/resume-semaine';

/** Jour ISO (1 = lundi … 7 = dimanche) d'une date locale. */
const isoDay = (date: Date) => ((date.getDay() + 6) % 7) + 1;

/** Dernière échéance à `nowMs` ou avant (heure locale du serveur). */
export function previousOccurrence(schedule: WeeklyDigestSchedule, nowMs: number): Date {
  const date = new Date(nowMs);
  date.setHours(schedule.hour, 0, 0, 0);
  date.setDate(date.getDate() - ((isoDay(date) - schedule.day + 7) % 7));
  if (date.getTime() > nowMs) date.setDate(date.getDate() - 7);
  return date;
}

/** Prochaine échéance, strictement après `nowMs`. */
export function nextOccurrence(schedule: WeeklyDigestSchedule, nowMs: number): Date {
  const date = previousOccurrence(schedule, nowMs);
  date.setDate(date.getDate() + 7);
  return date;
}

/** Clé d'anti-répétition d'une échéance : son jour local (`AAAA-MM-JJ`). */
export function occurrenceKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Valeurs du message de la notification. */
export function digestMessageValues(digest: WeeklyDigest, t: Translate): Record<string, string> {
  const { movies, episodes, albums, books } = digest.additions;
  const parts = [
    movies.available ? t('notifications.weekly_digest.movies', { count: movies.total }) : null,
    episodes.available
      ? t('notifications.weekly_digest.episodes', { count: episodes.total })
      : null,
    albums.available ? t('notifications.weekly_digest.albums', { count: albums.total }) : null,
    books.available ? t('notifications.weekly_digest.books', { count: books.total }) : null,
  ].filter((part): part is string => part !== null);
  // Le plus regardé : le premier film ou la première série, aux lectures les plus nombreuses.
  const summary = digest.watched?.summary;
  const best = [summary?.topMovies[0], summary?.topShows[0]]
    .filter((item) => item !== undefined)
    .sort((a, b) => b.plays - a.plays)[0];
  // `none` : choix vide du message ICU (`select`).
  return {
    additions: parts.length === 0 ? 'none' : parts.join(', '),
    top: best?.label ?? 'none',
  };
}

export class WeeklyDigestService {
  #timer: NodeJS.Timeout | null = null;
  #started = false;
  #sending: Promise<void> | null = null;

  constructor(
    private readonly app: FastifyInstance,
    private readonly now: () => number = Date.now,
  ) {}

  schedule(): WeeklyDigestSchedule {
    return readGeneral(this.app.db).digest;
  }

  nextAt(): Date {
    return nextOccurrence(this.schedule(), this.now());
  }

  /** Démarre l'envoi hebdomadaire (et le rattrapage) ; renvoie la fonction d'arrêt. */
  start(): () => void {
    this.#started = true;
    const previous = previousOccurrence(this.schedule(), this.now());
    if (this.now() - previous.getTime() < WEEKLY_DIGEST_CATCH_UP_MS) void this.send(previous);
    this.reschedule();
    return () => {
      this.#started = false;
      if (this.#timer !== null) clearTimeout(this.#timer);
      this.#timer = null;
    };
  }

  /** Replanifie le minuteur (réglage modifié). */
  reschedule(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    if (!this.#started) return;
    const next = this.nextAt();
    const timer = setTimeout(
      () => {
        this.#timer = null;
        void this.send(next).finally(() => {
          this.reschedule();
        });
      },
      Math.max(0, next.getTime() - this.now()),
    );
    timer.unref();
    this.#timer = timer;
  }

  /** Envoie le résumé de l'échéance donnée (sans effet sans destinataire). */
  send(occurrence: Date): Promise<void> {
    if (this.#sending !== null) return this.#sending;
    const run = this.#send(occurrence).finally(() => {
      this.#sending = null;
    });
    this.#sending = run;
    return run;
  }

  /** Attend la fin d'un envoi en cours (arrêt de l'application, tests). */
  async idle(): Promise<void> {
    await this.#sending;
  }

  async #send(occurrence: Date): Promise<void> {
    if (!this.app.notifications.hasRecipients('weekly_digest')) return;
    try {
      const digest = await buildWeeklyDigest(this.app, null, this.now());
      const t = await translator(readResolvedPreferences(this.app.db).display_language);
      await this.app.notifications.emit('weekly_digest', {
        key: occurrenceKey(occurrence),
        values: digestMessageValues(digest, t),
        path: WEEKLY_DIGEST_PATH,
      });
    } catch (error) {
      this.app.log.warn({ err: error }, 'résumé de la semaine non envoyé');
    }
  }
}
