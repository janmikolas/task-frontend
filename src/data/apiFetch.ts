import {messages} from '../i18n';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export interface ApiRequestInit extends RequestInit {
  onResponse?: (headers: Headers) => void;
}

export async function apiFetch<T>(
  url: string,
  {onResponse, ...options}: ApiRequestInit
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  const response = await fetch(url, {...options, headers, credentials: 'same-origin'});
  if (response.ok) {
    onResponse?.(response.headers);
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  const error: unknown = await response.json().catch(() => undefined);
  const message =
    error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
      ? error.message
      : response.statusText || messages.errors.requestFailed;
  throw new ApiError(response.status, message);
}
