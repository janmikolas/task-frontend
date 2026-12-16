import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {deferred, mockWorkspace} from '../fixtures';
import {completedTask, openTask} from '../taskRecords';
import type {Task, Workspace} from '../../src/data/client';
import {TasksPage} from '../../src/pages/TasksPage';

const workspace = {uuid: 'workspace', ownerUsername: 'Olivia', role: 'owner'} as const;
const user = {username: 'Olivia Jenkins'};
const secondTask: Task = {...openTask, uuid: 'notes', key: 'OPS-3', title: 'Review notes'};

test('shows loading, failure, retry and the empty state for an editor', async () => {
  const listTasks = jest
    .fn()
    .mockRejectedValueOnce(new Error('Cannot reach the task board'))
    .mockResolvedValueOnce([]);
  render(
    <TasksPage
      user={user}
      workspace={{...workspace, role: 'editor'}}
      client={mockWorkspace({listTasks})}
      seriesUuid="operations"
    />
  );

  expect(screen.getByRole('status')).toHaveTextContent('Loading tasks…');
  expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the task board');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(await screen.findByText('There is no more task to do.')).toBeInTheDocument();
  expect(screen.getByRole('heading', {name: 'Hello Olivia!'})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Add task'})).toHaveAttribute(
    'href',
    '/workspaces/workspace/new?series=operations'
  );
  expect(screen.queryByRole('link', {name: 'Members'})).not.toBeInTheDocument();
  expect(listTasks.mock.calls).toEqual([['operations'], ['operations']]);
});

test('allows an owner to complete and delete a task while preserving the other tasks', async () => {
  const updated = {...openTask, done: true, version: 2};
  const completion = deferred<Task>();
  const setTaskCompleted = jest.fn().mockReturnValueOnce(completion.promise);
  const deleteTask = jest.fn().mockResolvedValue(undefined);
  const listTasks = jest.fn().mockResolvedValue([openTask, completedTask, secondTask]);
  render(
    <TasksPage
      user={user}
      workspace={workspace}
      client={mockWorkspace({listTasks, setTaskCompleted, deleteTask})}
    />
  );

  const todo = await screen.findByRole('region', {name: 'To-do'});
  const done = screen.getByRole('region', {name: 'Completed'});
  expect(within(done).getByRole('link', {name: /Publish checklist/})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Members'})).toHaveAttribute(
    'href',
    '/workspaces/workspace/members'
  );
  expect(screen.getByRole('link', {name: 'Manage series'})).toHaveAttribute(
    'href',
    '/workspaces/workspace/task-series'
  );

  const quickActions = within(todo).getByRole('button', {
    name: 'More actions for Review checklist',
  });
  fireEvent.click(quickActions);
  fireEvent.keyDown(within(todo).getByRole('button', {name: 'Complete'}), {key: 'Escape'});
  expect(within(todo).queryByRole('button', {name: 'Complete'})).not.toBeInTheDocument();
  expect(quickActions).toHaveFocus();
  fireEvent.click(quickActions);
  fireEvent.click(within(todo).getByRole('button', {name: 'Complete'}));
  expect(setTaskCompleted).toHaveBeenCalledWith(openTask.uuid, true);
  expect(within(todo).getByRole('button', {name: 'More actions for Review notes'})).toBeDisabled();
  await act(async () => completion.resolve(updated));
  expect(within(todo).queryByRole('link', {name: /Review checklist/})).not.toBeInTheDocument();
  expect(within(todo).getByRole('link', {name: /Review notes/})).toBeInTheDocument();
  expect(within(done).getByRole('checkbox', {name: 'Completed: Review checklist'})).toBeChecked();

  fireEvent.click(within(todo).getByRole('button', {name: 'More actions for Review notes'}));
  fireEvent.click(within(todo).getByRole('button', {name: 'Delete'}));
  expect(await screen.findByText('There is no more task to do.')).toBeInTheDocument();
  expect(deleteTask).toHaveBeenCalledWith(secondTask.uuid);
  expect(within(done).getAllByRole('listitem')).toHaveLength(2);
});

test('shows a viewer task links, without controls for editing or adding tasks', async () => {
  const role: Workspace['role'] = 'viewer';
  render(
    <TasksPage
      user={user}
      workspace={{...workspace, role}}
      client={mockWorkspace({listTasks: jest.fn().mockResolvedValue([openTask])})}
    />
  );

  expect(await screen.findByRole('link', {name: /Review checklist/})).toBeInTheDocument();
  expect(screen.getByRole('checkbox', {name: 'Completed: Review checklist'})).toBeDisabled();
  expect(screen.queryByRole('link', {name: 'Add task'})).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', {name: 'More actions for Review checklist'})
  ).not.toBeInTheDocument();
});
