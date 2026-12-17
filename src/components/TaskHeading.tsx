import {messages} from '../i18n';
import {routes} from '../routes';
import {Icon} from './Icon';
import {Link} from './Link';

export function TaskHeading({
  title,
  taskKey,
  workspaceUuid,
  seriesUuid,
  className = 'mb-6',
  back = {href: routes.workspace(workspaceUuid, seriesUuid), label: messages.tasks.back},
}: {
  title: string;
  taskKey?: string;
  workspaceUuid: string;
  seriesUuid?: string;
  className?: string;
  back?: {href: string; label: string};
}) {
  return (
    <div className={`flex items-center gap-3 mobile:flex-wrap ${className}`}>
      <Link
        className="grid size-7 flex-none place-items-center rounded-full bg-canvas hover:bg-canvas-hover"
        href={back.href}
        aria-label={back.label}
      >
        <Icon name="back" />
      </Link>
      <h1>{title}</h1>
      {taskKey && (
        <span className="flex-none font-mono text-tiny leading-[normal] whitespace-nowrap text-subtle">
          {taskKey}
        </span>
      )}
    </div>
  );
}
