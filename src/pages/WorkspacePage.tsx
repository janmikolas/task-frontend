import {useMemo} from 'react';
import {ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {ErrorNotice, Loading} from '../components/Feedback';
import {WorkspacePicker} from '../components/WorkspacePicker';
import type {User, Workspace, TaskClient} from '../data/client';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {routes, type Route} from '../routes';
import {NewTaskSeriesPage} from './NewTaskSeriesPage';
import {NewTaskPage} from './TaskEditor';
import {TaskPage} from './TaskPage';
import {TaskSeriesPage} from './TaskSeriesPage';
import {WorkspaceBoard} from './WorkspaceBoard';
import {WorkspaceMembersPage} from './WorkspaceMembersPage';

interface WorkspacePageProps {
  user: User;
  client: TaskClient;
  route: Route;
}

export function WorkspacePage({user, client, route}: WorkspacePageProps) {
  const request = useRequest(client.listWorkspaces);
  if (request.state.status === 'loading') {
    return (
      <Card>
        <Loading>{messages.workspace.loading}</Loading>
      </Card>
    );
  }
  if (request.state.status === 'error') {
    return (
      <Card>
        <ErrorNotice error={request.state.error} retry={request.retry} />
      </Card>
    );
  }

  const available = request.state.data;
  const selected = route.workspaceUuid
    ? available.find((workspace) => workspace.uuid === route.workspaceUuid)
    : available[0];

  if (!selected) {
    return (
      <Card>
        <h1>{messages.workspace.unavailable}</h1>
        {available.length > 0 && (
          <ButtonLink href={routes.tasks}>{messages.workspace.back}</ButtonLink>
        )}
      </Card>
    );
  }

  return (
    <WorkspaceContent
      key={selected.uuid}
      user={user}
      client={client}
      route={route}
      workspace={selected}
      workspaces={available}
    />
  );
}

function WorkspaceContent({
  user,
  client,
  route,
  workspace,
  workspaces,
}: WorkspacePageProps & {workspace: Workspace; workspaces: Workspace[]}) {
  const scopedClient = useMemo(() => client.workspace(workspace.uuid), [client, workspace.uuid]);
  const canEditTasks = workspace.role === 'owner' || workspace.role === 'editor';

  let content;
  if (workspace.role === 'owner' && route.page === 'members') {
    content = (
      <WorkspaceMembersPage
        key={`${route.pageNumber ?? 1}:${route.memberUsername ?? ''}`}
        client={scopedClient}
        workspaceUuid={workspace.uuid}
        seriesUuid={route.seriesUuid}
        pageNumber={route.pageNumber}
        memberUsername={route.memberUsername}
      />
    );
  } else if (workspace.role === 'owner' && route.page === 'task-series') {
    content = (
      <TaskSeriesPage
        client={scopedClient}
        workspaceUuid={workspace.uuid}
        seriesUuid={route.seriesUuid}
      />
    );
  } else if (workspace.role === 'owner' && route.page === 'task-series/new') {
    content = (
      <NewTaskSeriesPage
        client={scopedClient}
        workspaceUuid={workspace.uuid}
        seriesUuid={route.seriesUuid}
        fromManage={route.fromManage}
      />
    );
  } else if (canEditTasks && route.page === 'new') {
    content = (
      <NewTaskPage
        key={route.seriesUuid}
        client={scopedClient}
        workspaceUuid={workspace.uuid}
        returnSeriesUuid={route.seriesUuid}
      />
    );
  } else if ('uuid' in route) {
    content = (
      <TaskPage
        key={`${route.page}:${route.uuid}`}
        workspaceUuid={workspace.uuid}
        taskUuid={route.uuid}
        seriesUuid={route.seriesUuid}
        pageNumber={route.pageNumber}
        canManage={canEditTasks}
        editing={route.page === 'edit'}
        client={scopedClient}
      />
    );
  } else {
    return (
      <WorkspaceBoard
        user={user}
        client={scopedClient}
        workspace={workspace}
        workspaces={workspaces}
        seriesUuid={route.seriesUuid}
        pageNumber={route.pageNumber}
      />
    );
  }

  return (
    <>
      <WorkspacePicker workspaces={workspaces} selected={workspace} />
      {content}
    </>
  );
}
