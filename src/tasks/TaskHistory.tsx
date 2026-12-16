import {useCallback} from 'react';
import {ErrorNotice, Loading} from '../components/Feedback';
import type {WorkspaceClient} from '../data/client';
import type {TaskChange} from '../data/generated/models';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';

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

export function TaskHistory({client, taskUuid}: {client: WorkspaceClient; taskUuid: string}) {
  const load = useCallback(() => client.listTaskHistory(taskUuid), [client, taskUuid]);
  const {state, retry} = useRequest(load);

  return (
    <section className="task-history" aria-labelledby="task-history-title">
      <h2 id="task-history-title">{messages.history.title}</h2>
      {state.status === 'loading' && <Loading>{messages.history.loading}</Loading>}
      {state.status === 'error' && <ErrorNotice error={state.error} retry={retry} />}
      {state.status === 'success' &&
        (state.data.length ? (
          <ol className="task-history__entries">
            {state.data.map((revision) => (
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
          <p className="muted">{messages.history.empty}</p>
        ))}
    </section>
  );
}
