// SPDX-License-Identifier: AGPL-3.0-or-later
// Motifs d'un élément de la file Radarr ou Sonarr : le message du client de
// téléchargement (`errorMessage`, « The download is stalled with no connections »),
// puis ceux de l'import (`statusMessages`).

interface QueueMessagesResource {
  errorMessage?: string | null | undefined;
  statusMessages?:
    | { title?: string | null | undefined; messages?: string[] | null | undefined }[]
    | null
    | undefined;
}

export function queueMessages(
  resource: QueueMessagesResource,
): { title: string; messages: string[] }[] {
  const error = resource.errorMessage?.trim() ?? '';
  return [
    ...(error === '' ? [] : [{ title: '', messages: [error] }]),
    ...(resource.statusMessages ?? []).map((message) => ({
      title: message.title ?? '',
      messages: message.messages ?? [],
    })),
  ];
}
