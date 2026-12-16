import {messages} from '../i18n';
import {routes} from '../routes';
import {Icon} from './Icon';
import {Link} from './Link';

export function TaskHeading({
  title,
  taskKey,
  workspaceUuid,
  seriesUuid,
  back = {href: routes.workspace(workspaceUuid, seriesUuid), label: messages.tasks.back},
}: {
  title: string;
  taskKey?: string;
  workspaceUuid: string;
  seriesUuid?: string;
  back?: {href: string; label: string};
}) {
  return (
    <div className="task-heading">
      <Link className="back-link" href={back.href} aria-label={back.label}>
        <Icon name="back" />
      </Link>
      <h1>{title}</h1>
      {taskKey && <span className="task-key">{taskKey}</span>}
    </div>
  );
}
