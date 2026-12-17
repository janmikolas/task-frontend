import {fireEvent, render, screen} from '@testing-library/react';
import {mockWorkspace, resultPage} from '../fixtures';
import type {TaskRevision} from '../../src/data/client';
import {TaskHistory} from '../../src/tasks/TaskHistory';

const changedAt = '2026-03-10T12:15:00Z';
const revisions: TaskRevision[] = [
  {
    author: 'Amelia',
    changedAt,
    version: 4,
    changes: [
      {field: 'title', before: 'Old name', after: 'New name'},
      {field: 'description', before: '', after: 'Added instructions'},
      {field: 'done', before: true, after: false},
    ],
  },
  {
    author: 'Sam',
    changedAt,
    version: 3,
    changes: [
      {field: 'description', before: 'Old instructions', after: ''},
      {field: 'done', before: false, after: true},
    ],
  },
  {author: 'Lily', changedAt, version: 1, changes: []},
];

test('loads task revisions and retries a failure', async () => {
  const listTaskHistory = jest
    .fn()
    .mockRejectedValueOnce(new Error('History could not be loaded'))
    .mockResolvedValueOnce(resultPage([]));
  render(
    <TaskHistory client={mockWorkspace({listTaskHistory})} taskUuid="review" workspaceUuid="team" />
  );

  expect(screen.getByRole('status')).toHaveTextContent('Loading change history…');
  expect(await screen.findByRole('alert')).toHaveTextContent('History could not be loaded');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(await screen.findByText('No changes recorded yet.')).toBeInTheDocument();
  expect(listTaskHistory.mock.calls).toEqual([
    ['review', undefined],
    ['review', undefined],
  ]);
});

test('shows authors and dates, creation, and every changed field', async () => {
  const listTaskHistory = jest.fn().mockResolvedValue(resultPage(revisions, false, true));
  const {container} = render(
    <TaskHistory client={mockWorkspace({listTaskHistory})} taskUuid="review" workspaceUuid="team" />
  );

  expect(await screen.findByText('Amelia')).toBeInTheDocument();
  expect(screen.getByText('Sam')).toBeInTheDocument();
  expect(screen.getByText('Lily')).toBeInTheDocument();
  expect(container.querySelector('time')).toHaveAttribute('datetime', changedAt);
  expect(screen.getByText('Created task')).toBeInTheDocument();
  expect(screen.getByText('Marked as incomplete')).toBeInTheDocument();
  expect(screen.getByText('Marked as completed')).toBeInTheDocument();
  expect(screen.getByText('Old name').parentElement).toHaveTextContent(
    'Name changed from Old name to New name'
  );

  const details = screen.getAllByText('Description changed');
  fireEvent.click(details[0]);
  fireEvent.click(details[1]);
  expect(screen.getAllByText('No description.')).toHaveLength(2);
  expect(screen.getByText('Old instructions')).toBeInTheDocument();
  expect(screen.getByText('Added instructions')).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Next'})).toHaveAttribute(
    'href',
    '/workspaces/team/detail/review?page=2'
  );
});

test('keeps the previous history page available when a later page is empty', async () => {
  const client = mockWorkspace({
    listTaskHistory: jest.fn().mockResolvedValue(resultPage([], true)),
  });
  render(<TaskHistory client={client} taskUuid="review" workspaceUuid="team" pageNumber={3} />);

  expect(await screen.findByText('There are no changes on this page.')).toBeVisible();
  expect(client.listTaskHistory).toHaveBeenCalledWith('review', 3);
  expect(screen.getByRole('link', {name: 'Previous'})).toHaveAttribute(
    'href',
    '/workspaces/team/detail/review?page=2'
  );
  expect(screen.queryByRole('link', {name: 'Next'})).not.toBeInTheDocument();
});
