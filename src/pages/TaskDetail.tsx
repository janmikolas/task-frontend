import {Button, ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {Checkbox} from '../components/Checkbox';
import {ErrorNotice} from '../components/Feedback';
import {Icon} from '../components/Icon';
import {TaskHeading} from '../components/TaskHeading';
import type {Task, WorkspaceClient} from '../data/client';
import {useAction} from '../hooks/useAction';
import {messages} from '../i18n';
import {goToTasks, routes} from '../routes';
import {TaskHistory} from '../tasks/TaskHistory';

export function TaskDetail({
  task,
  client,
  workspaceUuid,
  seriesUuid,
  canManage,
  onUpdate,
}: {
  task: Task;
  client: WorkspaceClient;
  workspaceUuid: string;
  seriesUuid?: string;
  canManage: boolean;
  onUpdate: (task: Task) => void;
}) {
  const action = useAction();
  return (
    <Card>
      <TaskHeading
        title={task.title}
        taskKey={task.key}
        workspaceUuid={workspaceUuid}
        seriesUuid={seriesUuid}
      />
      <p className="task-description">
        {task.description || <span className="muted">{messages.tasks.noDescription}</span>}
      </p>
      {canManage && (
        <>
          <ErrorNotice error={action.error} />
          <div className="actions actions--detail">
            <ButtonLink href={routes.edit(workspaceUuid, task.uuid, seriesUuid)}>
              {messages.common.edit} <Icon name="forward" />
            </ButtonLink>
            <Checkbox
              checked={task.done}
              disabled={action.pending}
              onChange={(done) =>
                void action.run(() => client.setTaskCompleted(task.uuid, done), onUpdate)
              }
            >
              {task.done ? messages.tasks.markIncomplete : messages.tasks.markComplete}
            </Checkbox>
            <Button
              variant="danger"
              disabled={action.pending}
              onClick={() =>
                void action.run(
                  () => client.deleteTask(task.uuid),
                  () => goToTasks(workspaceUuid, seriesUuid)
                )
              }
            >
              {messages.common.delete}
            </Button>
          </div>
        </>
      )}
      <TaskHistory key={task.version} client={client} taskUuid={task.uuid} />
    </Card>
  );
}
