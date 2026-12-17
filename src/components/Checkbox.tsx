import type {ReactNode} from 'react';

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  children?: ReactNode;
  className?: string;
}

export function Checkbox({
  checked,
  onChange,
  disabled,
  label,
  children,
  className = '',
}: CheckboxProps) {
  return (
    <label
      className={`relative inline-flex cursor-pointer items-center gap-2 text-ui font-medium has-disabled:cursor-not-allowed has-disabled:opacity-50 ${className}`}
    >
      <input
        className="peer absolute size-5 cursor-[inherit] opacity-0"
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        className={
          'grid size-5 flex-none place-items-center rounded-full border-[1.5px] border-divider bg-surface ' +
          'peer-checked:border-focus peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-focus ' +
          'after:box-content after:hidden after:h-2.25 after:w-1.25 after:border-r-2 after:border-b-2 after:border-inverse ' +
          'after:[transform:rotate(45deg)_translate(-1px,-1px)] peer-checked:after:block'
        }
        aria-hidden="true"
      />
      {children}
    </label>
  );
}
