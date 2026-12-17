import {useId, type ReactNode} from 'react';

interface FieldControl {
  id: string;
  required: boolean;
  className: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  children: (props: FieldControl) => ReactNode;
}

export function Field({label, required = false, error, children}: FieldProps) {
  const id = useId();
  return (
    <div className="mb-4">
      <label className="mb-1 block text-caption" htmlFor={id}>
        {required && (
          <span className="text-danger" aria-hidden="true">
            *{' '}
          </span>
        )}
        {label}
      </label>
      <div
        className={`flex items-center rounded-sm border bg-surface focus-within:border-focus focus-within:outline-1 focus-within:outline-focus ${error ? 'border-invalid' : 'border-divider'}`}
      >
        {children({
          id,
          required,
          className: 'min-w-0 flex-1 px-3 py-2.5 text-ui outline-none placeholder:text-placeholder',
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? `${id}-error` : undefined,
        })}
      </div>
      {error && (
        <div className="mt-1 text-caption text-danger" id={`${id}-error`}>
          {error}
        </div>
      )}
    </div>
  );
}
