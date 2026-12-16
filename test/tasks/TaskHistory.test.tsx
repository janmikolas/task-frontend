import {fireEvent, render, screen} from '@testing-library/react';
import {mockWorkspace} from '../fixtures';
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
    .mockResolvedValueOnce([]);
  render(<TaskHistory client={mockWorkspace({listTaskHistory})} taskUuid="review" />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading change history…');
  expect(await screen.findByRole('alert')).toHaveTextContent('History could not be loaded');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(await screen.findByText('No changes recorded yet.')).toBeInTheDocument();
  expect(listTaskHistory.mock.calls).toEqual([['review'], ['review']]);
});

test('shows authors and dates, creation, and every changed field', async () => {
  const listTaskHistory = jest.fn().mockResolvedValue(revisions);
  const {container} = render(
    <TaskHistory client={mockWorkspace({listTaskHistory})} taskUuid="review" />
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
});
