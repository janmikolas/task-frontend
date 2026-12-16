import type {ReactNode} from 'react';
import {messages} from '../i18n';
import {Button} from './Button';

export function Loading({children}: {children: ReactNode}) {
  return (
    <p className="loading" role="status">
      {children}
    </p>
  );
}

export function ErrorNotice({error, retry}: {error: unknown; retry?: () => void}) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : messages.errors.unexpected;
  return (
    <div className="error-notice">
      <p role="alert">{message}</p>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          {messages.common.tryAgain}
        </Button>
      )}
    </div>
  );
}
