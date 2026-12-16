import {fireEvent, render, screen} from '@testing-library/react';
import {completedTask, openTask} from '../taskRecords';
import {TaskRow} from '../../src/tasks/TaskRow';

const rowProps = {
  workspaceUuid: 'workspace',
  seriesUuid: 'operations',
  canManage: true,
  disabled: false,
};

test('opens quick actions on click and supports toggling a task using its checkbox', () => {
  const onMenuChange = jest.fn();
  const onToggle = jest.fn();
  render(
    <ul>
      <TaskRow
        {...rowProps}
        task={openTask}
        menuOpen={false}
        onMenuChange={onMenuChange}
        onToggle={onToggle}
        onDelete={jest.fn()}
      />
    </ul>
  );
  const trigger = screen.getByRole('button', {name: 'More actions for Review checklist'});
  const taskLink = screen.getByRole('link', {name: /Review checklist/});

  expect(taskLink).toHaveAttribute('href', '/workspaces/workspace/detail/review?series=operations');
  expect(taskLink).toHaveTextContent(openTask.description);
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.keyDown(trigger, {key: 'Escape'});
  fireEvent.blur(trigger, {relatedTarget: taskLink});
  expect(onMenuChange).not.toHaveBeenCalled();

  fireEvent.click(trigger);
  expect(onMenuChange).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole('checkbox', {name: 'Completed: Review checklist'}));
  expect(onToggle).toHaveBeenCalledWith(true);
});

test('keeps focus inside quick actions until Escape or an outside interaction', () => {
  const onMenuChange = jest.fn();
  const onToggle = jest.fn();
  const onDelete = jest.fn();
  render(
    <ul>
      <TaskRow
        {...rowProps}
        task={completedTask}
        menuOpen
        onMenuChange={onMenuChange}
        onToggle={onToggle}
        onDelete={onDelete}
      />
    </ul>
  );
  const trigger = screen.getByRole('button', {name: 'More actions for Publish checklist'});
  const edit = screen.getByRole('link', {name: 'Edit'});
  const remove = screen.getByRole('button', {name: 'Delete'});
  const reopen = screen.getByRole('button', {name: 'Mark as incomplete'});

  expect(trigger).toHaveAttribute('aria-controls', reopen.parentElement?.id);
  expect(edit).toHaveAttribute('href', '/workspaces/workspace/edit/publish?series=operations');
  expect(screen.getByRole('listitem')).toHaveClass('task-row--done');
  fireEvent.pointerDown(remove);
  fireEvent.blur(reopen, {relatedTarget: remove});
  fireEvent.keyDown(remove, {key: 'Tab'});
  expect(onMenuChange).not.toHaveBeenCalled();

  fireEvent.keyDown(remove, {key: 'Escape'});
  expect(trigger).toHaveFocus();
  fireEvent.blur(trigger, {relatedTarget: document.body});
  fireEvent.pointerDown(document.body);
  fireEvent.click(trigger);
  expect(onMenuChange.mock.calls).toEqual([[false], [false], [false], [false]]);
  fireEvent.click(reopen);
  fireEvent.click(remove);
  expect(onToggle).toHaveBeenCalledWith(false);
  expect(onDelete).toHaveBeenCalledTimes(1);
});

test('renders a completed task as read-only for a viewer', () => {
  render(
    <ul>
      <TaskRow
        {...rowProps}
        task={completedTask}
        canManage={false}
        menuOpen={false}
        onMenuChange={jest.fn()}
        onToggle={jest.fn()}
        onDelete={jest.fn()}
      />
    </ul>
  );
  const checkbox = screen.getByRole('checkbox', {name: 'Completed: Publish checklist'});
  expect(checkbox).toBeChecked();
  expect(checkbox).toBeDisabled();
  expect(screen.queryByRole('button', {name: 'More actions for Publish checklist'})).toBeNull();
});
