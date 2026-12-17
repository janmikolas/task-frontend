import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {deferred, mockWorkspace} from '../fixtures';
import type {WorkspaceMember} from '../../src/data/client';
import {WorkspaceMembersPage} from '../../src/pages/WorkspaceMembersPage';

const owner: WorkspaceMember = {username: 'Alice', role: 'owner'};
const guest: WorkspaceMember = {username: 'Bob', role: 'viewer'};

test('retries failed member loading and shows the owner without role or removal controls', async () => {
  const client = mockWorkspace({
    listMembers: jest
      .fn()
      .mockRejectedValueOnce(new Error('Could not load members'))
      .mockResolvedValue([owner]),
  });
  render(<WorkspaceMembersPage client={client} workspaceUuid="workspace-1" />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading members');
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load members');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  const row = await screen.findByRole('listitem');
  expect(within(row).getByText('Alice')).toBeInTheDocument();
  expect(within(row).getByText('Owner')).toBeInTheDocument();
  expect(within(row).queryByRole('button')).not.toBeInTheDocument();

  fireEvent.change(screen.getByRole('textbox', {name: /registered username/i}), {
    target: {value: owner.username},
  });
  fireEvent.click(screen.getByRole('button', {name: 'Add member'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Alice is already a member');
  expect(screen.queryByRole('link', {name: 'Go to role settings'})).not.toBeInTheDocument();
  expect(client.addMember).not.toHaveBeenCalled();
});

test('validates the username, invites an editor only once and resets the invitation form', async () => {
  const invite = deferred<void>();
  const addMember = jest.fn().mockReturnValue(invite.promise);
  const listMembers = jest
    .fn()
    .mockResolvedValueOnce([owner])
    .mockResolvedValueOnce([owner])
    .mockResolvedValueOnce([owner, {...guest, role: 'editor'}]);
  render(
    <WorkspaceMembersPage
      client={mockWorkspace({listMembers, addMember})}
      workspaceUuid="workspace-1"
    />
  );

  await screen.findByText('Alice');
  const username = screen.getByRole('textbox', {name: /registered username/i});
  const add = screen.getByRole('button', {name: 'Add member'});
  fireEvent.change(username, {target: {value: 'a b'}});
  expect(add).toBeDisabled();
  fireEvent.submit(add.closest('form')!);
  expect(addMember).not.toHaveBeenCalled();

  fireEvent.change(username, {target: {value: ' Bob '}});
  fireEvent.click(screen.getByRole('button', {name: 'Role: Viewer'}));
  fireEvent.click(screen.getByRole('option', {name: 'Editor'}));
  fireEvent.click(add);
  expect(username).toBeDisabled();
  expect(add).toBeDisabled();
  await waitFor(() => expect(addMember).toHaveBeenCalledWith('Bob', 'editor'));

  fireEvent.submit(add.closest('form')!);
  expect(addMember).toHaveBeenCalledTimes(1);
  await act(async () => invite.resolve());

  expect(await screen.findByRole('button', {name: 'Role for Bob: Editor'})).toBeInTheDocument();
  expect(username).toHaveValue('');
  expect(screen.getByRole('button', {name: 'Role: Viewer'})).toBeInTheDocument();
});

test.each([false, true])(
  'explains an existing membership and links to its current role (concurrent invitation: %s)',
  async (concurrent) => {
    const members = [owner, guest];
    const listMembers = jest.fn().mockResolvedValue(members);
    if (concurrent) listMembers.mockResolvedValueOnce([owner]).mockResolvedValueOnce([owner]);
    const client = mockWorkspace({listMembers});
    render(<WorkspaceMembersPage client={client} workspaceUuid="workspace-1" />);

    await screen.findByText('Alice');
    const username = screen.getByRole('textbox', {name: /registered username/i});
    fireEvent.change(username, {target: {value: ' Bob '}});
    fireEvent.click(screen.getByRole('button', {name: 'Role: Viewer'}));
    fireEvent.click(screen.getByRole('option', {name: 'Editor'}));
    fireEvent.click(screen.getByRole('button', {name: 'Add member'}));

    expect(await screen.findByRole('alert')).toHaveTextContent('Bob is already a member');
    expect(username).toHaveValue(' Bob ');
    expect(client.addMember).toHaveBeenCalledTimes(concurrent ? 1 : 0);
    expect(client.updateMemberRole).not.toHaveBeenCalled();
    const currentRole = screen.getByRole('button', {name: 'Role for Bob: Viewer'});
    fireEvent.click(screen.getByRole('link', {name: 'Go to role settings'}));
    expect(currentRole).toHaveFocus();

    fireEvent.change(username, {target: {value: 'Carol'}});
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }
);

test('updates a member role without changing other members and reloads after removal', async () => {
  const otherGuest: WorkspaceMember = {username: 'Chris', role: 'editor'};
  const updateMemberRole = jest.fn().mockResolvedValue(undefined);
  const removeMember = jest.fn().mockResolvedValue(undefined);
  const listMembers = jest
    .fn()
    .mockResolvedValueOnce([owner, guest, otherGuest])
    .mockResolvedValueOnce([owner, otherGuest]);
  render(
    <WorkspaceMembersPage
      client={mockWorkspace({listMembers, updateMemberRole, removeMember})}
      workspaceUuid="workspace-1"
    />
  );

  fireEvent.click(await screen.findByRole('button', {name: 'Role for Bob: Viewer'}));
  fireEvent.click(screen.getByRole('option', {name: 'Editor'}));
  expect(await screen.findByRole('button', {name: 'Role for Bob: Editor'})).toBeInTheDocument();
  expect(updateMemberRole).toHaveBeenCalledWith('Bob', 'editor');
  expect(screen.getByRole('button', {name: 'Role for Chris: Editor'})).toBeInTheDocument();
  expect(listMembers).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', {name: 'Remove Bob'}));
  await waitFor(() => expect(screen.queryByText('Bob')).not.toBeInTheDocument());
  expect(await screen.findByText('Chris')).toBeInTheDocument();
  expect(removeMember).toHaveBeenCalledWith('Bob');
  expect(listMembers).toHaveBeenCalledTimes(2);
});
