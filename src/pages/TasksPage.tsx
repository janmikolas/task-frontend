import {useCallback, useContext, useState} from 'react';
import emptyTasks from '../assets/empty-tasks.svg';
import {ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {ConfirmationDialog} from '../components/ConfirmationDialog';
import {ErrorNotice, Loading} from '../components/Feedback';
import {Icon} from '../components/Icon';
import {Pagination} from '../components/Pagination';
import type {Page, Task, User, Workspace, WorkspaceClient} from '../data/client';
import {SessionRecoveryContext} from '../hooks/sessionRecovery';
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
  pageNumber,
}: {
  user: User;
  client: WorkspaceClient;
  workspace: Workspace;
  seriesUuid?: string;
  pageNumber?: number;
}) {
  const loadTasks = useCallback(
    () => client.listTasks(seriesUuid, pageNumber),
    [client, seriesUuid, pageNumber]
  );
  const request = useRequest(loadTasks);
  const action = useAction();
  const expired = useContext(SessionRecoveryContext)?.expired;
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  if (expired && taskToDelete) setTaskToDelete(null);

  const tasks = request.state.status === 'success' ? request.state.data.items : [];
  const openTasks = tasks.filter((task) => !task.done);
  const completedTasks = tasks.filter((task) => task.done);
  const canManageMembers = workspace.role === 'owner';
  const canEditTasks = canManageMembers || workspace.role === 'editor';

  function renderGroup(title: string, group: Task[], page: Page<Task>) {
    return (
      <section className="mt-6" aria-label={title}>
        <h2 className="border-b border-canvas-hover pb-2 text-ui font-semibold">{title}</h2>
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
                    request.setData({
                      ...page,
                      items: page.items.map((item) =>
                        item.uuid === updated.uuid ? updated : item
                      ),
                    })
                );
              }}
              onDelete={() => {
                setOpenMenu(null);
                setTaskToDelete(task);
              }}
            />
          ))}
        </ul>
      </section>
    );
  }

  return (
    <Card>
      <div className="mb-4 flex items-start justify-between gap-3 mobile:flex-col mobile:items-stretch">
        <div className="min-w-0">
          <h1>{messages.tasks.greeting(user.username.split(/\s/)[0])}</h1>
          <div className="text-ui text-muted">{dateFormat.format(new Date())}</div>
        </div>
        {canEditTasks && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {canManageMembers && (
              <>
                <ButtonLink
                  className="mobile:flex-auto"
                  variant="secondary"
                  href={routes.members(workspace.uuid, seriesUuid)}
                >
                  {messages.members.label}
                </ButtonLink>
                <ButtonLink
                  className="mobile:flex-auto"
                  variant="secondary"
                  href={routes.taskSeries(workspace.uuid, seriesUuid)}
                >
                  {messages.series.manage}
                </ButtonLink>
              </>
            )}
            <ButtonLink
              className="mobile:flex-auto"
              href={routes.newTask(workspace.uuid, seriesUuid)}
            >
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
            renderGroup(messages.tasks.todo, openTasks, request.state.data)
          ) : request.state.data.hasPrevious || request.state.data.hasNext ? (
            <p className="my-[1em] text-ui text-muted">{messages.tasks.emptyPage}</p>
          ) : (
            <div className="pt-2 pb-4 text-center">
              <img className="mx-auto h-[130px] w-[150px] max-w-none" src={emptyTasks} alt="" />
              <strong className="mt-2 block text-ui">{messages.tasks.emptyTitle}</strong>
              <span className="text-caption text-muted">{messages.tasks.emptyDescription}</span>
            </div>
          )}
          {completedTasks.length > 0 &&
            renderGroup(messages.tasks.completed, completedTasks, request.state.data)}
          <Pagination
            page={pageNumber}
            hasPrevious={request.state.data.hasPrevious}
            hasNext={request.state.data.hasNext}
            href={(page) => routes.workspace(workspace.uuid, seriesUuid, page)}
          />
        </>
      )}
      {taskToDelete && (
        <ConfirmationDialog
          title={messages.deleteConfirmation.title}
          description={messages.deleteConfirmation.description(taskToDelete.title)}
          confirmLabel={messages.deleteConfirmation.confirm}
          onCancel={() => setTaskToDelete(null)}
          onConfirm={() => {
            setTaskToDelete(null);
            void action.run(() => client.deleteTask(taskToDelete.uuid), request.retry);
          }}
        />
      )}
    </Card>
  );
}
