import {useEffect, useId, useRef} from 'react';
import {Checkbox} from '../components/Checkbox';
import {Icon, iconButtonClasses} from '../components/Icon';
import {Link} from '../components/Link';
import type {Task} from '../data/client';
import {messages} from '../i18n';
import {routes} from '../routes';

interface TaskRowProps {
  task: Task;
  workspaceUuid: string;
  seriesUuid?: string;
  canManage: boolean;
  menuOpen: boolean;
  onMenuChange: (open: boolean) => void;
  disabled: boolean;
  onToggle: (done: boolean) => void;
  onDelete: () => void;
}

const actionClasses = 'rounded-md px-3 py-2 text-left text-ui hover:bg-canvas';

export function TaskRow({
  task,
  workspaceUuid,
  seriesUuid,
  canManage,
  menuOpen,
  onMenuChange,
  disabled,
  onToggle,
  onDelete,
}: TaskRowProps) {
  const quickActions = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const actionsId = useId();

  useEffect(() => {
    if (!menuOpen) return;

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !quickActions.current?.contains(event.target)) {
        onMenuChange(false);
      }
    }

    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [menuOpen, onMenuChange]);

  return (
    <li className="relative flex items-start gap-3 py-3 mobile:gap-x-2">
      <Checkbox
        className="z-1 mt-0.5"
        label={messages.tasks.completedCheckbox(task.title)}
        checked={task.done}
        disabled={disabled || !canManage}
        onChange={onToggle}
      />
      <Link
        className="min-w-0 flex-1 wrap-anywhere after:absolute after:inset-0 focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-focus"
        href={routes.detail(workspaceUuid, task.uuid, seriesUuid)}
      >
        <span className={`block text-ui font-medium ${task.done ? 'text-muted' : ''}`}>
          {task.title}
          <span className="ml-2 font-mono text-tiny leading-[normal] font-normal whitespace-nowrap text-subtle mobile:inline-block">
            {task.key}
          </span>
        </span>
        {task.description && (
          <span className="mt-0.5 line-clamp-2 text-caption text-muted">{task.description}</span>
        )}
      </Link>
      {canManage && (
        <div
          ref={quickActions}
          className={`relative ${menuOpen ? 'z-2' : 'z-1'}`}
          onBlur={(event) => {
            if (menuOpen && !event.currentTarget.contains(event.relatedTarget)) onMenuChange(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && menuOpen) {
              event.preventDefault();
              trigger.current?.focus();
              onMenuChange(false);
            }
          }}
        >
          <button
            ref={trigger}
            type="button"
            className={iconButtonClasses}
            aria-label={messages.tasks.moreActions(task.title)}
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? actionsId : undefined}
            disabled={disabled}
            onClick={() => onMenuChange(!menuOpen)}
          >
            <Icon name="more" />
          </button>
          {menuOpen && (
            <div
              className="absolute top-full right-0 z-1 grid min-w-max rounded-lg bg-surface p-1 shadow-menu-raised"
              id={actionsId}
            >
              <button className={actionClasses} type="button" onClick={() => onToggle(!task.done)}>
                {task.done ? messages.tasks.markIncomplete : messages.tasks.complete}
              </button>
              <Link
                className={actionClasses}
                href={routes.edit(workspaceUuid, task.uuid, seriesUuid)}
              >
                {messages.common.edit}
              </Link>
              <button
                type="button"
                className={`${actionClasses} text-danger`}
                onClick={() => {
                  trigger.current?.focus();
                  onDelete();
                }}
              >
                {messages.common.delete}
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
