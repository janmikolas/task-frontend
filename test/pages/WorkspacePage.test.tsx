import {fireEvent, render, screen} from '@testing-library/react';
import {mockClient, mockWorkspace, resultPage} from '../fixtures';
import type {Task, Workspace} from '../../src/data/client';
import type {Route} from '../../src/routes';
import {WorkspacePage} from '../../src/pages/WorkspacePage';

const user = {username: 'Alice Adams'};
const owner: Workspace = {uuid: 'workspace-1', ownerUsername: user.username, role: 'owner'};
const task: Task = {
  uuid: 'task-1',
  key: 'OPS-1',
  title: 'Review queue',
  description: 'Read the new reports',
  done: false,
  version: 1,
};

test('retries a failed workspace request and opens the default workspace', async () => {
  const workspace = mockWorkspace({
    listTaskSeries: jest.fn().mockResolvedValue([]),
    listTasks: jest.fn().mockResolvedValue(resultPage([])),
  });
  const client = mockClient({
    listWorkspaces: jest
      .fn()
      .mockRejectedValueOnce(new Error('Workspace list unavailable'))
      .mockResolvedValueOnce([owner]),
    workspace: jest.fn().mockReturnValue(workspace),
  });

  render(<WorkspacePage user={user} client={client} route={{page: 'tasks'}} />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading workspaces');
  expect(await screen.findByRole('alert')).toHaveTextContent('Workspace list unavailable');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(await screen.findByText('There is no more task to do.')).toBeInTheDocument();
  expect(screen.getByRole('heading', {name: 'Hello Alice!'})).toBeInTheDocument();
  expect(client.workspace).toHaveBeenCalledWith(owner.uuid);
});

test.each([
  {available: [owner], linkVisible: true},
  {available: [], linkVisible: false},
])(
  'shows an unavailable workspace with recovery only when another exists',
  async ({available, linkVisible}) => {
    const client = mockClient({listWorkspaces: jest.fn().mockResolvedValue(available)});

    render(
      <WorkspacePage
        user={user}
        client={client}
        route={{page: 'tasks', workspaceUuid: 'unknown'}}
      />
    );

    expect(await screen.findByRole('heading', {name: 'Workspace unavailable'})).toBeInTheDocument();
    const recovery = screen.queryByRole('link', {name: 'Back to workspace'});
    if (linkVisible) {
      expect(recovery).toHaveAttribute('href', '/app');
    } else {
      expect(recovery).not.toBeInTheDocument();
    }
    expect(client.workspace).not.toHaveBeenCalled();
  }
);

const ownerRoutes: [Route, string][] = [
  [{page: 'members', workspaceUuid: owner.uuid}, 'Workspace members'],
  [{page: 'task-series', workspaceUuid: owner.uuid}, 'Task series'],
  [{page: 'task-series/new', workspaceUuid: owner.uuid, fromManage: true}, 'Add task series'],
];

test.each(ownerRoutes)('mounts the owner management page for %j', async (route, heading) => {
  const workspace = mockWorkspace({
    listMembers: jest.fn().mockResolvedValue(resultPage([])),
    listTaskSeries: jest.fn().mockResolvedValue([]),
  });
  const client = mockClient({
    listWorkspaces: jest.fn().mockResolvedValue([{...owner, uuid: 'other'}, owner]),
    workspace: jest.fn().mockReturnValue(workspace),
  });

  render(<WorkspacePage user={user} client={client} route={route} />);

  expect(await screen.findByRole('heading', {name: heading})).toBeInTheDocument();
  expect(client.workspace).toHaveBeenCalledWith(owner.uuid);
});

test('lets an editor create tasks in the routed workspace', async () => {
  const workspace = mockWorkspace({listTaskSeries: jest.fn().mockResolvedValue([])});
  const client = mockClient({
    listWorkspaces: jest.fn().mockResolvedValue([{...owner, role: 'editor'}]),
    workspace: jest.fn().mockReturnValue(workspace),
  });

  render(
    <WorkspacePage user={user} client={client} route={{page: 'new', workspaceUuid: owner.uuid}} />
  );

  expect(await screen.findByRole('heading', {name: 'New task'})).toBeInTheDocument();
  expect(await screen.findByRole('button', {name: 'Create task'})).toBeDisabled();
});

test('sends a viewer back to the board when they request the new-task route', async () => {
  const workspace = mockWorkspace({
    listTaskSeries: jest.fn().mockResolvedValue([]),
    listTasks: jest.fn().mockResolvedValue(resultPage([])),
  });
  const client = mockClient({
    listWorkspaces: jest.fn().mockResolvedValue([{...owner, role: 'viewer'}]),
    workspace: jest.fn().mockReturnValue(workspace),
  });

  render(
    <WorkspacePage user={user} client={client} route={{page: 'new', workspaceUuid: owner.uuid}} />
  );

  expect(await screen.findByText('There is no more task to do.')).toBeInTheDocument();
  expect(screen.queryByRole('link', {name: 'Add task'})).not.toBeInTheDocument();
});

test('gives editors the edit form and viewers the read-only task on the same route', async () => {
  const workspace = mockWorkspace({
    getTask: jest.fn().mockResolvedValue(task),
    listTaskHistory: jest.fn().mockResolvedValue(resultPage([])),
  });
  const route: Route = {page: 'edit', workspaceUuid: owner.uuid, uuid: task.uuid};
  const editorClient = mockClient({
    listWorkspaces: jest.fn().mockResolvedValue([{...owner, role: 'editor'}]),
    workspace: jest.fn().mockReturnValue(workspace),
  });
  const viewerClient = mockClient({
    listWorkspaces: jest.fn().mockResolvedValue([{...owner, role: 'viewer'}]),
    workspace: jest.fn().mockReturnValue(workspace),
  });
  const {unmount} = render(<WorkspacePage user={user} client={editorClient} route={route} />);

  expect(await screen.findByRole('textbox', {name: /task name/i})).toHaveValue(task.title);
  unmount();
  render(<WorkspacePage user={user} client={viewerClient} route={route} />);

  expect(await screen.findByText(task.description)).toBeInTheDocument();
  expect(screen.queryByRole('button', {name: 'Save changes'})).not.toBeInTheDocument();
  expect(screen.queryByRole('link', {name: /edit/i})).not.toBeInTheDocument();
  expect(workspace.getTask).toHaveBeenCalledWith(task.uuid);
});

test('mounts the task detail on its detail route', async () => {
  const workspace = mockWorkspace({
    getTask: jest.fn().mockResolvedValue(task),
    listTaskHistory: jest.fn().mockResolvedValue(resultPage([])),
  });
  const client = mockClient({
    listWorkspaces: jest.fn().mockResolvedValue([owner]),
    workspace: jest.fn().mockReturnValue(workspace),
  });

  render(
    <WorkspacePage
      user={user}
      client={client}
      route={{page: 'detail', workspaceUuid: owner.uuid, uuid: task.uuid}}
    />
  );

  expect(await screen.findByRole('heading', {name: task.title})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: /edit/i})).toHaveAttribute(
    'href',
    `/workspaces/${owner.uuid}/edit/${task.uuid}`
  );
});
