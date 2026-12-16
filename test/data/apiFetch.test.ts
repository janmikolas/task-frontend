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
