import {fireEvent, render, screen} from '@testing-library/react';
import type {ComponentProps} from 'react';
import {Link} from '../../src/components/Link';

beforeEach(() => window.history.replaceState(null, '', '/current'));

function clickWithoutNativeNavigation(element: HTMLElement, options?: MouseEventInit) {
  const captureDefault = jest.fn((event: Event) => {
    const defaultPrevented = event.defaultPrevented;
    event.preventDefault();
    return defaultPrevented;
  });
  document.addEventListener('click', captureDefault, {once: true});
  try {
    fireEvent.click(element, options);
    expect(captureDefault).toHaveBeenCalledTimes(1);
    return captureDefault.mock.results[0].value;
  } finally {
    document.removeEventListener('click', captureDefault);
  }
}

test('intercepts same-site navigation and retains the query string', () => {
  const onClick = jest.fn();
  render(
    <Link href="/next?series=notes" onClick={onClick} target="_self">
      Continue
    </Link>
  );

  expect(clickWithoutNativeNavigation(screen.getByRole('link', {name: 'Continue'}))).toBe(true);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(window.location.pathname + window.location.search).toBe('/next?series=notes');
});

test('honors an explicit preventDefault from the caller', () => {
  render(
    <Link href="/next" onClick={(event) => event.preventDefault()}>
      Continue
    </Link>
  );

  expect(clickWithoutNativeNavigation(screen.getByRole('link', {name: 'Continue'}))).toBe(true);
  expect(window.location.pathname).toBe('/current');
});

test.each<MouseEventInit>([
  {button: 1},
  {altKey: true},
  {ctrlKey: true},
  {metaKey: true},
  {shiftKey: true},
])('preserves browser defaults for modified clicks %j', (options) => {
  render(<Link href="/next">Continue</Link>);

  expect(clickWithoutNativeNavigation(screen.getByRole('link', {name: 'Continue'}), options)).toBe(
    false
  );
  expect(window.location.pathname).toBe('/current');
});

test.each<ComponentProps<typeof Link>>([
  {},
  {href: '/next', target: '_blank'},
  {href: '/next', download: 'notes.txt'},
  {href: 'https://example.test/other'},
  {href: '/current#details'},
])('preserves browser defaults for special links %j', (props) => {
  render(<Link {...props}>Continue</Link>);

  expect(clickWithoutNativeNavigation(screen.getByText('Continue'))).toBe(false);
  expect(window.location.pathname).toBe('/current');
  expect(window.location.hash).toBe('');
});
