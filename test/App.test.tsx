import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {deferred, mockClient, mockWorkspace} from './fixtures';
import App from '../src/App';
import type {User} from '../src/data/client';

const user = {username: 'Alice Editor'};

afterEach(() => {
  window.history.replaceState(null, '', '/');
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
