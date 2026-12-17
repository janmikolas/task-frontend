import {fireEvent, render, screen} from '@testing-library/react';
import {mockWorkspace, resultPage} from '../fixtures';
import type {TaskSeries, Workspace} from '../../src/data/client';
import {WorkspaceBoard} from '../../src/pages/WorkspaceBoard';

const user = {username: 'Alice'};
const workspace: Workspace = {uuid: 'workspace-1', ownerUsername: user.username, role: 'owner'};
const series: TaskSeries = {
  uuid: 'series-1',
  prefix: 'OPS-',
  digitCount: 2,
  isDefault: true,
  name: 'Operations',
};

test('loads series before requesting tasks, and lets the owner filter by series', async () => {
  const client = mockWorkspace({
    listTaskSeries: jest.fn().mockResolvedValue([series]),
    listTasks: jest.fn().mockResolvedValue(resultPage([])),
  });
  const props = {user, client, workspace, workspaces: [workspace]};
  const {rerender} = render(<WorkspaceBoard {...props} />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading task series');
  expect(client.listTasks).not.toHaveBeenCalled();
  expect(await screen.findByText('There is no more task to do.')).toBeInTheDocument();
  expect(client.listTasks).toHaveBeenCalledWith(undefined, undefined);
  expect(screen.getByRole('link', {name: 'Add task series'})).toHaveAttribute(
    'href',
    '/workspaces/workspace-1/task-series/new'
  );

  rerender(<WorkspaceBoard {...props} seriesUuid={series.uuid} />);

  expect(await screen.findByText('There is no more task to do.')).toBeInTheDocument();
  expect(client.listTasks).toHaveBeenLastCalledWith(series.uuid, undefined);
  expect(screen.getByRole('link', {name: 'Add task series'})).toHaveAttribute(
    'href',
    '/workspaces/workspace-1/task-series/new?series=series-1'
  );
});

test('allows retrying a failed series request and hides series creation from editors', async () => {
  const editor: Workspace = {...workspace, role: 'editor'};
  const client = mockWorkspace({
    listTaskSeries: jest
      .fn()
      .mockRejectedValueOnce(new Error('Could not fetch series'))
      .mockResolvedValueOnce([series]),
    listTasks: jest.fn().mockResolvedValue(resultPage([])),
  });

  render(<WorkspaceBoard user={user} client={client} workspace={editor} workspaces={[editor]} />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not fetch series');
  expect(client.listTasks).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(await screen.findByText('There is no more task to do.')).toBeInTheDocument();
  expect(screen.queryByRole('link', {name: 'Add task series'})).not.toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Add task'})).toBeInTheDocument();
});
