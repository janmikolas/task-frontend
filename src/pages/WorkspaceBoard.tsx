import {ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {ContextPicker} from '../components/ContextPicker';
import {ErrorNotice, Loading} from '../components/Feedback';
import {Icon} from '../components/Icon';
import {WorkspacePicker} from '../components/WorkspacePicker';
import type {User, Workspace, WorkspaceClient} from '../data/client';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {routes} from '../routes';
import {taskSeriesLabel} from '../tasks/taskSeriesLabel';
import {TasksPage} from './TasksPage';

export function WorkspaceBoard({
  user,
  client,
  workspace,
  workspaces,
  seriesUuid,
  pageNumber,
}: {
  user: User;
  client: WorkspaceClient;
  workspace: Workspace;
  workspaces: Workspace[];
  seriesUuid?: string;
  pageNumber?: number;
}) {
  const request = useRequest(client.listTaskSeries);
  const state = request.state;
  const allSeries = {id: '', label: messages.series.all, href: routes.workspace(workspace.uuid)};
  const options = [
    allSeries,
    ...(state.status === 'success'
      ? state.data.map((series) => ({
          id: series.uuid,
          label: taskSeriesLabel(series),
          href: routes.workspace(workspace.uuid, series.uuid),
        }))
      : []),
  ];
  const selected = options.find((series) => series.id === seriesUuid) ?? allSeries;

  return (
    <>
      <div className="mb-4 grid grid-cols-2 items-start gap-3 mobile:grid-cols-1">
        <WorkspacePicker workspaces={workspaces} selected={workspace} inToolbar />
        {state.status === 'success' && (
          <div className="flex min-w-0 items-start gap-2">
            <ContextPicker
              label={messages.series.label}
              menuLabel={messages.series.label}
              selected={selected}
              options={options}
              inToolbar
            />
            {workspace.role === 'owner' && (
              <ButtonLink
                variant="secondary"
                size="square"
                className="flex-none"
                aria-label={messages.series.addTitle}
                href={routes.newTaskSeries(workspace.uuid, selected.id || undefined)}
              >
                <Icon name="add" />
              </ButtonLink>
            )}
          </div>
        )}
      </div>
      {state.status === 'loading' && (
        <Card>
          <Loading>{messages.series.loading}</Loading>
        </Card>
      )}
      {state.status === 'error' && <ErrorNotice error={state.error} retry={request.retry} />}
      {state.status === 'success' && (
        <TasksPage
          key={`${selected.id}:${pageNumber ?? 1}`}
          user={user}
          client={client}
          workspace={workspace}
          seriesUuid={selected.id || undefined}
          pageNumber={pageNumber}
        />
      )}
    </>
  );
}
