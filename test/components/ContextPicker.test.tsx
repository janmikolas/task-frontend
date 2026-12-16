import {fireEvent, render, screen, within} from '@testing-library/react';
import type {Workspace} from '../../src/data/client';
import {WorkspacePicker} from '../../src/components/WorkspacePicker';

const personal: Workspace = {uuid: 'personal', ownerUsername: 'Ada', role: 'owner'};
const shared: Workspace = {uuid: 'shared', ownerUsername: 'Sam', role: 'editor'};

function renderPicker() {
  render(
    <>
      <WorkspacePicker workspaces={[personal, shared]} selected={personal} />
      <button>Outside the picker</button>
    </>
  );
  const summary = screen.getByText('Workspace').closest('summary') as HTMLElement;
  const details = summary.closest('details') as HTMLDetailsElement;
  const outside = screen.getByRole('button', {name: 'Outside the picker'});
  return {summary, details, outside};
}

beforeEach(() => window.history.replaceState(null, '', '/current'));

test('shows the workspace without offering a choice when it is the only one', () => {
  render(<WorkspacePicker workspaces={[personal]} selected={personal} />);
  expect(screen.getByText('Workspace')).toBeVisible();
  expect(screen.getByText('Ada’s workspace')).toBeVisible();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});

test('marks the active workspace and switches to another workspace when selected', () => {
  const {summary, details} = renderPicker();
  fireEvent.click(summary);
  const choices = screen.getByRole('navigation', {name: 'Workspaces'});
  const active = within(choices).getByRole('link', {name: 'Ada’s workspace'});
  expect(active).toHaveAttribute('aria-current', 'true');
  fireEvent.click(active);
  expect(details.open).toBe(false);
  expect(summary).toHaveFocus();
  expect(window.location.pathname).toBe('/current');

  fireEvent.click(summary);
  const other = screen.getByRole('link', {name: 'Sam’s workspace'});
  expect(other).not.toHaveAttribute('aria-current');
  fireEvent.click(other);
  expect(window.location.pathname).toBe('/workspaces/shared');
  expect(details.open).toBe(false);
});

test('dismisses the workspace options by keyboard, pointer or focus leaving the picker', () => {
  const {summary, details, outside} = renderPicker();
  expect(fireEvent.keyDown(summary, {key: 'Escape'})).toBe(true);
  fireEvent.pointerDown(outside);
  expect(details.open).toBe(false);

  fireEvent.click(summary);
  const choice = screen.getByRole('link', {name: 'Sam’s workspace'});
  expect(fireEvent.keyDown(summary, {key: 'ArrowDown'})).toBe(true);
  fireEvent.blur(summary, {relatedTarget: choice});
  fireEvent.blur(choice, {relatedTarget: null});
  fireEvent.pointerDown(choice);
  expect(details.open).toBe(true);
  expect(fireEvent.keyDown(choice, {key: 'Escape'})).toBe(false);
  expect(details.open).toBe(false);
  expect(summary).toHaveFocus();

  fireEvent.click(summary);
  fireEvent.pointerDown(outside);
  expect(details.open).toBe(false);

  fireEvent.click(summary);
  fireEvent.blur(summary, {relatedTarget: outside});
  expect(details.open).toBe(false);
});
