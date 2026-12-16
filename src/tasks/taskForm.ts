import type {TaskEdits, TaskFields} from '../data/client';

export const TASK_TITLE_MAX_LENGTH = 200;
export const TASK_DESCRIPTION_MAX_LENGTH = 10_000;

export const emptyTask: TaskFields = {title: '', description: ''};

export function normalizeTaskFields({title, description}: TaskFields): TaskFields {
  return {title: title.trim(), description: description.trim()};
}

export function getTaskFormState(draft: TaskFields, saved: TaskFields) {
  const changes = getTaskChanges(draft, saved);
  const titleTooLong = Array.from(changes?.title ?? '').length > TASK_TITLE_MAX_LENGTH;
  const descriptionTooLong =
    Array.from(changes?.description ?? '').length > TASK_DESCRIPTION_MAX_LENGTH;

  return {
    changes: draft.title.trim() && !titleTooLong && !descriptionTooLong ? changes : null,
    titleTooLong,
    descriptionTooLong,
  };
}

export function getTaskChanges(draft: TaskFields, saved: TaskFields): TaskEdits | null {
  const next = normalizeTaskFields(draft);
  const original = normalizeTaskFields(saved);
  const descriptionChanged = next.description !== original.description;
  if (next.title !== original.title) {
    return descriptionChanged ? next : {title: next.title};
  }
  return descriptionChanged ? {description: next.description} : null;
}
