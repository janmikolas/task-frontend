import {fireEvent, render, screen, within} from '@testing-library/react';
import {Button, ButtonLink} from '../../src/components/Button';
import {Card} from '../../src/components/Card';
import {Checkbox} from '../../src/components/Checkbox';
import {ErrorNotice, Loading} from '../../src/components/Feedback';
import {Field} from '../../src/components/Field';
import {Header} from '../../src/components/Header';
import {TaskHeading} from '../../src/components/TaskHeading';

test('gives buttons a safe default type and applies appearance to links', () => {
  const submit = jest.fn((event) => event.preventDefault());
  const action = jest.fn();
  render(
    <Card>
      <h2>Actions</h2>
      <form onSubmit={submit}>
        <Button onClick={action}>Preview</Button>
        <Button type="submit" variant="danger">
          Delete
        </Button>
      </form>
      <ButtonLink href="/app" variant="secondary" fullWidth>
        Back
      </ButtonLink>
    </Card>
  );
  const heading = screen.getByRole('heading', {name: 'Actions'});
  expect(heading.parentElement).toHaveClass('bg-surface', 'shadow-card');

  const preview = screen.getByRole('button', {name: 'Preview'});
  expect(preview).toHaveClass('bg-brand', 'text-inverse');
  expect(preview).toHaveAttribute('type', 'button');
  fireEvent.click(preview);
  expect(action).toHaveBeenCalledTimes(1);
  expect(submit).not.toHaveBeenCalled();

  const remove = screen.getByRole('button', {name: 'Delete'});
  expect(remove).toHaveClass('bg-canvas', 'text-danger');
  fireEvent.click(remove);
  expect(submit).toHaveBeenCalledTimes(1);
  const back = screen.getByRole('link', {name: 'Back'});
  expect(back).toHaveAttribute('href', '/app');
  expect(back).toHaveClass('bg-canvas', 'w-full');
});

test('reports checkbox changes and supports accessible names for icon-only controls', () => {
  const onChange = jest.fn();
  const {rerender} = render(
    <Checkbox checked={false} onChange={onChange}>
      Complete task
    </Checkbox>
  );
  const checkbox = screen.getByRole('checkbox', {name: 'Complete task'});
  expect(checkbox).not.toBeChecked();
  fireEvent.click(checkbox);
  expect(onChange).toHaveBeenLastCalledWith(true);

  rerender(<Checkbox checked onChange={onChange} label="Task completed" disabled />);
  const completed = screen.getByRole('checkbox', {name: 'Task completed'});
  expect(completed).toBeChecked();
  expect(completed).toBeDisabled();
});

test('links field labels and validation messages to the right controls', () => {
  render(
    <>
      <Field label="Task name" required error="Enter a task name">
        {(control) => <input {...control} />}
      </Field>
      <Field label="Notes">{(control) => <textarea {...control} />}</Field>
    </>
  );
  const name = screen.getByRole('textbox', {name: 'Task name'});
  const notes = screen.getByRole('textbox', {name: 'Notes'});
  expect(name).toBeRequired();
  expect(name).toBeInvalid();
  expect(name).toHaveAccessibleDescription('Enter a task name');
  expect(notes).not.toBeRequired();
  expect(notes).toBeValid();
  expect(notes).not.toHaveAccessibleDescription();
});

test('exposes loading and actionable errors to assistive technology', () => {
  const retry = jest.fn();
  const {rerender} = render(
    <>
      <Loading>Loading tasks</Loading>
      <ErrorNotice error={null} />
    </>
  );
  expect(screen.getByRole('status')).toHaveTextContent('Loading tasks');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  rerender(<ErrorNotice error={new Error('Server unavailable')} retry={retry} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Server unavailable');
  fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
  expect(retry).toHaveBeenCalledTimes(1);

  rerender(<ErrorNotice error={{reason: 'unknown'}} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Please try again.');
  expect(screen.queryByRole('button', {name: 'Try again'})).not.toBeInTheDocument();
});

test('shows the signed-in user and disables logout while it is in progress', () => {
  const user = {username: 'ada lovelace'};
  const onLogout = jest.fn();
  const {rerender} = render(<Header user={user} onLogout={onLogout} pending={false} />);
  const home = screen.getByRole('link', {name: 'Task home'});
  expect(home).toHaveAttribute('href', '/app');
  expect(within(home).getByRole('img', {name: 'Task'})).toBeInTheDocument();
  expect(screen.getByText('ada lovelace')).toBeVisible();
  expect(screen.getByText('AL')).toHaveAttribute('aria-hidden', 'true');
  fireEvent.click(screen.getByRole('button', {name: 'Log out'}));
  expect(onLogout).toHaveBeenCalledTimes(1);

  rerender(<Header user={user} onLogout={onLogout} pending />);
  expect(screen.getByRole('button', {name: 'Log out'})).toBeDisabled();
});

test('keeps task context in the default back link and accepts an explicit destination', () => {
  const {rerender} = render(
    <TaskHeading title="Review notes" taskKey="TASK-1" workspaceUuid="one" seriesUuid="notes" />
  );
  expect(screen.getByRole('heading', {name: 'Review notes'})).toBeVisible();
  expect(screen.getByText('TASK-1')).toBeVisible();
  const back = screen.getByRole('link', {name: 'Back to tasks'});
  expect(back).toHaveAttribute('href', '/workspaces/one?series=notes');
  expect(back.firstElementChild).toHaveAttribute('aria-hidden', 'true');

  rerender(
    <TaskHeading
      title="New task"
      workspaceUuid="one"
      back={{href: '/previous', label: 'Return to details'}}
    />
  );
  expect(screen.queryByText('TASK-1')).not.toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Return to details'})).toHaveAttribute(
    'href',
    '/previous'
  );
});
