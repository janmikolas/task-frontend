import {useCallback} from 'react';
import {Card} from '../components/Card';
import {ErrorNotice, Loading} from '../components/Feedback';
import {TaskHeading} from '../components/TaskHeading';
import type {WorkspaceClient} from '../data/client';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {TaskDetail} from './TaskDetail';
import {TaskEditor} from './TaskEditor';

export function TaskPage({
  taskUuid,
  workspaceUuid,
  seriesUuid,
  pageNumber,
  canManage,
  editing,
  client,
}: {
  taskUuid: string;
  workspaceUuid: string;
  seriesUuid?: string;
  pageNumber?: number;
  canManage: boolean;
  editing: boolean;
  client: WorkspaceClient;
}) {
  const load = useCallback(() => client.getTask(taskUuid), [client, taskUuid]);
  const request = useRequest(load);
  const {state} = request;

  if (state.status === 'loading') {
    return (
      <Card>
        <Loading>{messages.tasks.loadingTask}</Loading>
      </Card>
    );
  }
  if (state.status === 'error') {
    return (
      <Card>
        <TaskHeading
          title={messages.tasks.loadFailed}
          workspaceUuid={workspaceUuid}
          seriesUuid={seriesUuid}
        />
        <ErrorNotice error={state.error} retry={request.retry} />
      </Card>
    );
  }
  if (!state.data) {
    return (
      <Card>
        <TaskHeading
          title={messages.tasks.notFound}
          workspaceUuid={workspaceUuid}
          seriesUuid={seriesUuid}
        />
      </Card>
    );
  }
  return editing && canManage ? (
    <TaskEditor
      task={state.data}
      client={client}
      workspaceUuid={workspaceUuid}
      returnSeriesUuid={seriesUuid}
    />
  ) : (
    <TaskDetail
      task={state.data}
      client={client}
      workspaceUuid={workspaceUuid}
      seriesUuid={seriesUuid}
      pageNumber={pageNumber}
      canManage={canManage}
      onUpdate={request.setData}
    />
  );
}
