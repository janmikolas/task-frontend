import {useEffect, useRef} from 'react';
import {Link} from './Link';
import {PickerCheckmark, PickerChevron} from './PickerIndicators';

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
  inToolbar,
}: {
  label: string;
  menuLabel: string;
  selected: PickerOption;
  options: PickerOption[];
  inToolbar?: boolean;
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
    <span className="grid min-w-0 gap-0.5">
      <span className="text-caption leading-tight text-muted">{label}</span>
      <span className="wrap-anywhere text-ui font-semibold">{selected.label}</span>
    </span>
  );

  const container = inToolbar
    ? 'relative w-full'
    : 'relative mb-4 w-full max-w-picker mobile:max-w-none';
  const surface = 'rounded-xl border border-divider bg-surface px-4 py-2.5';
  if (!canSwitch) {
    return <div className={inToolbar ? `${container} ${surface}` : container}>{current}</div>;
  }

  return (
    <details
      className={`${container} group/picker`}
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
      <summary
        className={`${surface} flex cursor-pointer list-none items-center justify-between gap-4 hover:border-focus group-open/picker:border-focus [&::-webkit-details-marker]:hidden`}
        ref={trigger}
      >
        {current}
        <PickerChevron className="group-open/picker:translate-y-0.5 group-open/picker:rotate-225" />
      </summary>
      <nav
        className="absolute inset-x-0 top-[calc(100%+6px)] z-3 max-h-[min(18rem,55vh)] overflow-y-auto rounded-xl border border-divider bg-surface p-1 shadow-menu mobile:static mobile:mt-1.5"
        aria-label={menuLabel}
      >
        <ul>
          {options.map((option) => {
            const isSelected = option.id === selected.id;
            return (
              <li key={option.id}>
                <Link
                  className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 wrap-anywhere text-ui hover:bg-canvas aria-[current=true]:bg-canvas aria-[current=true]:font-medium aria-[current=true]:text-brand-hover"
                  href={option.href}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={(event) => {
                    if (isSelected) event.preventDefault();
                    closePicker();
                  }}
                >
                  {option.label}
                  {isSelected && <PickerCheckmark />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </details>
  );
}
