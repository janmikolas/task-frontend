import {useId, type ReactNode} from 'react';

interface FieldControl {
  id: string;
  required: boolean;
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
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {required && <span aria-hidden="true">* </span>}
        {label}
      </label>
      <div className={error ? 'field__control field__control--invalid' : 'field__control'}>
        {children({
          id,
          required,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? `${id}-error` : undefined,
        })}
      </div>
      {error && (
        <div className="field__error" id={`${id}-error`}>
          {error}
        </div>
      )}
    </div>
  );
}
