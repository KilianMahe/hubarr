// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : chemin de l'API des instances de la tâche
// planifiée et clé TanStack Query de leur liste (préfixe des aperçus).

export const AUTO_IMPORT_INSTANCES_URL = '/api/admin/settings/tasks/arr_auto_import/instances';
export const AUTO_IMPORT_INSTANCES_KEY = [
  'admin',
  'settings',
  'tasks',
  'arr_auto_import',
  'instances',
] as const;
