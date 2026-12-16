import {mockWorkspace} from '../fixtures';
import {ApiError} from '../../src/data/apiFetch';
import type {Task} from '../../src/data/client';
import {saveTaskEdits} from '../../src/tasks/saveTaskEdits';

const task: Task = {
  uuid: 'task-1',
  key: 'OPS-1',
  title: 'Review checklist',
  description: 'Original notes',
  done: false,
  version: 1,
};
const stale = new ApiError(412, 'Task version changed');

test('saves only supplied edits using the version the editor loaded', async () => {
  const updated = {...task, title: 'Read checklist', version: 2};
  const updateTask = jest.fn().mockResolvedValue(updated);
  const getTask = jest.fn();
  const client = mockWorkspace({getTask, updateTask});

  await expect(saveTaskEdits(client, task, {title: updated.title})).resolves.toBeNull();
  expect(updateTask).toHaveBeenCalledWith(task.uuid, {title: updated.title}, 1);
  expect(getTask).not.toHaveBeenCalled();
});

test.each([new Error('Network failed'), new ApiError(403, 'Editing no longer allowed')])(
  'propagates an initial save failure rather than retrying: %s',
  async (error) => {
    const updateTask = jest.fn().mockRejectedValue(error);
    const getTask = jest.fn();

    await expect(
      saveTaskEdits(mockWorkspace({getTask, updateTask}), task, {title: 'Read checklist'})
    ).rejects.toBe(error);
    expect(updateTask).toHaveBeenCalledTimes(1);
    expect(getTask).not.toHaveBeenCalled();
  }
);

test('reports when the task disappeared after the editor loaded it', async () => {
  const updateTask = jest.fn().mockRejectedValue(stale);
  const getTask = jest.fn().mockResolvedValue(null);

  await expect(
    saveTaskEdits(mockWorkspace({getTask, updateTask}), task, {title: 'Read checklist'})
  ).rejects.toThrow('This task is no longer available.');
  expect(getTask).toHaveBeenCalledWith(task.uuid);
  expect(updateTask).toHaveBeenCalledTimes(1);
});

test('returns the saved task for review when both editors changed the same field', async () => {
  const latest = {...task, description: 'New external notes', version: 2};
  const getTask = jest.fn().mockResolvedValue(latest);
  const updateTask = jest.fn().mockRejectedValue(stale);

  await expect(
    saveTaskEdits(mockWorkspace({getTask, updateTask}), task, {
      description: 'My draft notes',
    })
  ).resolves.toEqual(latest);
  expect(updateTask).toHaveBeenCalledTimes(1);
});

test('does not re-save a change already made to the same value', async () => {
  const latest = {...task, title: 'Read checklist', version: 2};
  const getTask = jest.fn().mockResolvedValue(latest);
  const updateTask = jest.fn().mockRejectedValue(stale);

  await expect(
    saveTaskEdits(mockWorkspace({getTask, updateTask}), task, {title: latest.title})
  ).resolves.toBeNull();
  expect(updateTask).toHaveBeenCalledTimes(1);
});

test('retries nonconflicting edits against the newer version', async () => {
  const latest = {...task, description: 'New external notes', version: 2};
  const getTask = jest.fn().mockResolvedValue(latest);
  const updateTask = jest
    .fn()
    .mockRejectedValueOnce(stale)
    .mockResolvedValueOnce({...latest, title: 'Read checklist', version: 3});

  await expect(
    saveTaskEdits(mockWorkspace({getTask, updateTask}), task, {title: 'Read checklist'})
  ).resolves.toBeNull();
  expect(updateTask.mock.calls).toEqual([
    [task.uuid, {title: 'Read checklist'}, 1],
    [task.uuid, {title: 'Read checklist'}, 2],
  ]);
});

test.each([new Error('Connection interrupted'), new ApiError(403, 'Permission changed')])(
  'propagates a failure while retrying nonconflicting edits: %s',
  async (error) => {
    const latest = {...task, description: 'New external notes', version: 2};
    const getTask = jest.fn().mockResolvedValue(latest);
    const updateTask = jest.fn().mockRejectedValueOnce(stale).mockRejectedValueOnce(error);

    await expect(
      saveTaskEdits(mockWorkspace({getTask, updateTask}), task, {title: 'Read checklist'})
    ).rejects.toBe(error);
    expect(updateTask).toHaveBeenCalledTimes(2);
    expect(getTask).toHaveBeenCalledTimes(1);
  }
);

test('returns the newest task after a second concurrent edit instead of retrying again', async () => {
  const latest = {...task, description: 'New external notes', version: 2};
  const newest = {...latest, title: 'Checklist for Friday', version: 3};
  const getTask = jest.fn().mockResolvedValueOnce(latest).mockResolvedValueOnce(newest);
  const updateTask = jest.fn().mockRejectedValue(stale);

  await expect(
    saveTaskEdits(mockWorkspace({getTask, updateTask}), task, {title: 'Read checklist'})
  ).resolves.toEqual(newest);
  expect(getTask.mock.calls).toEqual([[task.uuid], [task.uuid]]);
  expect(updateTask).toHaveBeenCalledTimes(2);
});
