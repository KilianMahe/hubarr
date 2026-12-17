// SPDX-License-Identifier: AGPL-3.0-or-later
// Paramètres : tâches planifiées.

import type { ScheduledTask } from '@hubarr/shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { useNotifyStore } from '../src/app/stores/notify';
import { settle } from './helpers';
import { open, settingsOf } from './settings-fixtures';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('paramètres : tâches planifiées', () => {
  const TASK: ScheduledTask = {
    id: 'sonarr_tba_refresh',
    enabled: false,
    mode: 'interval',
    intervalMinutes: 60,
    dailyTime: '00:00',
    weeklyDay: 1,
    running: false,
    lastRun: null,
    nextRunAt: null,
  };

  it('affiche la tâche désactivée, puis l’active', async () => {
    const enabled = { ...TASK, enabled: true, nextRunAt: '2026-11-18T13:00:00.000Z' };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'GET /api/admin/settings/tasks': () => ({ body: { tasks: [TASK] } }),
        'POST /api/admin/settings/tasks/sonarr_tba_refresh/save': () => ({ body: enabled }),
      },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="sonarr_tba_refresh"]');
    expect(card.text()).toContain(t('admin.tasks.sonarr_tba_refresh.title'));
    expect(card.text()).toContain(t('admin.tasks.never_run'));
    expect(card.text()).toContain(t('admin.tasks.not_scheduled'));
    expect(card.text()).toContain(t('admin.tasks.every_hours', { count: 1 }));
    const toggle = card.get<HTMLInputElement>('[data-test="task-enabled"] input');
    expect(toggle.element.checked).toBe(false);

    await toggle.setValue(true);
    await settle();
    const call = fake.calls.find(
      (item) => item.url === '/api/admin/settings/tasks/sonarr_tba_refresh/save',
    );
    expect(call?.body).toEqual({ enabled: true });
    expect(call?.headers['x-csrf-token']).toBe('csrf-1');
    expect(card.text()).not.toContain(t('admin.tasks.not_scheduled'));
  });

  it('tâche quotidienne : heure affichée, enregistrée seulement si elle change', async () => {
    const daily: ScheduledTask = {
      ...TASK,
      id: 'plex_metadata_refresh',
      mode: 'daily',
      enabled: true,
      nextRunAt: '2026-11-18T23:00:00.000Z',
    };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'GET /api/admin/settings/tasks': () => ({ body: { tasks: [daily] } }),
        'POST /api/admin/settings/tasks/plex_metadata_refresh/save': () => ({
          body: { ...daily, dailyTime: '03:30' },
        }),
      },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="plex_metadata_refresh"]');
    expect(card.text()).toContain(t('admin.tasks.plex_metadata_refresh.title'));
    expect(card.text()).toContain(t('admin.tasks.mode.daily'));
    expect(card.find('[data-test="task-interval"]').exists()).toBe(false);
    const time = card.get<HTMLInputElement>('[data-test="task-time"] input');
    expect(time.element.value).toBe('00:00');

    const saves = () =>
      fake.calls.filter(
        (item) => item.url === '/api/admin/settings/tasks/plex_metadata_refresh/save',
      );
    // Heure inchangée ou incomplète : rien n'est envoyé.
    await time.trigger('change');
    time.element.value = '';
    await time.trigger('change');
    await settle();
    expect(saves()).toHaveLength(0);

    time.element.value = '03:30';
    await time.trigger('change');
    await settle();
    expect(saves().map((call) => call.body)).toEqual([{ dailyTime: '03:30' }]);
    expect(card.get<HTMLInputElement>('[data-test="task-time"] input').element.value).toBe('03:30');
  });

  it('tâche hebdomadaire : jour et heure affichés, sans fréquence', async () => {
    const weekly: ScheduledTask = {
      ...TASK,
      id: 'plex_episode_tba_refresh',
      mode: 'weekly',
      weeklyDay: 0,
      dailyTime: '03:00',
    };
    const { wrapper } = await open(
      settingsOf(),
      { 'GET /api/admin/settings/tasks': () => ({ body: { tasks: [weekly] } }) },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="plex_episode_tba_refresh"]');
    expect(card.text()).toContain(t('admin.tasks.plex_episode_tba_refresh.title'));
    expect(card.text()).toContain(t('admin.tasks.mode.weekly'));
    expect(card.find('[data-test="task-interval"]').exists()).toBe(false);
    // Dimanche (`weeklyDay: 0`) : dernier nom du calendrier (index 6).
    expect(card.get('[data-test="task-day"]').text()).toContain(t('calendar.weekdays.full.6'));
    expect(card.get<HTMLInputElement>('[data-test="task-time"] input').element.value).toBe('03:00');
  });

  it('« Lancer maintenant » affiche le bilan du passage', async () => {
    const done: ScheduledTask = {
      ...TASK,
      lastRun: { at: '2026-11-18T12:00:00.000Z', processed: 2, failed: ['Séries 4K'] },
    };
    const { wrapper, fake } = await open(
      settingsOf(),
      {
        'GET /api/admin/settings/tasks': () => ({ body: { tasks: [TASK] } }),
        'POST /api/admin/settings/tasks/sonarr_tba_refresh/run': () => ({ body: done }),
      },
      '#section-tasks',
    );
    const card = wrapper.get('[data-task="sonarr_tba_refresh"]');
    await card.get('[data-test="task-run"]').trigger('click');
    await settle();
    expect(
      fake.calls.some((item) => item.url === '/api/admin/settings/tasks/sonarr_tba_refresh/run'),
    ).toBe(true);
    const status = card.get('[data-test="task-status"]').text();
    expect(status).toContain(t('admin.tasks.sonarr_tba_refresh.processed', { count: 2 }));
    expect(status).toContain(t('admin.tasks.failed', { names: 'Séries 4K' }));
    // « Passage terminé » : toast seulement, pas dans le centre de notifications.
    const notify = useNotifyStore();
    expect(notify.queue.map((item) => item.key)).toContain('admin.tasks.run_done');
    expect(notify.history.map((entry) => entry.key)).not.toContain('admin.tasks.run_done');
  });
});
