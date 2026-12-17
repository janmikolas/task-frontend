import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {deferred, mockWorkspace, resultPage} from '../fixtures';
import type {WorkspaceMember} from '../../src/data/client';
import {WorkspaceMembersPage} from '../../src/pages/WorkspaceMembersPage';

const owner: WorkspaceMember = {username: 'Alice', role: 'owner'};
const guest: WorkspaceMember = {username: 'Bob', role: 'viewer'};

test('retries failed member loading and shows the owner without role or removal controls', async () => {
  const client = mockWorkspace({
    listMembers: jest
      .fn()
      .mockRejectedValueOnce(new Error('Could not load members'))
      .mockResolvedValue(resultPage([owner])),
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
    .mockResolvedValueOnce(resultPage([owner]))
    .mockResolvedValueOnce(resultPage([]))
    .mockResolvedValueOnce(resultPage([{...guest, role: 'editor'}]))
    .mockResolvedValueOnce(resultPage([owner, {...guest, role: 'editor'}]));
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
  expect(screen.getByRole('status')).toHaveTextContent('Bob was added to this workspace.');
});

test.each([false, true])(
  'explains an existing membership and links to its current role (concurrent invitation: %s)',
  async (concurrent) => {
    const listMembers = jest.fn().mockResolvedValueOnce(resultPage([owner, guest]));
    if (concurrent) listMembers.mockResolvedValueOnce(resultPage([]));
    listMembers.mockResolvedValue(resultPage([guest]));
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
    .mockResolvedValueOnce(resultPage([owner, guest, otherGuest]))
    .mockResolvedValueOnce(resultPage([owner, otherGuest]));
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

test('links to member pages and finds an existing account outside the current page', async () => {
  const listMembers = jest
    .fn()
    .mockResolvedValueOnce(resultPage([owner], false, true))
    .mockResolvedValueOnce(resultPage([guest]));
  const client = mockWorkspace({listMembers});
  render(<WorkspaceMembersPage client={client} workspaceUuid="workspace-1" seriesUuid="ops" />);

  const next = await screen.findByRole('link', {name: 'Next'});
  expect(next).toHaveAttribute('href', '/workspaces/workspace-1/members?series=ops&page=2');
  fireEvent.change(screen.getByRole('textbox', {name: /registered username/i}), {
    target: {value: guest.username},
  });
  fireEvent.click(screen.getByRole('button', {name: 'Add member'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Bob is already a member');
  const roleSettings = screen.getByRole('link', {name: 'Go to role settings'});
  expect(roleSettings).toHaveAttribute(
    'href',
    '/workspaces/workspace-1/members?series=ops&username=Bob'
  );
  fireEvent.click(roleSettings);
  expect(window.location.search).toBe('?series=ops&username=Bob');
  window.history.replaceState(null, '', '/');
  expect(listMembers).toHaveBeenLastCalledWith(undefined, 'Bob');
  expect(client.addMember).not.toHaveBeenCalled();
});

test('focuses the role on a member-specific link and gives a way back to the full list', async () => {
  const client = mockWorkspace({listMembers: jest.fn().mockResolvedValue(resultPage([guest]))});
  render(<WorkspaceMembersPage client={client} workspaceUuid="workspace-1" memberUsername="Bob" />);

  expect(await screen.findByRole('button', {name: 'Role for Bob: Viewer'})).toHaveFocus();
  expect(screen.getByRole('link', {name: 'All members'})).toHaveAttribute(
    'href',
    '/workspaces/workspace-1/members'
  );
});

test('offers the previous page when a later member page is empty', async () => {
  const client = mockWorkspace({listMembers: jest.fn().mockResolvedValue(resultPage([], true))});
  render(<WorkspaceMembersPage client={client} workspaceUuid="workspace-1" pageNumber={2} />);

  expect(await screen.findByText('There are no members on this page.')).toBeVisible();
  expect(client.listMembers).toHaveBeenCalledWith(2, undefined);
  expect(screen.getByRole('link', {name: 'Previous'})).toHaveAttribute(
    'href',
    '/workspaces/workspace-1/members'
  );
});
