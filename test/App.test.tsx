import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {deferred, mockClient, mockWorkspace, resultPage} from './fixtures';
import App from '../src/App';
import {ApiError} from '../src/data/apiFetch';
import type {Task, User} from '../src/data/client';
import {navigate} from '../src/routes';

const user = {username: 'Alice Editor'};
const task: Task = {
  uuid: 'task',
  key: 'TASK-1',
  title: 'Release notes',
  description: '',
  done: false,
  version: 1,
};

function signedInClient(workspace = mockWorkspace()) {
  return mockClient({
    getSession: jest.fn().mockResolvedValue(user),
    listWorkspaces: jest
      .fn()
      .mockResolvedValue([{uuid: 'team', ownerUsername: user.username, role: 'owner'}]),
    workspace: jest.fn().mockReturnValue(workspace),
    login: jest.fn().mockResolvedValue(user),
  });
}

function signInAgain(password: string) {
  fireEvent.change(screen.getByLabelText(/Password$/), {target: {value: password}});
  fireEvent.click(screen.getByRole('button', {name: 'Log in'}));
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
  jest.restoreAllMocks();
});

test('loads the session and sends an anonymous visitor on an unknown path to login', async () => {
  window.history.replaceState(null, '', '/missing');
  const session = deferred<User | null>();
  const client = mockClient({getSession: jest.fn(() => session.promise)});
  render(<App client={client} />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading Task');

  await act(async () => session.resolve(null));
  expect(screen.getByRole('button', {name: 'Log in'})).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
  expect(client.listWorkspaces).not.toHaveBeenCalled();
});

test('retries session failure and registers the account through the API client', async () => {
  window.history.replaceState(null, '', '/register');
  const getSession = jest
    .fn()
    .mockRejectedValueOnce(new Error('Could not load session'))
    .mockResolvedValueOnce(null);
  const client = mockClient({getSession, register: jest.fn().mockResolvedValue(user)});
  render(<App client={client} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load session');

  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  await screen.findByRole('button', {name: 'Register'});
  fireEvent.change(screen.getByRole('textbox', {name: /username/i}), {
    target: {value: user.username},
  });
  fireEvent.change(screen.getByLabelText(/password/i, {selector: 'input'}), {
    target: {value: 'test-password'},
  });
  fireEvent.click(screen.getByRole('button', {name: 'Register'}));

  expect(await screen.findByRole('button', {name: 'Log out'})).toBeInTheDocument();
  expect(client.register).toHaveBeenCalledWith({
    username: user.username,
    password: 'test-password',
  });
  expect(getSession).toHaveBeenCalledTimes(2);
  expect(client.login).not.toHaveBeenCalled();
  await waitFor(() => expect(window.location.pathname).toBe('/app'));
});

test.each(['/login', '/unknown'])(
  'takes a signed-in visitor from %s to the board',
  async (path) => {
    window.history.replaceState(null, '', path);
    const client = mockClient({getSession: jest.fn().mockResolvedValue(user)});
    render(<App client={client} />);
    expect(await screen.findByRole('button', {name: 'Log out'})).toBeInTheDocument();
    expect(window.location.pathname).toBe('/app');
    expect(client.listWorkspaces).toHaveBeenCalled();
  }
);

test('opens an authenticated workspace deep link and recovers from a sign-out error', async () => {
  const path = '/workspaces/team/detail/task';
  window.history.replaceState(null, '', path);
  const pending = deferred<void>();
  const workspace = mockWorkspace();
  const client = mockClient({
    getSession: jest.fn().mockResolvedValue(user),
    listWorkspaces: jest
      .fn()
      .mockResolvedValue([{uuid: 'team', ownerUsername: user.username, role: 'owner'}]),
    workspace: jest.fn().mockReturnValue(workspace),
    logout: jest
      .fn()
      .mockRejectedValueOnce(new Error('Could not sign out'))
      .mockReturnValueOnce(pending.promise),
  });
  render(<App client={client} />);

  expect(await screen.findByRole('heading', {name: 'Task not found'})).toBeInTheDocument();
  expect(client.workspace).toHaveBeenCalledWith('team');
  expect(workspace.getTask).toHaveBeenCalledWith('task');
  expect(window.location.pathname).toBe(path);

  fireEvent.click(screen.getByRole('button', {name: 'Log out'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not sign out');
  fireEvent.click(screen.getByRole('button', {name: 'Log out'}));
  expect(screen.getByRole('button', {name: 'Log out'})).toBeDisabled();
  await act(async () => pending.resolve(undefined));
  expect(await screen.findByRole('button', {name: 'Log in'})).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
});

test('preserves task edits while reauthenticating and lets the user retry the save', async () => {
  const path = '/workspaces/team/edit/task?series=ops';
  window.history.replaceState(null, '', path);
  const changes = {title: 'Publish release notes', description: 'Include upgrade steps.'};
  const updateTask = jest
    .fn()
    .mockRejectedValueOnce(new ApiError(401, 'Unauthorized'))
    .mockResolvedValueOnce({...task, ...changes, version: 2});
  const client = signedInClient(
    mockWorkspace({getTask: jest.fn().mockResolvedValue(task), updateTask})
  );
  client.login
    .mockRejectedValueOnce(new ApiError(401, 'Invalid credentials.'))
    .mockResolvedValueOnce({username: 'Different account'});
  render(<App client={client} />);

  const title = await screen.findByRole('textbox', {name: 'Task name'});
  fireEvent.change(title, {target: {value: changes.title}});
  fireEvent.change(screen.getByRole('textbox', {name: 'Description (Optional)'}), {
    target: {value: changes.description},
  });
  fireEvent.click(screen.getByRole('button', {name: 'Save changes'}));

  expect(await screen.findByRole('heading', {name: 'Your session has expired'})).toBeVisible();
  expect(screen.queryByRole('button', {name: 'Log out'})).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox', {name: 'Task name'})).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', {name: 'Username'})).toHaveValue(user.username);
  expect(screen.getByRole('textbox', {name: 'Username'})).toHaveAttribute('readonly');
  expect(screen.getByLabelText(/Password$/)).toHaveFocus();
  expect(window.location.pathname + window.location.search).toBe(path);

  signInAgain('wrong-password');
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials.');
  signInAgain('other-account-password');
  expect(await screen.findByRole('alert')).toHaveTextContent('Log in to the same account');
  expect(title).not.toBeVisible();

  signInAgain('correct-password');
  expect(await screen.findByRole('button', {name: 'Log out'})).toBeVisible();
  expect(client.login).toHaveBeenLastCalledWith({
    username: user.username,
    password: 'correct-password',
  });
  expect(title).toBeVisible();
  expect(title).toHaveValue(changes.title);
  expect(screen.getByRole('textbox', {name: 'Description (Optional)'})).toHaveValue(
    changes.description
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(window.location.pathname + window.location.search).toBe(path);
  expect(updateTask).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', {name: 'Save changes'}));
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe('/workspaces/team?series=ops')
  );
  expect(updateTask).toHaveBeenCalledTimes(2);
  expect(updateTask).toHaveBeenLastCalledWith(task.uuid, changes, task.version);
});

test('retries a protected read after sign-in when an older request reports 401 late', async () => {
  window.history.replaceState(null, '', '/workspaces/team/detail/task');
  const history = deferred<ReturnType<typeof resultPage>>();
  const listTaskHistory = jest
    .fn()
    .mockReturnValueOnce(history.promise)
    .mockResolvedValueOnce(resultPage([]));
  const client = signedInClient(
    mockWorkspace({
      getTask: jest.fn().mockResolvedValue(task),
      listTaskHistory,
      setTaskCompleted: jest.fn().mockRejectedValueOnce(new ApiError(401, 'Unauthorized')),
    })
  );
  render(<App client={client} />);

  fireEvent.click(await screen.findByRole('checkbox', {name: 'Mark as completed'}));
  await screen.findByRole('heading', {name: 'Your session has expired'});
  signInAgain('correct-password');
  await screen.findByRole('button', {name: 'Log out'});
  await act(async () => history.reject(new ApiError(401, 'Unauthorized')));

  expect(await screen.findByText('No changes recorded yet.')).toBeVisible();
  expect(screen.getByRole('button', {name: 'Log out'})).toBeVisible();
  expect(screen.queryByRole('heading', {name: 'Your session has expired'})).not.toBeInTheDocument();
  expect(listTaskHistory).toHaveBeenCalledTimes(2);
});

test('dismisses the delete confirmation if a pending request expires the session', async () => {
  window.history.replaceState(null, '', '/workspaces/team/detail/task');
  const history = deferred<ReturnType<typeof resultPage>>();
  const workspace = mockWorkspace({
    getTask: jest.fn().mockResolvedValue(task),
    listTaskHistory: jest
      .fn()
      .mockReturnValueOnce(history.promise)
      .mockResolvedValueOnce(resultPage([])),
  });
  render(<App client={signedInClient(workspace)} />);

  fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));
  const dialog = screen.getByRole('dialog', {name: 'Delete this task?'});
  await act(async () => history.reject(new ApiError(401, 'Unauthorized')));
  expect(dialog).not.toBeInTheDocument();
  expect(screen.getByRole('heading', {name: 'Your session has expired'})).toBeVisible();
  expect(screen.getByLabelText(/Password$/)).toHaveFocus();

  signInAgain('correct-password');
  expect(await screen.findByRole('button', {name: 'Delete'})).toBeVisible();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(workspace.deleteTask).not.toHaveBeenCalled();
});

test('skips retrying a page the user left during sign-in and keeps other API errors visible', async () => {
  window.history.replaceState(null, '', '/workspaces/team/detail/task');
  const listTaskHistory = jest.fn().mockRejectedValue(new ApiError(401, 'Unauthorized'));
  const client = signedInClient(
    mockWorkspace({
      getTask: jest.fn().mockResolvedValue(task),
      listTaskHistory,
      listTaskSeries: jest.fn().mockRejectedValue(new ApiError(403, 'Access denied')),
    })
  );
  render(<App client={client} />);

  await screen.findByRole('heading', {name: 'Your session has expired'});
  act(() => navigate('/workspaces/team'));
  signInAgain('correct-password');

  expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  expect(screen.getByRole('button', {name: 'Log out'})).toBeVisible();
  expect(listTaskHistory).toHaveBeenCalledTimes(1);
});

test('asks before calling the sign-out API if an editor has unsaved changes', async () => {
  window.history.replaceState(null, '', '/workspaces/team/edit/task');
  const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  const client = signedInClient(mockWorkspace({getTask: jest.fn().mockResolvedValue(task)}));
  render(<App client={client} />);

  const title = await screen.findByRole('textbox', {name: 'Task name'});
  fireEvent.change(title, {target: {value: 'Keep my draft'}});
  const logout = screen.getByRole('button', {name: 'Log out'});
  fireEvent.click(logout);
  expect(client.logout).not.toHaveBeenCalled();
  expect(title).toHaveValue('Keep my draft');

  fireEvent.click(logout);
  expect(await screen.findByRole('button', {name: 'Log in'})).toBeVisible();
  expect(client.logout).toHaveBeenCalledTimes(1);
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(window.location.pathname).toBe('/login');
});
