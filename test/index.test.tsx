import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from '../src/App';
import {httpClient} from '../src/data/httpClient';

jest.mock('react-dom/client', () => ({
  createRoot: jest.fn(() => ({render: jest.fn()})),
}));

test('sets the document language, applies the theme, restores a legacy URL and mounts the real client', async () => {
  const container = document.createElement('div');
  container.id = 'root';
  document.body.append(container);
  window.history.replaceState(null, '', '/#/register');

  try {
    await import('../src/index');

    expect(document.documentElement.lang).toBe('en-GB');
    expect(document.documentElement.style.getPropertyValue('--text-primary')).toBe('#001141');
    expect(document.documentElement.style.getPropertyValue('--weight-medium')).toBe('500');
    expect(window.location.pathname).toBe('/register');
    expect(window.location.hash).toBe('');
    expect(createRoot).toHaveBeenCalledWith(container);
    expect(jest.mocked(createRoot).mock.results[0].value.render).toHaveBeenCalledWith(
      <StrictMode>
        <App client={httpClient} />
      </StrictMode>
    );
  } finally {
    container.remove();
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('style');
    window.history.replaceState(null, '', '/');
  }
});
