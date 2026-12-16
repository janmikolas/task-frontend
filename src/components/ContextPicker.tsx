import {useEffect, useRef} from 'react';
import {Link} from './Link';

interface PickerOption {
  id: string;
  label: string;
  href: string;
}

export function ContextPicker({
  label,
  menuLabel,
  selected,
  options,
}: {
  label: string;
  menuLabel: string;
  selected: PickerOption;
  options: PickerOption[];
}) {
  const picker = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const canSwitch = options.length > 1;

  useEffect(() => {
    if (!canSwitch) return;

    function dismissOutside(event: PointerEvent) {
      const element = picker.current;
      if (element?.open && event.target instanceof Node && !element.contains(event.target)) {
        element.open = false;
      }
    }

    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [canSwitch]);

  function closePicker() {
    // The handlers that call this are inside the mounted details element.
    picker.current!.open = false;
    trigger.current?.focus();
  }

  const current = (
    <span className="workspace-picker__text">
      <span className="workspace-picker__label">{label}</span>
      <span className="workspace-picker__name">{selected.label}</span>
    </span>
  );

  if (!canSwitch) {
    return <div className="workspace-picker">{current}</div>;
  }

  return (
    <details
      className="workspace-picker"
      ref={picker}
      onBlur={(event) => {
        const {currentTarget, relatedTarget} = event;
        if (relatedTarget && !currentTarget.contains(relatedTarget)) currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.preventDefault();
          closePicker();
        }
      }}
    >
      <summary className="workspace-picker__trigger" ref={trigger}>
        {current}
        <span className="workspace-picker__chevron" aria-hidden="true" />
      </summary>
      <nav className="workspace-picker__options" aria-label={menuLabel}>
        <ul>
          {options.map((option) => {
            const isSelected = option.id === selected.id;
            return (
              <li key={option.id}>
                <Link
                  href={option.href}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={(event) => {
                    if (isSelected) event.preventDefault();
                    closePicker();
                  }}
                >
                  {option.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </details>
  );
}
