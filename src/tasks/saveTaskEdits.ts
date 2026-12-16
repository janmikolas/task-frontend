import {ApiError} from '../data/apiFetch';
import type {Task, TaskEdits, WorkspaceClient} from '../data/client';
import {messages} from '../i18n';
import {getTaskChanges, normalizeTaskFields} from './taskForm';

async function loadCurrentTask(client: WorkspaceClient, uuid: string) {
  const current = await client.getTask(uuid);
  if (!current) throw new Error(messages.errors.taskUnavailable);
  return current;
}

export async function saveTaskEdits(
  client: WorkspaceClient,
  task: Task,
  changes: TaskEdits
): Promise<Task | null> {
  try {
    await client.updateTask(task.uuid, changes, task.version);
    return null;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 412) throw error;
  }

  const latest = await loadCurrentTask(client, task.uuid);
  const original = normalizeTaskFields(task);
  const current = normalizeTaskFields(latest);
  const hasConflict = (['title', 'description'] as const).some(
    (field) =>
      changes[field] !== undefined &&
      current[field] !== original[field] &&
      current[field] !== changes[field]
  );
  if (hasConflict) return latest;

  const remaining = getTaskChanges({...latest, ...changes}, latest);
  if (!remaining) return null;

  try {
    await client.updateTask(task.uuid, remaining, latest.version);
    return null;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 412) throw error;
    return loadCurrentTask(client, task.uuid);
  }
}
