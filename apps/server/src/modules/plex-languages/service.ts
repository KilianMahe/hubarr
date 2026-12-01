// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues audio et sous-titres automatiques (lot 17, Plex). Quand un
// utilisateur choisit une piste audio ou des sous-titres sur un épisode, le
// même choix est appliqué aux autres épisodes de la série (suivants, saison
// ou série), avec le jeton de cet utilisateur : Plex garde les pistes par
// utilisateur. Utilisateurs : propriétaire et partages du serveur (jetons du
// suivi de lecture, lot 8.2), sauf ceux exclus.
//
// Déclenchements, fonction activée et Plex configuré :
// - lecture : événement `playing` du WebSocket de Plex (regroupés sur 2 s),
//   ou, connexion perdue, sondage des lectures toutes les 30 s ; chaque
//   épisode en cours est relu avec le jeton de son lecteur, et un choix de
//   pistes encore jamais vu (par utilisateur et épisode) est propagé ;
// - nouvel épisode (`newEpisodes`) : événement `timeline` d'un épisode ajouté
//   depuis moins d'un jour (regroupés sur 30 s) ; pour chaque utilisateur, le
//   dernier épisode vu de la série sert de référence, si l'épisode ajouté est
//   dans la portée. Sans WebSocket, pas de réglage des nouveaux épisodes : la
//   lecture suivante s'en charge.
// Chaque propagation qui modifie au moins un épisode est gardée dans
// l'historique, et notifiée (`auto_action`) si le réglage le demande.

import type {
  PlexLanguageChange,
  PlexLanguageProfile,
  PlexLanguageResponse,
  PlexLanguageSettings,
  PlexLanguageTrack,
  PlexLanguageUser,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import {
  plexSocketConnector,
  type PlexNotification,
  type PlexSocket,
  type PlexSocketConnector,
} from '../../integrations/activity/plex-notifications';
import {
  PlexStreamsClient,
  type PlexEpisode,
  type PlexStream,
} from '../../integrations/activity/plex-streams';
import { translator } from '../../i18n/translator';
import { httpFor } from '../activity/routes';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import type { UserRow } from '../users/users';
import { mapLimit, plexServerUsers, type PlexServerUser } from '../watch-progress/progress';
import {
  choiceSignature,
  episodeLabel,
  inScope,
  planChanges,
  trackChoice,
  type TrackChoice,
} from './match';
import {
  readPlexLanguageHistory,
  readPlexLanguageSettings,
  recordPlexLanguageChange,
  savePlexLanguageSettings,
} from './settings';

/** Passage de fond : connexion, et sondage des lectures sans WebSocket. */
export const PLEX_LANGUAGE_TICK_MS = 30_000;
/** Événements `playing` regroupés. */
const PLAYING_DEBOUNCE_MS = 2_000;
/** Événements `timeline` regroupés (une analyse en envoie beaucoup). */
const TIMELINE_DEBOUNCE_MS = 30_000;
/** Reconnexion : délai croissant, de 5 s à 5 min. */
const BACKOFF_MIN_MS = 5_000;
const BACKOFF_MAX_MS = 5 * 60_000;
/** Épisode ajouté depuis moins d'un jour : nouveau. */
const NEW_EPISODE_MAX_AGE_S = 24 * 60 * 60;
/** Choix vus gardés 12 h (une relecture plus tard repropage). */
const SEEN_TTL_MS = 12 * 60 * 60_000;
/** Épisodes lus en même temps. */
const CONCURRENCY = 4;
/** Lien de la notification : réglage et historique. */
const SETTINGS_PATH = '/admin/settings/automation/plex-languages';

export interface PlexLanguageServiceOptions {
  now?: () => number;
  connect?: PlexSocketConnector;
}

const track = (stream: PlexStream | null): PlexLanguageTrack | null =>
  stream === null
    ? null
    : {
        language: stream.languageCode,
        label: stream.extendedDisplayTitle ?? stream.displayTitle ?? stream.title,
      };

export class PlexLanguageService {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly #connect: PlexSocketConnector;
  #socket: PlexSocket | null = null;
  #connecting = false;
  #fingerprint = '';
  #retryAt = 0;
  #backoff = BACKOFF_MIN_MS;
  #timer: NodeJS.Timeout | null = null;
  #playingTimer: NodeJS.Timeout | null = null;
  #timelineTimer: NodeJS.Timeout | null = null;
  #stopped = true;
  /** Nouveaux épisodes en attente. */
  readonly #pendingItems = new Set<string>();
  /** Nouveaux épisodes déjà traités. */
  readonly #handledItems = new Set<string>();
  /** Dernier choix vu par utilisateur et épisode (`<utilisateur>:<épisode>`). */
  readonly #seen = new Map<string, { signature: string; at: number }>();
  /** Séries en cours de propagation, par utilisateur. */
  readonly #busy = new Set<string>();
  readonly #running = new Set<Promise<unknown>>();

  constructor(app: FastifyInstance, options: PlexLanguageServiceOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
    this.#connect = options.connect ?? plexSocketConnector({ resolve: app.upstream.resolve });
  }

  settings(): PlexLanguageSettings {
    return readPlexLanguageSettings(this.#app.db);
  }

  #configured(): boolean {
    return hasRequiredFields('plex', readServiceConfig(this.#app.db, 'plex'));
  }

  #active(): boolean {
    return this.settings().enabled && this.#configured();
  }

  listener(): PlexLanguageResponse['listener'] {
    if (!this.#active() || this.#stopped) return 'stopped';
    return this.#socket === null ? 'polling' : 'connected';
  }

  /** Démarre le passage de fond ; renvoie l'arrêt. */
  start(): () => void {
    this.#stopped = false;
    this.#schedule(0);
    return () => {
      this.#stopped = true;
      for (const timer of [this.#timer, this.#playingTimer, this.#timelineTimer]) {
        if (timer !== null) clearTimeout(timer);
      }
      this.#closeSocket();
    };
  }

  /** Attend la fin des traitements en cours (arrêt, tests). */
  async idle(): Promise<void> {
    while (this.#running.size > 0) await Promise.allSettled([...this.#running]);
  }

  #track<T>(promise: Promise<T>): Promise<T> {
    this.#running.add(promise);
    void promise.finally(() => this.#running.delete(promise)).catch(() => undefined);
    return promise;
  }

  #schedule(delayMs: number): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.#track(this.tick())
        .catch((error: unknown) => {
          this.#app.log.warn({ err: error }, 'langues automatiques : passage en échec');
        })
        .finally(() => {
          if (!this.#stopped) this.#schedule(PLEX_LANGUAGE_TICK_MS);
        });
    }, delayMs);
    this.#timer.unref();
  }

  /** Connexion à jour, et sondage des lectures tant que le WebSocket manque. */
  async tick(): Promise<void> {
    const now = this.#now();
    for (const [key, entry] of this.#seen) {
      if (now - entry.at > SEEN_TTL_MS) this.#seen.delete(key);
    }
    if (!this.#active()) {
      this.#closeSocket();
      return;
    }
    const config = readServiceConfig(this.#app.db, 'plex');
    const fingerprint = `${config.url}\n${config.apiKey}`;
    if (fingerprint !== this.#fingerprint) {
      this.#closeSocket();
      this.#fingerprint = fingerprint;
      this.#retryAt = 0;
      this.#backoff = BACKOFF_MIN_MS;
    }
    if (this.#socket === null && !this.#connecting && now >= this.#retryAt && !this.#stopped) {
      await this.#open(config.url, config.apiKey);
    }
    if (this.#socket === null) await this.checkSessions();
  }

  async #open(url: string, token: string): Promise<void> {
    this.#connecting = true;
    try {
      const socket = await this.#connect(
        { url, token },
        {
          message: (notification) => {
            this.#onMessage(notification);
          },
          closed: () => {
            if (this.#socket !== socket) return;
            this.#socket = null;
            this.#app.log.info('langues automatiques : connexion à Plex perdue');
            this.#retryAt = this.#now() + this.#backoff;
            if (!this.#stopped) this.#schedule(Math.min(this.#backoff, PLEX_LANGUAGE_TICK_MS));
          },
        },
      );
      if (this.#stopped || !this.#active()) {
        socket.close();
        return;
      }
      this.#socket = socket;
      this.#backoff = BACKOFF_MIN_MS;
      // Lectures déjà en cours à la connexion.
      await this.checkSessions();
    } catch (error) {
      this.#app.log.info({ err: error }, 'langues automatiques : WebSocket de Plex indisponible');
      this.#retryAt = this.#now() + this.#backoff;
      this.#backoff = Math.min(this.#backoff * 2, BACKOFF_MAX_MS);
    } finally {
      this.#connecting = false;
    }
  }

  #closeSocket(): void {
    this.#socket?.close();
    this.#socket = null;
  }

  #onMessage(notification: PlexNotification): void {
    if (notification.type === 'playing') {
      if (this.#playingTimer !== null) return;
      this.#playingTimer = setTimeout(() => {
        this.#playingTimer = null;
        void this.#track(this.checkSessions());
      }, PLAYING_DEBOUNCE_MS);
      this.#playingTimer.unref();
      return;
    }
    if (!this.settings().newEpisodes) return;
    for (const item of notification.items) {
      if (!this.#handledItems.has(item)) this.#pendingItems.add(item);
    }
    if (this.#timelineTimer !== null || this.#pendingItems.size === 0) return;
    this.#timelineTimer = setTimeout(() => {
      this.#timelineTimer = null;
      const items = [...this.#pendingItems];
      this.#pendingItems.clear();
      void this.#track(this.newEpisodes(items));
    }, TIMELINE_DEBOUNCE_MS);
    this.#timelineTimer.unref();
  }

  /** Utilisateurs du serveur concernés (non exclus), `null` si Plex ne répond pas. */
  async #users(settings: PlexLanguageSettings): Promise<{
    ownerId: string;
    users: PlexServerUser[];
  } | null> {
    const server = await plexServerUsers(this.#app);
    if (server === null) return null;
    const excluded = new Set(settings.excludedUsers);
    return {
      ownerId: server.ownerId,
      users: server.users.filter((user) => !excluded.has(user.id)),
    };
  }

  #client(token?: string): PlexStreamsClient {
    return new PlexStreamsClient(httpFor(this.#app, 'plex', token));
  }

  /** Lectures en cours : un choix de pistes nouveau est propagé. */
  async checkSessions(): Promise<void> {
    if (!this.#active()) return;
    const settings = this.settings();
    const sessions = await this.#client().sessions();
    if (sessions === null || sessions.length === 0) return;
    const server = await this.#users(settings);
    if (server === null) return;
    for (const session of sessions) {
      // Compte local n° 1 : le propriétaire ; les autres portent l'identifiant plex.tv.
      const id = session.userId === '1' ? server.ownerId : session.userId;
      const user =
        server.users.find((entry) => entry.id === id) ??
        (id === null ? server.users.find((entry) => entry.name === session.userName) : undefined);
      if (user === undefined) continue;
      const episode = await this.#client(user.token).episode(session.ratingKey);
      if (episode?.showKey == null) continue;
      const choice = trackChoice(episode);
      if (choice === null) continue;
      const key = `${user.id}:${episode.ratingKey}`;
      const signature = choiceSignature(choice);
      if (this.#seen.get(key)?.signature === signature) continue;
      this.#seen.set(key, { signature, at: this.#now() });
      await this.#propagate(user, episode, choice, settings, 'play');
    }
  }

  /** Nouveaux épisodes : réglés d'après le dernier épisode vu par chaque utilisateur. */
  async newEpisodes(items: readonly string[]): Promise<void> {
    if (!this.#active()) return;
    const settings = this.settings();
    if (!settings.newEpisodes) return;
    const owner = this.#client();
    const fresh: { ratingKey: string; showKey: string }[] = [];
    for (const ratingKey of items) {
      if (this.#handledItems.has(ratingKey)) continue;
      const item = await owner.item(ratingKey);
      if (item === null) continue;
      this.#handledItems.add(ratingKey);
      const age = Math.floor(this.#now() / 1000) - item.addedAt;
      if (item.type !== 'episode' || item.showKey === null || age > NEW_EPISODE_MAX_AGE_S) continue;
      fresh.push({ ratingKey, showKey: item.showKey });
    }
    if (fresh.length === 0) return;
    const server = await this.#users(settings);
    if (server === null) return;
    for (const user of server.users) {
      const client = this.#client(user.token);
      for (const showKey of new Set(fresh.map((item) => item.showKey))) {
        const leaves = await client.leaves(showKey);
        if (leaves === null) continue;
        const added = new Set(
          fresh.filter((item) => item.showKey === showKey).map((item) => item.ratingKey),
        );
        const reference = leaves
          .filter((leaf) => leaf.lastViewedAt > 0 && !added.has(leaf.ratingKey))
          .sort((a, b) => b.lastViewedAt - a.lastViewedAt)[0];
        if (reference === undefined) continue;
        const targets = leaves.filter(
          (leaf) => added.has(leaf.ratingKey) && inScope(reference, leaf, settings.scope),
        );
        if (targets.length === 0) continue;
        const episode = await client.episode(reference.ratingKey);
        const choice = episode === null ? null : trackChoice(episode);
        if (episode === null || choice === null) continue;
        await this.#propagate(user, episode, choice, settings, 'new_episode', targets);
      }
    }
  }

  /**
   * Aligne les épisodes de la portée (ou `targets`) sur la référence ; une
   * série déjà en cours de propagation pour cet utilisateur est sautée.
   */
  async #propagate(
    user: PlexServerUser,
    reference: PlexEpisode,
    choice: TrackChoice,
    settings: PlexLanguageSettings,
    trigger: PlexLanguageChange['trigger'],
    targets?: readonly { ratingKey: string }[],
  ): Promise<void> {
    if (reference.showKey === null) return;
    const busyKey = `${user.id}:${reference.showKey}`;
    if (this.#busy.has(busyKey)) return;
    this.#busy.add(busyKey);
    try {
      const client = this.#client(user.token);
      let keys = targets?.map((target) => target.ratingKey);
      if (keys === undefined) {
        const leaves = await client.leaves(reference.showKey);
        if (leaves === null) return;
        keys = leaves
          .filter((leaf) => inScope(reference, leaf, settings.scope))
          .map((leaf) => leaf.ratingKey);
      }
      const episodes = (await mapLimit(keys, CONCURRENCY, (key) => client.episode(key))).filter(
        (episode): episode is PlexEpisode => episode !== null,
      );
      const changes = planChanges(choice, episodes, { subtitles: settings.subtitles });
      const changed = new Set<string>();
      for (const change of changes) {
        try {
          if (change.audio !== null) await client.select(change.partId, 'audio', change.audio);
          if (change.subtitle !== null)
            await client.select(change.partId, 'subtitle', change.subtitle);
          changed.add(change.episode.ratingKey);
        } catch (error) {
          this.#app.log.warn(
            { err: error, episode: change.episode.ratingKey },
            'langues automatiques : piste refusée par Plex',
          );
        }
      }
      if (changed.size === 0) return;
      const entry: PlexLanguageChange = {
        at: new Date(this.#now()).toISOString(),
        trigger,
        userId: user.id,
        userName: user.name,
        show: reference.show ?? reference.showKey,
        reference: episodeLabel(reference),
        audio: track(choice.audio),
        subtitle: settings.subtitles ? track(choice.subtitle) : null,
        episodes: changed.size,
      };
      recordPlexLanguageChange(this.#app.db, entry);
      if (settings.notify) await this.#notify(entry);
    } finally {
      this.#busy.delete(busyKey);
    }
  }

  async #notify(entry: PlexLanguageChange): Promise<void> {
    const t = await translator(readResolvedPreferences(this.#app.db).display_language);
    void this.#app.notifications.emit('auto_action', {
      key: `plex_languages:${entry.userId}:${entry.show}:${entry.at}`,
      values: {
        action: t('notifications.actions.plex_languages', { count: entry.episodes }),
        name: `${entry.show} (${entry.userName})`,
      },
      path: SETTINGS_PATH,
    });
  }

  /** Réglages, utilisateurs du serveur et historique (page des paramètres). */
  async response(): Promise<PlexLanguageResponse> {
    const settings = this.settings();
    const configured = this.#configured();
    let users: PlexLanguageUser[] | null = null;
    if (configured) {
      const server = await plexServerUsers(this.#app);
      const excluded = new Set(settings.excludedUsers);
      users =
        server?.users.map((user) => ({
          id: user.id,
          name: user.name,
          owner: user.id === server.ownerId,
          enabled: !excluded.has(user.id),
        })) ?? null;
    }
    return {
      settings,
      configured,
      listener: this.listener(),
      users,
      history: readPlexLanguageHistory(this.#app.db),
    };
  }

  /**
   * Enregistre les réglages et remet la connexion à jour. Fonction coupée :
   * les choix vus sont oubliés (une réactivation repart de zéro).
   */
  save(patch: Parameters<typeof savePlexLanguageSettings>[1]): void {
    savePlexLanguageSettings(this.#app.db, patch);
    if (patch.enabled === false) this.#seen.clear();
    if (!this.#stopped) this.#schedule(0);
  }

  /** Réglage d'un compte Hubarr (profil) : disponible s'il est relié à Plex. */
  profile(user: UserRow): PlexLanguageProfile {
    const settings = this.settings();
    const available = settings.enabled && this.#configured() && user.plexId !== null;
    return {
      available,
      enabled: user.plexId !== null && !settings.excludedUsers.includes(user.plexId),
    };
  }

  saveProfile(user: UserRow, enabled: boolean): PlexLanguageProfile {
    const plexId = user.plexId;
    if (plexId !== null) {
      const excluded = this.settings().excludedUsers.filter((id) => id !== plexId);
      savePlexLanguageSettings(this.#app.db, {
        excludedUsers: enabled ? excluded : [...excluded, plexId],
      });
    }
    return this.profile(user);
  }
}
