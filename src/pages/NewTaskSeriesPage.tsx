import {Card} from '../components/Card';
import {TaskHeading} from '../components/TaskHeading';
import {TaskSeriesForm} from '../components/TaskSeriesForm';
import type {WorkspaceClient} from '../data/client';
import {messages} from '../i18n';
import {navigate, routes} from '../routes';

export function NewTaskSeriesPage({
  client,
  workspaceUuid,
  seriesUuid,
  fromManage,
}: {
  client: WorkspaceClient;
  workspaceUuid: string;
  seriesUuid?: string;
  fromManage: boolean;
}) {
  const returnHref = fromManage
    ? routes.taskSeries(workspaceUuid, seriesUuid)
    : routes.workspace(workspaceUuid, seriesUuid);

  return (
    <Card>
      <TaskHeading
        title={messages.series.addTitle}
        workspaceUuid={workspaceUuid}
        seriesUuid={seriesUuid}
        back={{href: returnHref, label: fromManage ? messages.series.back : messages.tasks.back}}
      />
      <TaskSeriesForm
        client={client}
        onCancel={() => navigate(returnHref)}
        onCreated={(series) =>
          navigate(fromManage ? returnHref : routes.workspace(workspaceUuid, series.uuid))
        }
      />
    </Card>
  );
}
