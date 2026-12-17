/** @jest-environment node */

import {apiFetch, ApiError} from '../../src/data/apiFetch';

afterEach(() => jest.restoreAllMocks());

test('uses the server message and status for JSON errors', async () => {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({message: 'Refresh to edit'}, {status: 412}));
  const result = apiFetch('/task', {});

  await expect(result).rejects.toBeInstanceOf(ApiError);
  await expect(result).rejects.toMatchObject({status: 412, message: 'Refresh to edit'});
});

test.each([
  ['task_title_invalid', 'Enter a task name.'],
  ['task_title_too_long', 'Use up to 200 characters for the task name.'],
  ['task_description_invalid', 'Enter a valid task description.'],
  ['task_description_too_long', 'Use up to 10000 characters for the task description.'],
])('uses the localized message for the error code %s', async (errorCode, message) => {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({errorCode, message: 'Backend fallback'}, {status: 400}));

  await expect(apiFetch('/tasks', {})).rejects.toMatchObject({status: 400, errorCode, message});
});

test('preserves an unknown error code and falls back to the server message', async () => {
  const errorCode = 'another_validation_error';
  const message = 'The request could not be saved.';
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({errorCode, message}, {status: 400}));

  await expect(apiFetch('/tasks', {})).rejects.toMatchObject({status: 400, errorCode, message});
});

test.each([null, 'unavailable', {detail: 'error'}, {message: 5}])(
  'falls back to the HTTP status text for an unrecognized error body %p',
  async (body) => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json(body, {status: 503, statusText: 'Service Unavailable'}));

    await expect(apiFetch('/tasks', {})).rejects.toMatchObject({
      status: 503,
      message: 'Service Unavailable',
    });
  }
);

test('gives a generic error when an intermediary supplies neither JSON nor status text', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('<html>', {status: 502}));

  await expect(apiFetch('/tasks', {})).rejects.toMatchObject({
    status: 502,
    message: 'The request failed. Please try again.',
  });
});

test.each([
  ['1', 'in 1 second'],
  ['82', 'in 2 minutes'],
])('reports how long to wait when Retry-After is %s', async (seconds, delay) => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    new Response(null, {
      status: 429,
      headers: {'Retry-After': seconds},
    })
  );

  await expect(apiFetch('/api/auth/login', {})).rejects.toMatchObject({
    status: 429,
    message: `Too many attempts. Try again ${delay}.`,
  });
});

test('reports rate limiting when the response has no Retry-After header', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, {status: 429}));

  await expect(apiFetch('/api/auth/register', {})).rejects.toMatchObject({
    status: 429,
    message: 'Too many attempts. Try again later.',
  });
});
