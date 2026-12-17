import type {ReactNode} from 'react';
import {messages} from '../i18n';
import {Button} from './Button';

export function AlertNotice({children}: {children: ReactNode}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-invalid px-3 py-2 text-ui text-danger">
      {children}
    </div>
  );
}

export function Loading({children}: {children: ReactNode}) {
  return (
    <p className="m-0 text-ui text-muted" role="status">
      {children}
    </p>
  );
}

export function ErrorNotice({error, retry}: {error: unknown; retry?: () => void}) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : messages.errors.unexpected;
  return (
    <AlertNotice>
      <p role="alert">{message}</p>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          {messages.common.tryAgain}
        </Button>
      )}
    </AlertNotice>
  );
}
