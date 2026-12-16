import {useCallback, useState} from 'react';
import emptyTasks from '../assets/empty-tasks.svg';
import {ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {ErrorNotice, Loading} from '../components/Feedback';
import {Icon} from '../components/Icon';
import type {Task, User, Workspace, WorkspaceClient} from '../data/client';
import {useAction} from '../hooks/useAction';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {routes} from '../routes';
import {TaskRow} from '../tasks/TaskRow';

const dateFormat = new Intl.DateTimeFormat(messages.locale, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function TasksPage({
  user,
  client,
  workspace,
  seriesUuid,
}: {
  user: User;
  client: WorkspaceClient;
  workspace: Workspace;
  seriesUuid?: string;
}) {
  const loadTasks = useCallback(() => client.listTasks(seriesUuid), [client, seriesUuid]);
  const request = useRequest(loadTasks);
  const action = useAction();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const tasks = request.state.status === 'success' ? request.state.data : [];
  const openTasks = tasks.filter((task) => !task.done);
  const completedTasks = tasks.filter((task) => task.done);
  const canManageMembers = workspace.role === 'owner';
  const canEditTasks = canManageMembers || workspace.role === 'editor';

  function renderGroup(title: string, group: Task[]) {
    return (
      <section className="task-group" aria-label={title}>
        <h2>{title}</h2>
        <ul>
          {group.map((task) => (
            <TaskRow
              key={task.uuid}
              task={task}
              workspaceUuid={workspace.uuid}
              seriesUuid={seriesUuid}
              canManage={canEditTasks}
              disabled={action.pending}
              menuOpen={openMenu === task.uuid}
              onMenuChange={(open) => setOpenMenu(open ? task.uuid : null)}
              onToggle={(done) => {
                setOpenMenu(null);
                void action.run(
                  () => client.setTaskCompleted(task.uuid, done),
                  (updated) =>
                    request.setData(
                      tasks.map((item) => (item.uuid === updated.uuid ? updated : item))
                    )
                );
              }}
              onDelete={() => {
                setOpenMenu(null);
                void action.run(
                  () => client.deleteTask(task.uuid),
                  () => request.setData(tasks.filter((item) => item.uuid !== task.uuid))
                );
              }}
            />
          ))}
        </ul>
      </section>
    );
  }

  return (
    <Card>
      <div className="board-heading">
        <div>
          <h1>{messages.tasks.greeting(user.username.split(/\s/)[0])}</h1>
          <div className="muted">{dateFormat.format(new Date())}</div>
        </div>
        {canEditTasks && (
          <div className="workspace-actions">
            {canManageMembers && (
              <>
                <ButtonLink variant="secondary" href={routes.members(workspace.uuid, seriesUuid)}>
                  {messages.members.label}
                </ButtonLink>
                <ButtonLink
                  variant="secondary"
                  href={routes.taskSeries(workspace.uuid, seriesUuid)}
                >
                  {messages.series.manage}
                </ButtonLink>
              </>
            )}
            <ButtonLink href={routes.newTask(workspace.uuid, seriesUuid)}>
              {messages.tasks.add} <Icon name="add" />
            </ButtonLink>
          </div>
        )}
      </div>
      <ErrorNotice error={action.error} />
      {request.state.status === 'loading' && <Loading>{messages.tasks.loading}</Loading>}
      {request.state.status === 'error' && (
        <ErrorNotice error={request.state.error} retry={request.retry} />
      )}
      {request.state.status === 'success' && (
        <>
          {openTasks.length ? (
            renderGroup(messages.tasks.todo, openTasks)
          ) : (
            <div className="empty">
              <img src={emptyTasks} alt="" width="150" height="130" />
              <strong>{messages.tasks.emptyTitle}</strong>
              <span>{messages.tasks.emptyDescription}</span>
            </div>
          )}
          {completedTasks.length > 0 && renderGroup(messages.tasks.completed, completedTasks)}
        </>
      )}
    </Card>
  );
}
