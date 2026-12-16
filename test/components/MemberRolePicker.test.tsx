import {fireEvent, render, screen, within} from '@testing-library/react';
import {useLayoutEffect} from 'react';
import {MemberRolePicker} from '../../src/components/MemberRolePicker';

function renderPicker() {
  const onChange = jest.fn();
  render(
    <>
      <MemberRolePicker value="viewer" disabled={false} onChange={onChange} />
      <button>Outside the role picker</button>
    </>
  );
  const trigger = screen.getByRole('button', {name: 'Role: Viewer'});
  const outside = screen.getByRole('button', {name: 'Outside the role picker'});
  return {trigger, outside, onChange};
}

afterEach(() => jest.restoreAllMocks());

test('allows changing roles and preserves focus on the trigger', () => {
  const {trigger, onChange} = renderPicker();
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  const listbox = screen.getByRole('listbox', {name: 'Role'});
  const viewer = within(listbox).getByRole('option', {name: 'Viewer'});
  expect(trigger).toHaveAttribute('aria-controls', listbox.id);
  expect(viewer).toHaveAttribute('aria-selected', 'true');
  expect(viewer).toHaveFocus();
  fireEvent.click(viewer);
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();

  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('option', {name: 'Editor'}));
  expect(onChange).toHaveBeenLastCalledWith('editor');
  expect(trigger).toHaveFocus();

  fireEvent.click(trigger);
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('responds to arrows, Home, End and Escape', () => {
  const {trigger} = renderPicker();
  expect(fireEvent.keyDown(trigger, {key: 'Escape'})).toBe(true);
  expect(fireEvent.keyDown(trigger, {key: 'ArrowDown'})).toBe(false);
  const viewer = screen.getByRole('option', {name: 'Viewer'});
  const editor = screen.getByRole('option', {name: 'Editor'});
  expect(viewer).toHaveFocus();
  expect(fireEvent.keyDown(viewer, {key: 'ArrowDown'})).toBe(false);
  expect(editor).toHaveFocus();
  expect(fireEvent.keyDown(editor, {key: 'ArrowUp'})).toBe(false);
  expect(viewer).toHaveFocus();
  expect(fireEvent.keyDown(viewer, {key: 'End'})).toBe(false);
  expect(editor).toHaveFocus();
  expect(fireEvent.keyDown(editor, {key: 'Home'})).toBe(false);
  expect(viewer).toHaveFocus();
  expect(fireEvent.keyDown(viewer, {key: 'Tab'})).toBe(true);
  expect(fireEvent.keyDown(viewer, {key: 'Escape'})).toBe(false);
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});

test('does not open a disabled role picker using the pointer or keyboard', () => {
  const onChange = jest.fn();
  render(
    <MemberRolePicker id="role" label="Ada’s role" value="editor" disabled onChange={onChange} />
  );
  const trigger = screen.getByRole('button', {name: 'Ada’s role: Editor'});
  expect(trigger).toHaveAttribute('id', 'role');
  expect(trigger).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(trigger);
  expect(fireEvent.keyDown(trigger, {key: 'ArrowUp'})).toBe(true);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});

test('dismisses the menu when pointer or focus leaves it', () => {
  const {trigger, outside} = renderPicker();
  fireEvent.click(trigger);
  const viewer = screen.getByRole('option', {name: 'Viewer'});
  fireEvent.pointerDown(viewer);
  fireEvent.blur(viewer, {relatedTarget: trigger});
  expect(screen.getByRole('listbox')).toBeVisible();
  fireEvent.pointerDown(outside);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

  fireEvent.click(trigger);
  fireEvent.blur(screen.getByRole('option', {name: 'Viewer'}), {relatedTarget: outside});
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});

test('positions the options using available space and updates while scrolling or resizing', () => {
  const {trigger} = renderPicker();
  const zeroBounds = trigger.getBoundingClientRect();
  const bounds = jest.spyOn(trigger, 'getBoundingClientRect');
  bounds.mockReturnValue({...zeroBounds, top: window.innerHeight - 40, bottom: window.innerHeight});
  fireEvent.click(trigger);
  const listbox = screen.getByRole('listbox');
  expect(listbox).toHaveAttribute('data-side', 'above');

  bounds.mockReturnValue({...zeroBounds, top: 0, bottom: window.innerHeight});
  fireEvent.scroll(window);
  expect(listbox).toHaveAttribute('data-side', 'below');
  bounds.mockReturnValue({...zeroBounds, top: 0, bottom: 40});
  fireEvent.resize(window);
  expect(listbox).toHaveAttribute('data-side', 'below');
});

test('handles layout changes as a pending action disables an open picker', () => {
  const onChange = jest.fn();
  function Picker({disabled}: {disabled: boolean}) {
    useLayoutEffect(() => {
      if (disabled) window.dispatchEvent(new Event('resize'));
    }, [disabled]);
    return <MemberRolePicker value="viewer" disabled={disabled} onChange={onChange} />;
  }

  const {rerender} = render(<Picker disabled={false} />);
  const trigger = screen.getByRole('button', {name: 'Role: Viewer'});
  fireEvent.click(trigger);
  expect(screen.getByRole('listbox')).toBeVisible();
  rerender(<Picker disabled />);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(trigger).toHaveAttribute('aria-disabled', 'true');
  expect(onChange).not.toHaveBeenCalled();
});
