// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâches planifiées : réglages (désactivées par défaut), planification et
// lancement immédiat. Le refus des non-admins est couvert par
// `plugins/route-policies.test.ts`.

import { scheduledTaskSchema, scheduledTasksResponseSchema } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSetting } from '../../../src/modules/settings/settings';
import { sonarrEnv, type SonarrEnv } from '../series/sonarr-env';

const BASE = '/api/admin/settings/tasks';
const TASK = `${BASE}/sonarr_tba_refresh`;

const blocked = {
  id: 1,
  seriesId: 7,
  trackedDownloadState: 'importPending',
  statusMessages: [{ title: 'x', messages: ['Episode has a TBA title and recently aired'] }],
};

describe('tâches planifiées', () => {
  let env: SonarrEnv;

  beforeEach(async () => {
    env = await sonarrEnv();
    env.sonarr.on('GET', '/api/v3/queue', {
      page: 1,
      pageSize: 100,
      totalRecords: 1,
      records: [blocked],
    });
    env.sonarr.on('POST', '/api/v3/command', { id: 99, name: 'RefreshSeries' }, 201);
  });

  afterEach(async () => {
    vi.useRealTimers();
    await env.close();
  });

  it('sont désactivées par défaut : toutes les heures, chaque jour à minuit ou chaque lundi à 03:00 ; l’import (15 min) et la recherche (1 h) des livres audio et la veille GitHub (09:00) sont actifs', async () => {
    const response = await env.browser.get(BASE);
    expect(response.statusCode).toBe(200);
    const idle = { enabled: false, running: false, lastRun: null, nextRunAt: null };
    const tasks = scheduledTasksResponseSchema.parse(response.json()).tasks;
    expect(
      tasks.filter((task) => !task.id.startsWith('audiobook_') && task.id !== 'github_releases'),
    ).toEqual(
      [
        'sonarr_tba_refresh',
        'arr_auto_import',
        'cleanup_suggestions',
        'orphan_files',
        'plex_metadata_refresh',
        'plex_episode_tba_refresh',
      ].map((id) => ({
        id,
        ...idle,
        mode:
          id === 'plex_metadata_refresh'
            ? 'daily'
            : id === 'plex_episode_tba_refresh'
              ? 'weekly'
              : 'interval',
        intervalMinutes: 60,
        dailyTime: id === 'plex_episode_tba_refresh' ? '03:00' : '00:00',
        weeklyDay: 1,
      })),
    );
    // Import (#541) et recherche (#512) des livres audio : actifs d'office, sans effet tant
    // que la chaîne n'est pas réglée ; veille GitHub (Vikunja #287) : sans effet sans dépôt suivi.
    expect(tasks.slice(-3)).toMatchObject([
      { id: 'audiobook_import', enabled: true, mode: 'interval', intervalMinutes: 15 },
      { id: 'audiobook_search', enabled: true, mode: 'interval', intervalMinutes: 60 },
      { id: 'github_releases', enabled: true, mode: 'daily', dailyTime: '09:00' },
    ]);
    for (const task of tasks.slice(-3)) {
      expect(task).toMatchObject({ running: false, lastRun: null });
      expect(task.nextRunAt).not.toBeNull();
    }
  });

  it('reprend les réglages enregistrés avant le mode quotidien', async () => {
    setSetting(env.app.db, 'task_sonarr_tba_refresh', { enabled: true, intervalMinutes: 30 });
    expect(env.app.tasks.config('sonarr_tba_refresh')).toEqual({
      enabled: true,
      mode: 'interval',
      intervalMinutes: 30,
      dailyTime: '00:00',
      weeklyDay: 1,
    });
  });

  it('planifie une tâche quotidienne à l’heure choisie', async () => {
    const saved = await env.browser.post(`${TASK}/save`, {
      enabled: true,
      mode: 'daily',
      dailyTime: '03:15',
    });
    expect(saved.statusCode).toBe(200);
    const task = scheduledTaskSchema.parse(saved.json());
    expect(task).toMatchObject({ mode: 'daily', dailyTime: '03:15', intervalMinutes: 60 });
    const next = new Date(task.nextRunAt ?? '');
    expect([next.getHours(), next.getMinutes()]).toEqual([3, 15]);
    expect(next.getTime()).toBeGreaterThan(Date.now());
    expect(next.getTime()).toBeLessThanOrEqual(Date.now() + 25 * 3600_000);
  });

  it('enregistre activation et fréquence, et planifie le prochain passage', async () => {
    const before = Date.now();
    const saved = await env.browser.post(`${TASK}/save`, { enabled: true, intervalMinutes: 30 });
    expect(saved.statusCode).toBe(200);
    const task = scheduledTaskSchema.parse(saved.json());
    expect(task).toMatchObject({ enabled: true, intervalMinutes: 30 });
    const next = Date.parse(task.nextRunAt ?? '');
    expect(next).toBeGreaterThanOrEqual(before + 30 * 60_000);
    expect(next).toBeLessThanOrEqual(Date.now() + 30 * 60_000);

    const reread = scheduledTasksResponseSchema.parse((await env.browser.get(BASE)).json());
    expect(reread.tasks[0]).toMatchObject({ enabled: true, intervalMinutes: 30 });

    const disabled = await env.browser.post(`${TASK}/save`, { enabled: false });
    expect(scheduledTaskSchema.parse(disabled.json())).toMatchObject({
      enabled: false,
      intervalMinutes: 30,
      nextRunAt: null,
    });
  });

  it('refuse une fréquence non proposée ou une tâche inconnue', async () => {
    expect((await env.browser.post(`${TASK}/save`, { intervalMinutes: 7 })).statusCode).toBe(400);
    expect((await env.browser.post(`${TASK}/save`, { dailyTime: '24:00' })).statusCode).toBe(400);
    expect((await env.browser.post(`${TASK}/save`, { mode: 'monthly' })).statusCode).toBe(400);
    expect((await env.browser.post(`${TASK}/save`, { weeklyDay: 7 })).statusCode).toBe(400);
    expect((await env.browser.post(`${BASE}/nope/save`, { enabled: true })).statusCode).toBe(400);
  });

  it('lance un passage à la demande, même désactivée, et garde son bilan', async () => {
    const response = await env.browser.post(`${TASK}/run`);
    expect(response.statusCode).toBe(200);
    const task = scheduledTaskSchema.parse(response.json());
    expect(task.enabled).toBe(false);
    expect(task.lastRun).toMatchObject({ processed: 1, failed: [] });
    expect(env.sonarr.callsTo('POST', '/api/v3/command').map((call) => call.body)).toEqual([
      { name: 'RefreshSeries', seriesId: 7 },
    ]);
    // Le bilan est enregistré en base.
    expect(env.app.tasks.lastRun('sonarr_tba_refresh')).toEqual(task.lastRun);
  });

  it("passe à l'échéance une fois activée, puis se replanifie", async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    env.app.tasks.save('sonarr_tba_refresh', { enabled: true, intervalMinutes: 15 });

    await vi.advanceTimersByTimeAsync(14 * 60_000);
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    await vi.waitFor(() => {
      expect(env.app.tasks.lastRun('sonarr_tba_refresh')).not.toBeNull();
    });
    await env.app.tasks.idle();
    expect(env.sonarr.callsTo('POST', '/api/v3/command')).toHaveLength(1);
    await vi.waitFor(() => {
      expect(env.app.tasks.state('sonarr_tba_refresh').nextRunAt).not.toBeNull();
    });
  });

  it('passe chaque jour à heure fixe, une seule fois par jour', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(new Date(2026, 11, 4, 23, 50));
    env.app.tasks.save('sonarr_tba_refresh', { enabled: true, mode: 'daily', dailyTime: '00:00' });
    expect(env.app.tasks.state('sonarr_tba_refresh').nextRunAt).toBe(
      new Date(2026, 11, 5, 0, 0).toISOString(),
    );

    await vi.advanceTimersByTimeAsync(9 * 60_000);
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(60_000);
    await vi.waitFor(() => {
      expect(env.app.tasks.state('sonarr_tba_refresh').nextRunAt).toBe(
        new Date(2026, 11, 6, 0, 0).toISOString(),
      );
    });
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(1);
  });

  it('passe chaque semaine au jour et à l’heure choisis, une seule fois par semaine', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    // Vendredi 04/12/2026 à 23:50 ; passage le samedi (6) à 00:00.
    vi.setSystemTime(new Date(2026, 11, 4, 23, 50));
    const saved = env.app.tasks.save('sonarr_tba_refresh', {
      enabled: true,
      mode: 'weekly',
      weeklyDay: 6,
      dailyTime: '00:00',
    });
    expect(saved).toMatchObject({
      mode: 'weekly',
      weeklyDay: 6,
      nextRunAt: new Date(2026, 11, 5, 0, 0).toISOString(),
    });

    await vi.advanceTimersByTimeAsync(9 * 60_000);
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(60_000);
    await vi.waitFor(() => {
      expect(env.app.tasks.state('sonarr_tba_refresh').nextRunAt).toBe(
        new Date(2026, 11, 12, 0, 0).toISOString(),
      );
    });
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(1);
  });

  it('ne planifie rien tant que la tâche est désactivée', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    env.app.tasks.save('sonarr_tba_refresh', { intervalMinutes: 15 });
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(0);
  });
});
