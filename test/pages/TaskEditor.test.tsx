import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {deferred, mockWorkspace} from '../fixtures';
import {defaultSeries, openTask, operationsSeries} from '../taskRecords';
import {ApiError} from '../../src/data/apiFetch';
import type {Task} from '../../src/data/client';
import {NewTaskPage, TaskEditor} from '../../src/pages/TaskEditor';

const workspaceUuid = 'workspace';

function taskName() {
  return screen.getByRole('textbox', {name: 'Task name'});
}

function description() {
  return screen.getByRole('textbox', {name: 'Description (Optional)'});
}

function saveButton() {
  return screen.getByRole('button', {name: 'Save changes'});
}

beforeEach(() => {
  window.history.replaceState(null, '', '/current');
});

afterEach(() => jest.restoreAllMocks());

test('keeps unsaved edits when the user declines to go back to tasks', () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  render(<TaskEditor task={openTask} client={mockWorkspace()} workspaceUuid={workspaceUuid} />);

  fireEvent.change(taskName(), {target: {value: 'Keep my draft'}});
  fireEvent.click(screen.getByRole('link', {name: 'Back to tasks'}));

  expect(confirm).toHaveBeenCalledWith('You have unsaved changes. Leave without saving?');
  expect(window.location.pathname).toBe('/current');
  expect(taskName()).toHaveValue('Keep my draft');
  expect(fireEvent(window, new Event('beforeunload', {cancelable: true}))).toBe(false);

  fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));
  expect(fireEvent(window, new Event('beforeunload', {cancelable: true}))).toBe(true);
  fireEvent.click(screen.getByRole('link', {name: 'Back to tasks'}));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(window.location.pathname).toBe('/workspaces/workspace');
});

test('asks before leaving a new task after only the series selection changed', () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  render(
    <TaskEditor
      client={mockWorkspace()}
      workspaceUuid={workspaceUuid}
      series={[defaultSeries, operationsSeries]}
    />
  );

  const picker = screen.getByRole('combobox', {name: 'Task series'});
  fireEvent.change(picker, {target: {value: operationsSeries.uuid}});
  const cancel = screen.getByRole('link', {name: 'Cancel'});
  fireEvent.click(cancel);
  expect(window.location.pathname).toBe('/current');
  expect(picker).toHaveValue(operationsSeries.uuid);

  fireEvent.click(cancel);
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(window.location.pathname).toBe('/workspaces/workspace');
});

test('shows loading and retries a failed task series request', async () => {
  const listTaskSeries = jest
    .fn()
    .mockRejectedValueOnce(new Error('Cannot load task series'))
    .mockResolvedValueOnce([defaultSeries, operationsSeries]);
  render(<NewTaskPage client={mockWorkspace({listTaskSeries})} workspaceUuid={workspaceUuid} />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading task series…');
  expect(await screen.findByRole('alert')).toHaveTextContent('Cannot load task series');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(await screen.findByRole('combobox', {name: 'Task series'})).toHaveValue('default');
  expect(screen.getByRole('option', {name: 'Inbox (IN-) (default)'})).toBeInTheDocument();
  expect(listTaskSeries).toHaveBeenCalledTimes(2);
});

test('creates a normalized task in the selected series and returns to that series', async () => {
  const pending = deferred<void>();
  const createTask = jest.fn().mockReturnValue(pending.promise);
  render(
    <TaskEditor
      client={mockWorkspace({createTask})}
      workspaceUuid={workspaceUuid}
      returnSeriesUuid={operationsSeries.uuid}
      series={[defaultSeries, operationsSeries]}
    />
  );

  const picker = screen.getByRole('combobox', {name: 'Task series'});
  const create = screen.getByRole('button', {name: 'Create task'});
  expect(picker).toHaveValue(operationsSeries.uuid);
  expect(screen.getByRole('link', {name: 'Cancel'})).toHaveAttribute(
    'href',
    '/workspaces/workspace?series=operations'
  );
  expect(create).toBeDisabled();
  fireEvent.submit(create.closest('form')!);
  expect(createTask).not.toHaveBeenCalled();
  fireEvent.blur(taskName());
  expect(taskName()).toHaveAccessibleDescription('The field is mandatory');

  fireEvent.change(taskName(), {target: {value: '  Read notes  '}});
  fireEvent.change(description(), {target: {value: '  Review page 3  '}});
  fireEvent.change(picker, {target: {value: defaultSeries.uuid}});
  expect(taskName()).not.toHaveAttribute('aria-invalid');
  fireEvent.click(create);

  expect(createTask).toHaveBeenCalledWith(
    {title: 'Read notes', description: 'Review page 3'},
    defaultSeries.uuid
  );
  expect(screen.getByRole('button', {name: 'Saving…'})).toBeDisabled();
  expect(taskName()).toBeDisabled();
  expect(description()).toBeDisabled();
  expect(picker).toBeDisabled();
  await act(async () => pending.resolve(undefined));
  expect(window.location.pathname + window.location.search).toBe(
    '/workspaces/workspace?series=default'
  );
});

test('creates a task before a series has been selected and returns to all tasks', async () => {
  const createTask = jest.fn().mockResolvedValue(undefined);
  render(<TaskEditor client={mockWorkspace({createTask})} workspaceUuid={workspaceUuid} />);

  expect(screen.queryByRole('combobox', {name: 'Task series'})).not.toBeInTheDocument();
  fireEvent.change(taskName(), {target: {value: 'Write notes'}});
  fireEvent.click(screen.getByRole('button', {name: 'Create task'}));

  await waitFor(() => expect(window.location.pathname).toBe('/workspaces/workspace'));
  expect(window.location.search).toBe('');
  expect(createTask).toHaveBeenCalledWith({title: 'Write notes', description: ''}, undefined);
});

test('shows length errors and saves values at the limits after trimming', async () => {
  const createTask = jest.fn().mockResolvedValue(undefined);
  const title = '💡'.repeat(200);
  const notes = 'ě'.repeat(10_000);
  render(<TaskEditor client={mockWorkspace({createTask})} workspaceUuid={workspaceUuid} />);

  const create = screen.getByRole('button', {name: 'Create task'});
  fireEvent.change(taskName(), {target: {value: `${title}💡`}});
  expect(taskName()).toHaveAccessibleDescription('Use up to 200 characters.');
  expect(create).toBeDisabled();
  fireEvent.change(taskName(), {target: {value: ` ${title} `}});
  expect(taskName()).not.toHaveAttribute('aria-invalid');
  expect(create).toBeEnabled();

  fireEvent.change(description(), {target: {value: `${notes}ě`}});
  expect(description()).toHaveAccessibleDescription('Use up to 10000 characters.');
  expect(create).toBeDisabled();
  fireEvent.submit(create.closest('form')!);
  expect(createTask).not.toHaveBeenCalled();

  fireEvent.change(description(), {target: {value: `\n${notes}\n`}});
  expect(description()).not.toHaveAttribute('aria-invalid');
  fireEvent.click(create);
  expect(createTask).toHaveBeenCalledWith({title, description: notes}, undefined);
  await waitFor(() => expect(window.location.pathname).toBe('/workspaces/workspace'));
});

test('saves edits to older tasks with an unchanged title over the limit', async () => {
  const task = {...openTask, title: 'a'.repeat(201)};
  const updateTask = jest.fn().mockResolvedValue({...task, description: 'Revised notes'});
  render(
    <TaskEditor task={task} client={mockWorkspace({updateTask})} workspaceUuid={workspaceUuid} />
  );

  expect(saveButton()).toBeDisabled();
  fireEvent.change(taskName(), {target: {value: `${task.title}b`}});
  expect(saveButton()).toBeDisabled();
  fireEvent.change(taskName(), {target: {value: task.title}});
  fireEvent.change(description(), {target: {value: 'Revised notes'}});
  fireEvent.click(saveButton());
  expect(updateTask).toHaveBeenCalledWith(task.uuid, {description: 'Revised notes'}, task.version);
  await waitFor(() => expect(window.location.pathname).toBe('/workspaces/workspace'));
});

test('discards unsaved edits and clears the previous save and validation errors', async () => {
  const pending = deferred<Task>();
  const updateTask = jest.fn().mockReturnValue(pending.promise);
  render(
    <TaskEditor
      task={openTask}
      client={mockWorkspace({updateTask})}
      workspaceUuid={workspaceUuid}
    />
  );

  const discard = screen.getByRole('button', {name: 'Discard changes'});
  expect(saveButton()).toBeDisabled();
  expect(discard).toBeDisabled();
  fireEvent.change(description(), {target: {value: 'Updated notes'}});
  fireEvent.click(saveButton());
  expect(updateTask).toHaveBeenCalledWith(openTask.uuid, {description: 'Updated notes'}, 1);
  expect(discard).toBeDisabled();
  await act(async () => pending.reject(new Error('Save unavailable')));
  expect(screen.getByRole('alert')).toHaveTextContent('Save unavailable');
  fireEvent.change(taskName(), {target: {value: ''}});
  fireEvent.blur(taskName());
  expect(taskName()).toHaveAccessibleDescription('The field is mandatory');
  fireEvent.click(discard);

  expect(taskName()).toHaveValue(openTask.title);
  expect(description()).toHaveValue(openTask.description);
  expect(taskName()).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(saveButton()).toBeDisabled();
});

test.each([
  {choice: 'Use saved values', keepChanges: false, latestDescription: ''},
  {choice: 'Keep my changes', keepChanges: true, latestDescription: 'Updated on the board'},
])(
  'reviews a conflict and can choose to $choice',
  async ({choice, keepChanges, latestDescription}) => {
    const latest = {
      ...openTask,
      title: 'Edited remotely',
      description: latestDescription,
      version: 2,
    };
    const getTask = jest.fn().mockResolvedValue(latest);
    const updateTask = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(412, 'Task version changed'))
      .mockResolvedValueOnce({...latest, title: 'My draft', version: 3});
    render(
      <TaskEditor
        task={openTask}
        client={mockWorkspace({getTask, updateTask})}
        workspaceUuid={workspaceUuid}
      />
    );

    fireEvent.change(taskName(), {target: {value: 'My draft'}});
    fireEvent.click(saveButton());

    const conflict = await screen.findByRole('region', {
      name: 'A newer version of this task was saved',
    });
    expect(conflict).toHaveFocus();
    expect(within(conflict).getByText(latestDescription || 'No description.')).toBeInTheDocument();
    expect(within(conflict).getByText(latest.title)).toBeInTheDocument();
    expect(taskName()).toHaveValue('My draft');
    expect(screen.getByRole('button', {name: 'Discard changes'})).toBeDisabled();
    expect(saveButton()).toBeDisabled();
    fireEvent.submit(saveButton().closest('form')!);
    expect(updateTask).toHaveBeenCalledTimes(1);
    fireEvent.click(within(conflict).getByRole('button', {name: choice}));

    expect(conflict).not.toBeInTheDocument();
    expect(description()).toHaveValue(latestDescription);
    expect(taskName()).toHaveValue(keepChanges ? 'My draft' : latest.title);
    if (keepChanges) {
      fireEvent.click(saveButton());
      await waitFor(() => expect(window.location.pathname).toBe('/workspaces/workspace'));
      expect(updateTask).toHaveBeenLastCalledWith(
        openTask.uuid,
        {title: 'My draft'},
        latest.version
      );
    } else {
      expect(saveButton()).toBeDisabled();
    }
  }
);
