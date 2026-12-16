import {act, fireEvent, render, screen} from '@testing-library/react';
import type {Credentials, User} from '../../src/data/client';
import {AuthPage} from '../../src/pages/AuthPage';
import {deferred} from '../fixtures';

function fillCredentials(username: string, password: string) {
  fireEvent.change(screen.getByRole('textbox', {name: 'Username'}), {target: {value: username}});
  fireEvent.change(screen.getByLabelText(/Password/), {target: {value: password}});
}

test('validates missing credentials, trims the username and signs in', async () => {
  const user = {username: 'Ada'};
  const pending = deferred<User>();
  const submit = jest.fn<Promise<User>, [Credentials]>().mockReturnValue(pending.promise);
  const onAuthenticated = jest.fn();
  render(
    <AuthPage
      mode="login"
      demoUsername="demo-account"
      submit={submit}
      onAuthenticated={onAuthenticated}
    />
  );

  expect(screen.getByRole('heading', {name: 'It’s good to have you back!'})).toBeVisible();
  expect(screen.getByText(/Demo mode/)).toHaveTextContent('demo-account');
  expect(screen.getByRole('link', {name: 'Register'})).toHaveAttribute('href', '/register');
  const username = screen.getByRole('textbox', {name: 'Username'});
  const password = screen.getByLabelText(/Password/);
  expect(username).toHaveAttribute('autocomplete', 'username');
  expect(password).toHaveAttribute('autocomplete', 'current-password');
  expect(password).toHaveAttribute('type', 'password');

  fireEvent.click(screen.getByRole('button', {name: 'Show password'}));
  expect(password).toHaveAttribute('type', 'text');
  fireEvent.click(screen.getByRole('button', {name: 'Hide password'}));
  expect(password).toHaveAttribute('type', 'password');

  fireEvent.click(screen.getByRole('button', {name: 'Log in'}));
  expect(username).toHaveAccessibleDescription('The field is mandatory');
  expect(password).toHaveAccessibleDescription('The field is mandatory');
  expect(submit).not.toHaveBeenCalled();

  fillCredentials('  Ada  ', '');
  fireEvent.click(screen.getByRole('button', {name: 'Log in'}));
  expect(username).not.toHaveAccessibleDescription();
  expect(password).toHaveAccessibleDescription('The field is mandatory');
  expect(submit).not.toHaveBeenCalled();

  fillCredentials('  Ada  ', 'secret');
  fireEvent.click(screen.getByRole('button', {name: 'Log in'}));
  expect(screen.getByRole('button', {name: 'Logging in…'})).toBeDisabled();
  expect(username).toBeDisabled();
  expect(password).toBeDisabled();
  expect(username.closest('form')).toHaveAttribute('aria-busy', 'true');
  expect(submit).toHaveBeenCalledWith({username: 'Ada', password: 'secret'});
  await act(async () => pending.resolve(user));
  expect(onAuthenticated).toHaveBeenCalledWith(user);
});

test('shows registration controls, reports API failures and accepts a retry', async () => {
  const user = {username: 'new-user'};
  const submit = jest
    .fn<Promise<User>, [Credentials]>()
    .mockRejectedValueOnce(new Error('Username is already taken.'))
    .mockResolvedValueOnce(user);
  const onAuthenticated = jest.fn();
  const {rerender} = render(
    <AuthPage
      mode="register"
      demoUsername="demo"
      submit={submit}
      onAuthenticated={onAuthenticated}
    />
  );
  expect(screen.getByRole('heading', {name: 'Create your account!'})).toBeVisible();
  expect(screen.getByText(/Pick a username and use any made-up password/)).toBeVisible();
  expect(screen.getByRole('link', {name: 'Log in'})).toHaveAttribute('href', '/login');
  expect(screen.getByLabelText(/Password/)).toHaveAttribute('autocomplete', 'new-password');
  rerender(<AuthPage mode="register" submit={submit} onAuthenticated={onAuthenticated} />);
  expect(screen.queryByText(/Demo mode/)).not.toBeInTheDocument();

  fillCredentials('duplicate', 'secret');
  fireEvent.click(screen.getByRole('button', {name: 'Register'}));
  expect(screen.getByRole('button', {name: 'Registering…'})).toBeDisabled();
  expect(await screen.findByRole('alert')).toHaveTextContent('Username is already taken.');
  expect(onAuthenticated).not.toHaveBeenCalled();

  fillCredentials('new-user', 'secret');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', {name: 'Register'}));
  });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(onAuthenticated).toHaveBeenCalledWith(user);
});
