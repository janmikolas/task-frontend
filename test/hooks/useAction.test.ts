import {act, renderHook} from '@testing-library/react';
import {deferred} from '../fixtures';
import {useAction} from '../../src/hooks/useAction';

test('runs one mutation at a time and delivers the result to the mounted caller', async () => {
  const request = deferred<string>();
  const mutation = jest.fn(() => request.promise);
  const success = jest.fn();
  const {result} = renderHook(useAction);
  let running!: Promise<void>;

  act(() => {
    running = result.current.run(mutation, success);
    void result.current.run(mutation, success);
  });
  expect(result.current.pending).toBe(true);
  expect(mutation).toHaveBeenCalledTimes(1);
  expect(success).not.toHaveBeenCalled();

  await act(async () => {
    request.resolve('Saved');
    await running;
  });
  expect(success).toHaveBeenCalledWith('Saved');
  expect(result.current.pending).toBe(false);
  expect(result.current.error).toBeNull();
});

test('surfaces and clears errors so the action can be retried', async () => {
  const failure = new Error('Try again');
  const mutation = jest.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce('Saved');
  const success = jest.fn();
  const {result} = renderHook(useAction);

  await act(() => result.current.run(mutation, success));
  expect(result.current.error).toBe(failure);
  expect(result.current.pending).toBe(false);
  expect(success).not.toHaveBeenCalled();

  act(() => result.current.clearError());
  expect(result.current.error).toBeNull();
  await act(() => result.current.run(mutation, success));
  expect(success).toHaveBeenCalledWith('Saved');
});

test.each(['success', 'failure'] as const)('drops a late %s after unmount', async (outcome) => {
  const request = deferred<string>();
  const success = jest.fn();
  const {result, unmount} = renderHook(useAction);
  let running!: Promise<void>;
  act(() => {
    running = result.current.run(() => request.promise, success);
  });
  unmount();

  if (outcome === 'success') request.resolve('Saved');
  else request.reject(new Error('Unavailable'));
  await expect(running).resolves.toBeUndefined();
  expect(success).not.toHaveBeenCalled();
});
