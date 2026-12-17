import {messages} from '../i18n';

const taskFieldMessages = new Map(Object.entries(messages.errors.taskFields));

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly errorCode?: string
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

  if (response.status === 429) {
    const seconds = Number(response.headers.get('Retry-After'));
    const message =
      Number.isSafeInteger(seconds) && seconds > 0
        ? messages.errors.retryAfter(seconds)
        : messages.errors.tooManyAttempts;
    throw new ApiError(response.status, message);
  }

  const error: unknown = await response.json().catch(() => undefined);
  const body = error && typeof error === 'object' ? (error as Record<string, unknown>) : {};
  const errorCode = typeof body.errorCode === 'string' ? body.errorCode : undefined;
  const message =
    taskFieldMessages.get(errorCode ?? '') ??
    (typeof body.message === 'string'
      ? body.message
      : response.statusText || messages.errors.requestFailed);
  throw new ApiError(response.status, message, errorCode);
}
