import {useEffect, useId, useRef} from 'react';
import {Checkbox} from '../components/Checkbox';
import {Icon} from '../components/Icon';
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
    <li className={task.done ? 'task-row task-row--done' : 'task-row'}>
      <Checkbox
        label={messages.tasks.completedCheckbox(task.title)}
        checked={task.done}
        disabled={disabled || !canManage}
        onChange={onToggle}
      />
      <Link className="task-row__link" href={routes.detail(workspaceUuid, task.uuid, seriesUuid)}>
        <span className="task-row__title">
          {task.title}
          <span className="task-key">{task.key}</span>
        </span>
        {task.description && <span className="task-row__description">{task.description}</span>}
      </Link>
      {canManage && (
        <div
          ref={quickActions}
          className="quick-actions"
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
            className="icon-button"
            aria-label={messages.tasks.moreActions(task.title)}
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? actionsId : undefined}
            disabled={disabled}
            onClick={() => onMenuChange(!menuOpen)}
          >
            <Icon name="more" />
          </button>
          {menuOpen && (
            <div className="quick-actions__items" id={actionsId}>
              <button type="button" onClick={() => onToggle(!task.done)}>
                {task.done ? messages.tasks.markIncomplete : messages.tasks.complete}
              </button>
              <Link href={routes.edit(workspaceUuid, task.uuid, seriesUuid)}>
                {messages.common.edit}
              </Link>
              <button
                type="button"
                className="quick-actions__delete"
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
