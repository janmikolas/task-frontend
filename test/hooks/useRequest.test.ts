import {act, renderHook, waitFor} from '@testing-library/react';
import {deferred} from '../fixtures';
import {useRequest} from '../../src/hooks/useRequest';

test('exposes loading, failure, retry and updated result states', async () => {
  const first = deferred<string>();
  const retry = deferred<string>();
  const load = jest.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(retry.promise);
  const {result} = renderHook(() => useRequest(load));
  expect(result.current.state).toEqual({status: 'loading'});

  const error = new Error('Unavailable');
  await act(async () => first.reject(error));
  expect(result.current.state).toEqual({status: 'error', error});

  act(() => result.current.retry());
  expect(result.current.state).toEqual({status: 'loading'});
  expect(load).toHaveBeenCalledTimes(2);
  await act(async () => retry.resolve('Fetched'));
  expect(result.current.state).toEqual({status: 'success', data: 'Fetched'});

  act(() => result.current.setData('Saved'));
  expect(result.current.state).toEqual({status: 'success', data: 'Saved'});
});

test.each(['success', 'failure'] as const)(
  'ignores stale %s after the request source changes',
  async (outcome) => {
    const old = deferred<string>();
    const next = jest.fn().mockResolvedValue('Current data');
    const {result, rerender} = renderHook((load) => useRequest(load), {
      initialProps: () => old.promise,
    });

    rerender(next);
    await waitFor(() => {
      expect(result.current.state).toEqual({status: 'success', data: 'Current data'});
    });

    await act(async () => {
      if (outcome === 'success') old.resolve('Stale data');
      else old.reject(new Error('Stale error'));
    });
    expect(result.current.state).toEqual({status: 'success', data: 'Current data'});
  }
);
