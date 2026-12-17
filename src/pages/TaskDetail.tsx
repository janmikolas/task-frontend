import {useContext, useState} from 'react';
import {Button, ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {Checkbox} from '../components/Checkbox';
import {ConfirmationDialog} from '../components/ConfirmationDialog';
import {ErrorNotice} from '../components/Feedback';
import {Icon} from '../components/Icon';
import {TaskHeading} from '../components/TaskHeading';
import type {Task, WorkspaceClient} from '../data/client';
import {SessionRecoveryContext} from '../hooks/sessionRecovery';
import {useAction} from '../hooks/useAction';
import {messages} from '../i18n';
import {goToTasks, routes} from '../routes';
import {TaskHistory} from '../tasks/TaskHistory';

export function TaskDetail({
  task,
  client,
  workspaceUuid,
  seriesUuid,
  pageNumber,
  canManage,
  onUpdate,
}: {
  task: Task;
  client: WorkspaceClient;
  workspaceUuid: string;
  seriesUuid?: string;
  pageNumber?: number;
  canManage: boolean;
  onUpdate: (task: Task) => void;
}) {
  const action = useAction();
  const expired = useContext(SessionRecoveryContext)?.expired;
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  if (expired && confirmingDelete) setConfirmingDelete(false);

  function deleteTask() {
    setConfirmingDelete(false);
    void action.run(
      () => client.deleteTask(task.uuid),
      () => goToTasks(workspaceUuid, seriesUuid)
    );
  }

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
              onClick={() => setConfirmingDelete(true)}
            >
              {messages.common.delete}
            </Button>
          </div>
          {confirmingDelete && (
            <ConfirmationDialog
              title={messages.deleteConfirmation.title}
              description={messages.deleteConfirmation.description(task.title)}
              confirmLabel={messages.deleteConfirmation.confirm}
              onCancel={() => setConfirmingDelete(false)}
              onConfirm={deleteTask}
            />
          )}
        </>
      )}
      <TaskHistory
        key={`${task.version}:${pageNumber ?? 1}`}
        client={client}
        taskUuid={task.uuid}
        workspaceUuid={workspaceUuid}
        seriesUuid={seriesUuid}
        pageNumber={pageNumber}
      />
    </Card>
  );
}
