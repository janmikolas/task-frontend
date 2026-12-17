import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {deferred, mockWorkspace, resultPage} from '../fixtures';
import {completedTask, openTask} from '../taskRecords';
import type {Task} from '../../src/data/client';
import {TaskPage} from '../../src/pages/TaskPage';

const taskUuid = openTask.uuid;
const workspaceUuid = 'workspace';
const seriesUuid = 'operations';

beforeEach(() => {
  window.history.replaceState(null, '', '/current');
});

test('shows loading and a retryable load error before rendering the task editor', async () => {
  const getTask = jest
    .fn()
    .mockRejectedValueOnce(new Error('Task temporarily unavailable'))
    .mockResolvedValueOnce(openTask);
  const client = mockWorkspace({getTask});
  render(
    <TaskPage
      canManage
      editing
      client={client}
      taskUuid={taskUuid}
      workspaceUuid={workspaceUuid}
      seriesUuid={seriesUuid}
    />
  );
  expect(screen.getByRole('status')).toHaveTextContent('Loading task…');
  expect(await screen.findByRole('alert')).toHaveTextContent('Task temporarily unavailable');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

  expect(await screen.findByRole('textbox', {name: 'Task name'})).toHaveValue(openTask.title);
  expect(getTask.mock.calls).toEqual([[taskUuid], [taskUuid]]);
});

test('shows a missing task with a link back to its series', async () => {
  const client = mockWorkspace({getTask: jest.fn().mockResolvedValue(null)});
  render(
    <TaskPage
      canManage
      editing={false}
      client={client}
      taskUuid={taskUuid}
      workspaceUuid={workspaceUuid}
      seriesUuid={seriesUuid}
    />
  );

  expect(await screen.findByRole('heading', {name: 'Task not found'})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Back to tasks'})).toHaveAttribute(
    'href',
    '/workspaces/workspace?series=operations'
  );
});

test('renders a read-only task and its history even on the edit URL', async () => {
  const client = mockWorkspace({getTask: jest.fn().mockResolvedValue(completedTask)});
  render(
    <TaskPage
      canManage={false}
      editing
      client={client}
      taskUuid={completedTask.uuid}
      workspaceUuid={workspaceUuid}
    />
  );

  expect(await screen.findByRole('heading', {name: completedTask.title})).toBeInTheDocument();
  expect(screen.getByText('No description.')).toBeInTheDocument();
  expect(screen.queryByRole('link', {name: 'Edit'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
  expect(await screen.findByRole('heading', {name: 'Change history'})).toBeInTheDocument();
});

test('updates task completion, reloads its history and navigates to the series after deletion', async () => {
  const updated = {...openTask, done: true, version: 2};
  const completion = deferred<Task>();
  const setTaskCompleted = jest
    .fn()
    .mockReturnValueOnce(completion.promise)
    .mockRejectedValueOnce(new Error('Could not update task'));
  const deleteTask = jest
    .fn()
    .mockRejectedValueOnce(new Error('Could not delete task'))
    .mockResolvedValueOnce(undefined);
  const listTaskHistory = jest.fn().mockResolvedValue(resultPage([]));
  const client = mockWorkspace({
    getTask: jest.fn().mockResolvedValue(openTask),
    listTaskHistory,
    setTaskCompleted,
    deleteTask,
  });
  render(
    <TaskPage
      canManage
      editing={false}
      client={client}
      taskUuid={taskUuid}
      workspaceUuid={workspaceUuid}
      seriesUuid={seriesUuid}
    />
  );
  expect(await screen.findByText('No changes recorded yet.')).toBeInTheDocument();
  expect(screen.getByText(openTask.description)).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute(
    'href',
    '/workspaces/workspace/edit/review?series=operations'
  );

  const markCompleted = screen.getByRole('checkbox', {name: 'Mark as completed'});
  const remove = screen.getByRole('button', {name: 'Delete'});
  fireEvent.click(markCompleted);
  expect(markCompleted).toBeDisabled();
  expect(remove).toBeDisabled();
  expect(setTaskCompleted).toHaveBeenCalledWith(openTask.uuid, true);

  await act(async () => completion.resolve(updated));
  const markIncomplete = screen.getByRole('checkbox', {name: 'Mark as incomplete'});
  expect(markIncomplete).toBeChecked();
  expect(await screen.findByText('No changes recorded yet.')).toBeInTheDocument();
  expect(listTaskHistory.mock.calls).toEqual([
    [taskUuid, undefined],
    [taskUuid, undefined],
  ]);

  fireEvent.click(markIncomplete);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not update task');
  expect(setTaskCompleted).toHaveBeenLastCalledWith(openTask.uuid, false);
  expect(markIncomplete).toBeChecked();

  fireEvent.click(remove);
  const dialog = screen.getByRole('dialog', {name: 'Delete this task?'});
  expect(dialog).toHaveAccessibleDescription(`“${openTask.title}” will be permanently deleted.`);
  expect(deleteTask).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', {name: 'Yes, delete'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete task');
  expect(dialog).not.toBeInTheDocument();
  expect(window.location.pathname).toBe('/current');

  fireEvent.click(remove);
  fireEvent.click(screen.getByRole('button', {name: 'Yes, delete'}));
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe(
      '/workspaces/workspace?series=operations'
    )
  );
  expect(deleteTask.mock.calls).toEqual([[taskUuid], [taskUuid]]);
});

test('cancels task deletion using the Cancel button or Escape', async () => {
  const client = mockWorkspace({getTask: jest.fn().mockResolvedValue(openTask)});
  render(
    <TaskPage
      canManage
      editing={false}
      client={client}
      taskUuid={taskUuid}
      workspaceUuid={workspaceUuid}
    />
  );

  const remove = await screen.findByRole('button', {name: 'Delete'});
  fireEvent.click(remove);
  const dialog = screen.getByRole('dialog', {name: 'Delete this task?'});
  fireEvent.click(within(dialog).getByRole('button', {name: 'Cancel'}));
  expect(dialog).not.toBeInTheDocument();
  expect(client.deleteTask).not.toHaveBeenCalled();

  fireEvent.click(remove);
  const reopened = screen.getByRole('dialog', {name: 'Delete this task?'});
  const cancel = new Event('cancel', {cancelable: true});
  expect(fireEvent(reopened, cancel)).toBe(false);
  expect(reopened).not.toBeInTheDocument();
  expect(window.location.pathname).toBe('/current');
  expect(client.deleteTask).not.toHaveBeenCalled();
});
