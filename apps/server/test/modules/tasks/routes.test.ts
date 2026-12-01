// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâches planifiées : réglages (désactivées par défaut), planification et
// lancement immédiat. Le refus des non-admins est couvert par
// `plugins/route-policies.test.ts`.

import { scheduledTaskSchema, scheduledTasksResponseSchema } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('sont désactivées par défaut, toutes les heures', async () => {
    const response = await env.browser.get(BASE);
    expect(response.statusCode).toBe(200);
    expect(scheduledTasksResponseSchema.parse(response.json()).tasks).toEqual([
      {
        id: 'sonarr_tba_refresh',
        enabled: false,
        intervalMinutes: 60,
        running: false,
        lastRun: null,
        nextRunAt: null,
      },
      {
        id: 'arr_auto_import',
        enabled: false,
        intervalMinutes: 60,
        running: false,
        lastRun: null,
        nextRunAt: null,
      },
      {
        id: 'cleanup_suggestions',
        enabled: false,
        intervalMinutes: 60,
        running: false,
        lastRun: null,
        nextRunAt: null,
      },
      {
        id: 'orphan_files',
        enabled: false,
        intervalMinutes: 60,
        running: false,
        lastRun: null,
        nextRunAt: null,
      },
    ]);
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

  it('ne planifie rien tant que la tâche est désactivée', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    env.app.tasks.save('sonarr_tba_refresh', { intervalMinutes: 15 });
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(env.sonarr.callsTo('GET', '/api/v3/queue')).toHaveLength(0);
  });
});
