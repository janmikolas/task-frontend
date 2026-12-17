/** @jest-environment node */

import {httpClient} from '../../src/data/httpClient';
import type {WorkspaceClient} from '../../src/data/client';

afterEach(() => jest.restoreAllMocks());

test('signs in with a same-origin cookie and loads the signed-in user', async () => {
  const credentials = {username: 'tester', password: 'a test password'};
  const user = {id: 42, username: credentials.username};
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, {status: 204}))
    .mockResolvedValueOnce(Response.json(user));

  await expect(httpClient.login(credentials)).resolves.toEqual(user);

  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    '/api/auth/login',
    expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
      body: JSON.stringify(credentials),
    })
  );
  const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
  expect(headers.get('Content-Type')).toBe('application/json');
  expect(headers.get('Accept')).toBe('application/json');
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    '/api/auth/me',
    expect.objectContaining({method: 'GET', credentials: 'same-origin'})
  );
});

test('maps an expired session to null and preserves API error details', async () => {
  const message = 'Invalid credentials.';
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({message}, {status: 401}))
    .mockResolvedValueOnce(Response.json({message}, {status: 401}));

  await expect(httpClient.getSession()).resolves.toBeNull();
  await expect(httpClient.login({username: 'tester', password: 'incorrect'})).rejects.toMatchObject(
    {
      status: 401,
      message,
    }
  );
});

test('encodes workspace paths and series filters and accepts an empty delete response', async () => {
  const workspace = httpClient.workspace('workspace/one');
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(new Response(null, {status: 204}));

  await expect(workspace.listTasks('series/one')).resolves.toEqual({
    items: [],
    hasPrevious: false,
    hasNext: false,
  });
  await expect(workspace.deleteTask('task/one')).resolves.toBeUndefined();

  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    '/api/workspaces/workspace%2Fone/tasks?seriesUuid=series%2Fone',
    expect.objectContaining({method: 'GET'})
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    '/api/workspaces/workspace%2Fone/tasks/task%2Fone',
    expect.objectContaining({method: 'DELETE'})
  );
});

test('sends a versioned partial task update and reads task history', async () => {
  const task = {
    uuid: 'task',
    key: 'TASK-1',
    title: 'New title',
    description: '',
    done: false,
    version: 2,
  };
  const workspace = httpClient.workspace('workspace');
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(task))
    .mockResolvedValueOnce(Response.json([]));

  await expect(workspace.updateTask(task.uuid, {title: 'New title'}, 1)).resolves.toEqual(task);
  await expect(workspace.listTaskHistory(task.uuid)).resolves.toEqual({
    items: [],
    hasPrevious: false,
    hasNext: false,
  });
  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    '/api/workspaces/workspace/tasks/task',
    expect.objectContaining({method: 'PATCH', body: JSON.stringify({title: 'New title'})})
  );
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('If-Match')).toBe('"1"');
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    '/api/workspaces/workspace/tasks/task/history',
    expect.objectContaining({method: 'GET'})
  );
});

test('requests the page number and reads neighboring page links without changing the array body', async () => {
  const path = '/api/workspaces/workspace/tasks';
  const sample = [{uuid: 'task', title: 'Release notes'}];
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    Response.json(sample, {
      headers: {
        Link: `<${path}?page=1&limit=20>; rel="prev", <${path}?page=3&limit=20>; rel="next"`,
      },
    })
  );

  await expect(httpClient.workspace('workspace').listTasks(undefined, 2)).resolves.toEqual({
    items: sample,
    hasPrevious: true,
    hasNext: true,
  });
  expect(fetchMock).toHaveBeenCalledWith(
    `${path}?page=2`,
    expect.objectContaining({method: 'GET'})
  );
});

test('registers an account and lists the workspaces available to the session', async () => {
  const credentials = {username: 'tester', password: 'a test password'};
  const user = {id: 42, username: credentials.username};
  const workspaces = [{uuid: 'workspace', role: 'owner', ownerUsername: user.username}];
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(user, {status: 201}))
    .mockResolvedValueOnce(Response.json(workspaces));

  await expect(httpClient.register(credentials)).resolves.toEqual(user);
  await expect(httpClient.listWorkspaces()).resolves.toEqual(workspaces);
  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    '/api/auth/register',
    expect.objectContaining({method: 'POST', body: JSON.stringify(credentials)})
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    '/api/workspaces',
    expect.objectContaining({method: 'GET'})
  );
});

test('keeps transport failures from the session lookup visible', async () => {
  const error = new Error('Network failed');
  jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(error);
  await expect(httpClient.getSession()).rejects.toBe(error);
});

test('allows sign-out after a session expires and rejects other sign-out errors', async () => {
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, {status: 204}))
    .mockResolvedValueOnce(Response.json({message: 'Session expired'}, {status: 401}))
    .mockResolvedValueOnce(Response.json({message: 'Server unavailable'}, {status: 503}));

  await expect(httpClient.logout()).resolves.toBeUndefined();
  await expect(httpClient.logout()).resolves.toBeUndefined();
  await expect(httpClient.logout()).rejects.toMatchObject({status: 503});
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/auth/logout',
    expect.objectContaining({method: 'POST'})
  );
});

const task = {
  uuid: 'task',
  key: 'OPS-1',
  title: 'Release notes',
  description: 'Include examples',
  done: false,
  version: 1,
};
const series = {
  uuid: 'series',
  prefix: 'OPS-',
  name: 'Operations',
  isDefault: false,
  digitCount: 1,
};
const member = {username: 'alex', role: 'viewer'};

interface WorkspaceRequest {
  action: string;
  invoke: (workspace: WorkspaceClient) => Promise<unknown>;
  path: string;
  method: string;
  payload?: Record<string, unknown>;
  result: unknown;
}

const workspaceRequests: WorkspaceRequest[] = [
  {
    action: 'list tasks across all series',
    invoke: async (workspace) => (await workspace.listTasks()).items,
    path: '/tasks',
    method: 'GET',
    result: [task],
  },
  {
    action: 'load a task',
    invoke: (workspace) => workspace.getTask(task.uuid),
    path: '/tasks/task',
    method: 'GET',
    result: task,
  },
  {
    action: 'complete a task',
    invoke: (workspace) => workspace.setTaskCompleted(task.uuid, true),
    path: '/tasks/task',
    method: 'PATCH',
    payload: {done: true},
    result: {...task, done: true, version: 2},
  },
  {
    action: 'list task series',
    invoke: (workspace) => workspace.listTaskSeries(),
    path: '/task-series',
    method: 'GET',
    result: [series],
  },
  {
    action: 'create a task series',
    invoke: (workspace) => workspace.createTaskSeries('OPS', 'Operations'),
    path: '/task-series',
    method: 'POST',
    payload: {prefix: 'OPS', name: 'Operations'},
    result: series,
  },
  {
    action: 'rename a task series',
    invoke: (workspace) => workspace.renameTaskSeries(series.uuid, 'Release operations'),
    path: '/task-series/series',
    method: 'PATCH',
    payload: {name: 'Release operations'},
    result: {...series, name: 'Release operations'},
  },
  {
    action: 'list members',
    invoke: async (workspace) => (await workspace.listMembers()).items,
    path: '/members',
    method: 'GET',
    result: [member],
  },
  {
    action: 'add a member',
    invoke: (workspace) => workspace.addMember(member.username, 'viewer'),
    path: '/members/alex',
    method: 'PUT',
    payload: {role: 'viewer'},
    result: undefined,
  },
  {
    action: 'change a member role',
    invoke: (workspace) => workspace.updateMemberRole(member.username, 'editor'),
    path: '/members/alex',
    method: 'PATCH',
    payload: {role: 'editor'},
    result: undefined,
  },
  {
    action: 'remove a member',
    invoke: (workspace) => workspace.removeMember(member.username),
    path: '/members/alex',
    method: 'DELETE',
    result: undefined,
  },
];

test.each(workspaceRequests)('sends the scoped request to $action', async (request) => {
  const response =
    request.result === undefined
      ? new Response(null, {status: 204})
      : Response.json(request.result);
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(response);

  await expect(request.invoke(httpClient.workspace('workspace'))).resolves.toEqual(request.result);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [[url, options]] = fetchMock.mock.calls;
  expect(url).toBe(`/api/workspaces/workspace${request.path}`);
  expect(options?.method).toBe(request.method);
  expect(options?.body).toBe(JSON.stringify(request.payload));
});

test('creates a task in the selected series', async () => {
  const fields = {title: task.title, description: task.description};
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(task, {status: 201}));

  await expect(
    httpClient.workspace('workspace').createTask(fields, series.uuid)
  ).resolves.toBeUndefined();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/workspaces/workspace/tasks',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({...fields, seriesUuid: series.uuid}),
    })
  );
});

test('distinguishes a missing task from a failed task lookup', async () => {
  const workspace = httpClient.workspace('workspace');
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({message: 'Not found'}, {status: 404}))
    .mockResolvedValueOnce(Response.json({message: 'Server unavailable'}, {status: 503}));

  await expect(workspace.getTask(task.uuid)).resolves.toBeNull();
  await expect(workspace.getTask(task.uuid)).rejects.toMatchObject({status: 503});
});

test('explains a missing workspace member and preserves other invitation errors', async () => {
  const workspace = httpClient.workspace('workspace');
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({message: 'Not found'}, {status: 404}))
    .mockResolvedValueOnce(Response.json({message: 'Server unavailable'}, {status: 503}));

  await expect(workspace.addMember('alex', 'viewer')).rejects.toThrow(
    'The account or workspace could not be found.'
  );
  await expect(workspace.addMember('alex', 'viewer')).rejects.toMatchObject({status: 503});
});
