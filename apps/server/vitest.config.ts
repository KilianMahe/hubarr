// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    // Sous `make check`, les suites serveur et front tournent en parallèle :
    // les tests à plusieurs connexions (argon2id ~100 ms chacune) dépassaient
    // les 5 s par défaut alors qu'ils prennent ~1 s seuls (P5b.3).
    testTimeout: 20_000,
    // CI (#515) : suites web et serveur lancées en parallèle par `pnpm check`
    // sur un serveur qui fait aussi autre chose ; la moitié des cœurs chacune.
    ...(process.env.CI ? { maxWorkers: '50%' } : {}),
  },
});
