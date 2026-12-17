import {useCallback} from 'react';
import {ErrorNotice, Loading} from '../components/Feedback';
import {Pagination} from '../components/Pagination';
import type {WorkspaceClient} from '../data/client';
import type {TaskChange} from '../data/generated/models';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {routes} from '../routes';

const dateFormat = new Intl.DateTimeFormat(messages.locale, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function descriptionChange(change: TaskChange) {
  return (
    <details>
      <summary>{messages.history.descriptionChanged}</summary>
      <dl>
        <dt>{messages.history.before}</dt>
        <dd>{change.before || messages.tasks.noDescription}</dd>
        <dt>{messages.history.after}</dt>
        <dd>{change.after || messages.tasks.noDescription}</dd>
      </dl>
    </details>
  );
}

function changeSummary(change: TaskChange) {
  switch (change.field) {
    case 'done':
      return change.after ? messages.history.markedComplete : messages.history.markedIncomplete;
    case 'description':
      return descriptionChange(change);
    case 'title':
      return messages.history.nameChanged(
        <strong>{change.before}</strong>,
        <strong>{change.after}</strong>
      );
  }
}

export function TaskHistory({
  client,
  taskUuid,
  workspaceUuid,
  seriesUuid,
  pageNumber,
}: {
  client: WorkspaceClient;
  taskUuid: string;
  workspaceUuid: string;
  seriesUuid?: string;
  pageNumber?: number;
}) {
  const load = useCallback(
    () => client.listTaskHistory(taskUuid, pageNumber),
    [client, taskUuid, pageNumber]
  );
  const {state, retry} = useRequest(load);

  return (
    <section className="task-history" aria-labelledby="task-history-title">
      <h2 id="task-history-title">{messages.history.title}</h2>
      {state.status === 'loading' && <Loading>{messages.history.loading}</Loading>}
      {state.status === 'error' && <ErrorNotice error={state.error} retry={retry} />}
      {state.status === 'success' && (
        <>
          {state.data.items.length ? (
            <ol className="task-history__entries">
              {state.data.items.map((revision) => (
                <li key={revision.version}>
                  <p className="task-history__meta">
                    <strong>{revision.author}</strong>
                    <time dateTime={revision.changedAt}>
                      {dateFormat.format(new Date(revision.changedAt))}
                    </time>
                  </p>
                  {revision.changes.length ? (
                    <ul>
                      {revision.changes.map((change) => (
                        <li key={change.field}>{changeSummary(change)}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>{messages.history.created}</p>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">
              {state.data.hasPrevious ? messages.history.emptyPage : messages.history.empty}
            </p>
          )}
          <Pagination
            page={pageNumber}
            hasPrevious={state.data.hasPrevious}
            hasNext={state.data.hasNext}
            href={(page) => routes.detail(workspaceUuid, taskUuid, seriesUuid, page)}
          />
        </>
      )}
    </section>
  );
}
