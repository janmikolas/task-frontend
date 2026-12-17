import {randomUUID} from 'node:crypto';
import {demoClient, demoUsername} from '../../src/data/demoClient';

const accountsKey = 'task.demo.accounts';
const workspace = demoClient.workspace('demo');
const password = 'demo-password';
const uuidDescriptor = Object.getOwnPropertyDescriptor(crypto, 'randomUUID');

beforeAll(() => {
  Object.defineProperty(crypto, 'randomUUID', {configurable: true, value: randomUUID});
});

afterAll(() => {
  if (uuidDescriptor) Object.defineProperty(crypto, 'randomUUID', uuidDescriptor);
  else Reflect.deleteProperty(crypto, 'randomUUID');
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

test('signs the default demo user in case-insensitively and clears the session on sign-out', async () => {
  await expect(demoClient.getSession()).resolves.toBeNull();
  await expect(demoClient.listWorkspaces()).rejects.toThrow('Your demo session has ended');
  await expect(demoClient.login({username: ' ANETTE BLACK ', password})).resolves.toEqual({
    username: demoUsername,
  });
  await expect(demoClient.getSession()).resolves.toEqual({username: demoUsername});
  await expect(demoClient.listWorkspaces()).resolves.toEqual([
    {uuid: 'demo', ownerUsername: demoUsername, role: 'owner'},
  ]);
  expect((await workspace.listTasks()).items).toHaveLength(4);
  await expect(workspace.getTask('TASK-1')).resolves.toMatchObject({
    uuid: 'TASK-1',
    key: 'TASK-1',
    version: 1,
  });
  await expect(workspace.getTask('unknown')).resolves.toBeNull();
  await expect(workspace.listTaskHistory('TASK-1')).resolves.toMatchObject({items: []});
  await expect(workspace.listTaskHistory('unknown')).rejects.toThrow('This task no longer exists');
  await demoClient.logout();
  await expect(demoClient.getSession()).resolves.toBeNull();
  await expect(workspace.listTasks()).rejects.toThrow('Your demo session has ended');
});

test('validates demo credentials and keeps newly registered accounts separate', async () => {
  await expect(demoClient.login({username: '   ', password})).rejects.toThrow(
    'Enter a username and password'
  );
  await expect(demoClient.register({username: 'Morgan', password: ''})).rejects.toThrow(
    'Enter a username and password'
  );
  await expect(demoClient.login({username: 'Unknown', password})).rejects.toThrow(
    'Demo account not found'
  );
  await expect(demoClient.register({username: ' Morgan ', password})).resolves.toEqual({
    username: 'Morgan',
  });
  await expect(workspace.listTasks()).resolves.toMatchObject({items: []});
  await expect(demoClient.register({username: 'MORGAN', password})).rejects.toThrow(
    'This username is already taken'
  );
  await demoClient.login({username: demoUsername, password});
  expect((await workspace.listTasks()).items).toHaveLength(4);
});

test('exposes the default demo series and owner, and reports unsupported workspace actions', async () => {
  await demoClient.login({username: demoUsername, password});
  await expect(workspace.listTaskSeries()).resolves.toEqual([
    {uuid: 'demo-default-series', name: 'TASK', prefix: 'TASK-', digitCount: 1, isDefault: true},
  ]);
  await expect(workspace.listMembers()).resolves.toMatchObject({
    items: [{username: demoUsername, role: 'owner'}],
  });
  await expect(workspace.listMembers(undefined, demoUsername)).resolves.toMatchObject({
    items: [{username: demoUsername, role: 'owner'}],
  });
  await expect(workspace.listMembers(undefined, 'Morgan')).resolves.toMatchObject({items: []});
  await expect(workspace.createTaskSeries('OPS')).rejects.toThrow('Custom task series');
  await expect(workspace.renameTaskSeries('demo-default-series', 'Operations')).rejects.toThrow(
    'Renaming task series'
  );
  await expect(workspace.addMember('Morgan', 'editor')).rejects.toThrow('Workspace sharing');
  await expect(workspace.updateMemberRole('Morgan', 'viewer')).rejects.toThrow('Workspace sharing');
  await expect(workspace.removeMember('Morgan')).rejects.toThrow('Workspace sharing');
});

test('persists new tasks, validates versions, and records only effective changes in history', async () => {
  await demoClient.login({username: demoUsername, password});
  await workspace.createTask({title: 'Plan demo deployment', description: ''});
  const [task] = (await workspace.listTasks()).items.slice(-1);

  expect(task).toMatchObject({
    key: 'TASK-5',
    title: 'Plan demo deployment',
    done: false,
    version: 1,
  });
  expect(task.uuid).toEqual(expect.any(String));
  await expect(workspace.getTask(task.uuid)).resolves.toEqual(task);
  await expect(workspace.updateTask(task.uuid, {title: 'Stale title'}, 2)).rejects.toMatchObject({
    status: 412,
    message: 'This task changed since you opened it.',
  });
  await expect(workspace.getTask(task.uuid)).resolves.toEqual(task);

  const updated = await workspace.updateTask(
    task.uuid,
    {title: 'Verify demo deployment', description: 'Check the release logs'},
    1
  );
  expect(updated).toMatchObject({
    title: 'Verify demo deployment',
    description: 'Check the release logs',
    version: 2,
  });
  const completed = await workspace.setTaskCompleted(task.uuid, true);
  expect(completed).toMatchObject({done: true, version: 3});
  await expect(workspace.setTaskCompleted(task.uuid, true)).resolves.toEqual(completed);
  expect((await workspace.listTaskHistory(task.uuid)).items).toEqual([
    {
      version: 3,
      author: demoUsername,
      changedAt: expect.any(String),
      changes: [{field: 'done', before: false, after: true}],
    },
    {
      version: 2,
      author: demoUsername,
      changedAt: expect.any(String),
      changes: [
        {field: 'title', before: task.title, after: updated.title},
        {field: 'description', before: '', after: updated.description},
      ],
    },
    {
      version: 1,
      author: demoUsername,
      changedAt: expect.any(String),
      changes: [],
    },
  ]);
  await expect(workspace.listTaskHistory('TASK-1')).resolves.toMatchObject({items: []});

  await workspace.deleteTask(task.uuid);
  await expect(workspace.getTask(task.uuid)).resolves.toBeNull();
  await expect(workspace.listTaskHistory(task.uuid)).rejects.toThrow('This task no longer exists');
  await workspace.createTask({title: 'Follow-up', description: ''});
  expect((await workspace.listTasks()).items).toContainEqual(
    expect.objectContaining({key: 'TASK-6', title: 'Follow-up'})
  );
});

test('deletes seeded tasks even when the account has no history yet', async () => {
  await demoClient.login({username: demoUsername, password});
  await workspace.deleteTask('TASK-2');

  await expect(workspace.getTask('TASK-2')).resolves.toBeNull();
  expect((await workspace.listTasks()).items).toHaveLength(3);
});

test('reports browser storage failures when reading and saving demo data', async () => {
  localStorage.setItem(accountsKey, 'invalid JSON');
  await expect(demoClient.getSession()).rejects.toThrow('Could not read the demo data');

  localStorage.clear();
  jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Storage quota reached', 'QuotaExceededError');
  });
  await expect(demoClient.register({username: 'Morgan', password})).rejects.toThrow(
    'Could not save your changes to browser storage'
  );
  await expect(demoClient.getSession()).resolves.toBeNull();
});
