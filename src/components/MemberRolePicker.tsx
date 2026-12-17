import {useEffect, useId, useRef, useState, type KeyboardEvent} from 'react';
import type {WorkspaceMemberRole} from '../data/client';
import {messages} from '../i18n';
import {PickerCheckmark, PickerChevron} from './PickerIndicators';

const roles = ['viewer', 'editor'] as const;
const controlClasses =
  'flex min-h-9 w-full items-center justify-between gap-3 px-3 py-2 text-left text-ui';

export function MemberRolePicker({
  id,
  label = messages.members.role,
  value,
  disabled,
  autoFocus,
  inField,
  onChange,
}: {
  id?: string;
  label?: string;
  value: WorkspaceMemberRole;
  disabled: boolean;
  autoFocus?: boolean;
  inField?: boolean;
  onChange: (role: WorkspaceMemberRole) => void;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const picker = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const options = useRef<Partial<Record<WorkspaceMemberRole, HTMLButtonElement | null>>>({});
  const expanded = open && !disabled;

  useEffect(() => {
    if (!expanded) return;

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
    }

    function placeList() {
      const bounds = trigger.current?.getBoundingClientRect();
      const menu = list.current;
      if (!bounds || !menu) return;

      const height = menu.offsetHeight + 8;
      const spaceBelow = window.innerHeight - bounds.bottom;
      menu.dataset.side = height > spaceBelow && bounds.top > spaceBelow ? 'above' : 'below';
    }

    placeList();
    options.current[value]?.focus({preventScroll: true});
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('resize', placeList);
    window.addEventListener('scroll', placeList, {passive: true});
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('resize', placeList);
      window.removeEventListener('scroll', placeList);
    };
  }, [expanded, value]);

  function closePicker() {
    setOpen(false);
    trigger.current?.focus({preventScroll: true});
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      closePicker();
      return;
    }

    const arrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    if (!expanded && !disabled && arrow) {
      event.preventDefault();
      setOpen(true);
    } else if (expanded && arrow) {
      event.preventDefault();
      const current = event.target === options.current.editor ? 'editor' : 'viewer';
      options.current[current === 'viewer' ? 'editor' : 'viewer']?.focus({preventScroll: true});
    } else if (expanded && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      options.current[event.key === 'Home' ? 'viewer' : 'editor']?.focus({preventScroll: true});
    }
  }

  return (
    <div
      className={`relative min-w-27 ${inField ? 'flex-1' : ''}`}
      ref={picker}
      onKeyDown={handleKeys}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        id={id}
        ref={trigger}
        autoFocus={autoFocus}
        className={`${controlClasses} group/role aria-disabled:cursor-default aria-disabled:opacity-60 ${inField ? 'rounded-sm' : 'rounded-lg border border-divider bg-surface'}`}
        aria-label={messages.members.selectedRole(label, messages.members.roles[value])}
        aria-disabled={disabled || undefined}
        aria-haspopup="listbox"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        onClick={() => {
          if (!disabled) setOpen((previous) => !previous);
        }}
      >
        {messages.members.roles[value]}
        <PickerChevron className="group-aria-expanded/role:translate-y-0.5 group-aria-expanded/role:rotate-225" />
      </button>
      {expanded && (
        <div
          id={listId}
          ref={list}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-[calc(100%+4px)] z-4 rounded-lg border border-divider bg-surface p-1 shadow-menu data-[side=above]:top-auto data-[side=above]:bottom-[calc(100%+4px)]"
        >
          {roles.map((role) => (
            <button
              key={role}
              className={`${controlClasses} rounded-sm hover:bg-canvas focus-visible:bg-canvas aria-selected:font-medium aria-selected:text-brand-hover`}
              type="button"
              role="option"
              aria-selected={role === value}
              tabIndex={-1}
              ref={(element) => {
                options.current[role] = element;
              }}
              onClick={() => {
                closePicker();
                if (role !== value) onChange(role);
              }}
            >
              {messages.members.roles[role]}
              {role === value && <PickerCheckmark />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
