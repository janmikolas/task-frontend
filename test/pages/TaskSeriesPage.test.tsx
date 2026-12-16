import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {deferred, mockWorkspace} from '../fixtures';
import type {TaskSeries} from '../../src/data/client';
import {NewTaskSeriesPage} from '../../src/pages/NewTaskSeriesPage';
import {TaskSeriesPage} from '../../src/pages/TaskSeriesPage';

const defaultSeries: TaskSeries = {
  uuid: 'ops',
  name: 'Operations',
  prefix: 'OPS-',
  digitCount: 3,
  isDefault: true,
};
const supportSeries: TaskSeries = {
  uuid: 'support',
  name: 'Support',
  prefix: 'SUP-',
  digitCount: 1,
  isDefault: false,
};

beforeEach(() => {
  window.history.replaceState(null, '', '/current');
});

test('keeps the existing board filter when cancelling a new series', () => {
  render(
    <NewTaskSeriesPage
      client={mockWorkspace()}
      workspaceUuid="workspace-1"
      seriesUuid={defaultSeries.uuid}
      fromManage={false}
    />
  );

  expect(screen.getByRole('link', {name: 'Back to tasks'})).toHaveAttribute(
    'href',
    '/workspaces/workspace-1?series=ops'
  );
  fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
  expect(window.location.pathname + window.location.search).toBe(
    '/workspaces/workspace-1?series=ops'
  );
});

test('validates series values and navigates to the new series when opened from the board', async () => {
  const pending = deferred<TaskSeries>();
  const createTaskSeries = jest.fn().mockReturnValue(pending.promise);
  render(
    <NewTaskSeriesPage
      client={mockWorkspace({createTaskSeries})}
      workspaceUuid="workspace-1"
      fromManage={false}
    />
  );
  const code = screen.getByRole('textbox', {name: /code/i});
  const name = screen.getByRole('textbox', {name: /name \(optional\)/i});
  const add = screen.getByRole('button', {name: 'Add series'});

  expect(name).toHaveAttribute('placeholder', 'OPS');
  fireEvent.change(code, {target: {value: '1OPS'}});
  expect(code).toHaveAccessibleDescription(
    'Start with a letter and use only letters, digits, underscores, or hyphens.'
  );
  expect(add).toBeDisabled();
  fireEvent.submit(add.closest('form')!);
  expect(createTaskSeries).not.toHaveBeenCalled();

  fireEvent.change(code, {target: {value: 'A'.repeat(17)}});
  expect(code).toHaveAccessibleDescription('Use up to 16 characters.');
  expect(add).toBeDisabled();
  fireEvent.change(code, {target: {value: ` ${'A'.repeat(16)} `}});
  expect(code).not.toHaveAttribute('aria-invalid');
  expect(add).toBeEnabled();

  fireEvent.change(code, {target: {value: ' SUP- '}});
  expect(name).toHaveAttribute('placeholder', 'SUP');
  fireEvent.change(name, {target: {value: '💡'.repeat(81)}});
  expect(screen.getByText('Use up to 80 characters.')).toBeInTheDocument();
  expect(add).toBeDisabled();
  fireEvent.change(name, {target: {value: '💡'.repeat(80)}});
  expect(add).toBeEnabled();
  fireEvent.change(name, {target: {value: ' Support '}});
  fireEvent.click(add);
  expect(code).toBeDisabled();
  expect(name).toBeDisabled();
  expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
  expect(createTaskSeries).toHaveBeenCalledWith('SUP-', 'Support');

  await act(async () => pending.resolve(supportSeries));
  expect(window.location.pathname + window.location.search).toBe(
    '/workspaces/workspace-1?series=support'
  );
});

test('reports creation errors and returns to series management after a successful retry', async () => {
  const createTaskSeries = jest
    .fn()
    .mockRejectedValueOnce(new Error('Series code is in use'))
    .mockResolvedValueOnce(supportSeries);
  render(
    <NewTaskSeriesPage
      client={mockWorkspace({createTaskSeries})}
      workspaceUuid="workspace-1"
      seriesUuid={defaultSeries.uuid}
      fromManage
    />
  );

  expect(screen.getByRole('link', {name: 'Back to task series'})).toHaveAttribute(
    'href',
    '/workspaces/workspace-1/task-series?series=ops'
  );
  fireEvent.change(screen.getByRole('textbox', {name: /code/i}), {target: {value: 'SUP'}});
  const add = screen.getByRole('button', {name: 'Add series'});
  fireEvent.click(add);

  expect(await screen.findByRole('alert')).toHaveTextContent('Series code is in use');
  fireEvent.click(add);
  expect(createTaskSeries).toHaveBeenNthCalledWith(2, 'SUP', undefined);
  await waitFor(() =>
    expect(window.location.pathname + window.location.search).toBe(
      '/workspaces/workspace-1/task-series?series=ops'
    )
  );
});

test('loads series, recovers from a request error and lets an owner rename a series', async () => {
  const renamedSeries = {...supportSeries, name: 'Help desk'};
  const rename = deferred<TaskSeries>();
  const renameTaskSeries = jest.fn().mockReturnValue(rename.promise);
  const listTaskSeries = jest
    .fn()
    .mockRejectedValueOnce(new Error('Could not load series'))
    .mockResolvedValueOnce([defaultSeries, supportSeries])
    .mockResolvedValueOnce([defaultSeries, renamedSeries]);

  render(
    <TaskSeriesPage
      client={mockWorkspace({listTaskSeries, renameTaskSeries})}
      workspaceUuid="workspace-1"
      seriesUuid={supportSeries.uuid}
    />
  );

  expect(screen.getByRole('status')).toHaveTextContent('Loading task series');
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load series');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(await screen.findByText('OPS-001 · Default')).toBeInTheDocument();
  expect(screen.getByText('SUP-1')).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Add task series'})).toHaveAttribute(
    'href',
    '/workspaces/workspace-1/task-series/new?series=support&from=manage'
  );

  fireEvent.click(screen.getByRole('button', {name: 'Rename Operations'}));
  fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
  expect(screen.getByRole('button', {name: 'Rename Operations'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: 'Rename Support'}));
  const name = screen.getByRole('textbox', {name: /name/i});
  const save = screen.getByRole('button', {name: 'Save name'});
  expect(save).toBeDisabled();
  fireEvent.change(name, {target: {value: '   '}});
  fireEvent.submit(save.closest('form')!);
  expect(renameTaskSeries).not.toHaveBeenCalled();
  fireEvent.change(name, {target: {value: 'Z'.repeat(81)}});
  expect(screen.getByText('Use up to 80 characters.')).toBeInTheDocument();
  expect(save).toBeDisabled();

  fireEvent.change(name, {target: {value: ' Help desk '}});
  expect(save).toBeEnabled();
  fireEvent.click(save);
  expect(renameTaskSeries).toHaveBeenCalledWith('support', 'Help desk');
  expect(name).toBeDisabled();
  expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();

  await act(async () => rename.resolve(renamedSeries));
  expect(await screen.findByRole('button', {name: 'Rename Help desk'})).toBeInTheDocument();
  expect(listTaskSeries).toHaveBeenCalledTimes(3);
});
