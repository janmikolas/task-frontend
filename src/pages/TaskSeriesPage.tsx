import {useState, type FormEvent} from 'react';
import {Button, ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {ErrorNotice, Loading} from '../components/Feedback';
import {Field} from '../components/Field';
import {Icon} from '../components/Icon';
import {TaskHeading} from '../components/TaskHeading';
import {SERIES_NAME_MAX_LENGTH, seriesNameLength} from '../components/TaskSeriesForm';
import type {WorkspaceClient} from '../data/client';
import {useAction} from '../hooks/useAction';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {routes} from '../routes';

export function TaskSeriesPage({
  client,
  workspaceUuid,
  seriesUuid,
}: {
  client: WorkspaceClient;
  workspaceUuid: string;
  seriesUuid?: string;
}) {
  const request = useRequest(client.listTaskSeries);
  const action = useAction();
  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const nameLength = seriesNameLength(draftName);
  const nameTooLong = nameLength > SERIES_NAME_MAX_LENGTH;
  const canRename = nameLength > 0 && !nameTooLong && !action.pending;

  function renameSeries(event: FormEvent<HTMLFormElement>, uuid: string) {
    event.preventDefault();
    if (!canRename) return;

    void action.run(
      () => client.renameTaskSeries(uuid, draftName.trim()),
      () => {
        setEditingUuid(null);
        request.retry();
      }
    );
  }

  return (
    <Card>
      <div className="mb-4 flex items-start justify-between gap-3 mobile:flex-col mobile:items-stretch">
        <TaskHeading
          className="min-w-0"
          title={messages.series.label}
          workspaceUuid={workspaceUuid}
          seriesUuid={seriesUuid}
        />
        <ButtonLink href={routes.newTaskSeries(workspaceUuid, seriesUuid, 'manage')}>
          {messages.series.addTitle} <Icon name="add" />
        </ButtonLink>
      </div>
      <ErrorNotice error={action.error} />
      {request.state.status === 'loading' && <Loading>{messages.series.loading}</Loading>}
      {request.state.status === 'error' && (
        <ErrorNotice error={request.state.error} retry={request.retry} />
      )}
      {request.state.status === 'success' && (
        <ul className="my-[1em]">
          {request.state.data.map((series) => {
            const exampleKey = `${series.prefix}${'1'.padStart(series.digitCount, '0')}`;
            return (
              <li
                className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-t border-divider"
                key={series.uuid}
              >
                <div className="grid gap-0.5 py-2 wrap-anywhere">
                  <strong>{series.name}</strong>
                  <span className="text-ui text-muted">
                    {series.isDefault ? messages.series.defaultExampleKey(exampleKey) : exampleKey}
                  </span>
                </div>
                {editingUuid === series.uuid ? (
                  <form
                    className="basis-full pb-3"
                    onSubmit={(event) => renameSeries(event, series.uuid)}
                  >
                    <Field
                      label={messages.series.name}
                      required
                      error={
                        nameTooLong ? messages.common.maxLength(SERIES_NAME_MAX_LENGTH) : undefined
                      }
                    >
                      {(control) => (
                        <input
                          {...control}
                          value={draftName}
                          onChange={(event) => setDraftName(event.target.value)}
                          disabled={action.pending}
                        />
                      )}
                    </Field>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        className="mobile:flex-auto"
                        variant="secondary"
                        disabled={action.pending}
                        onClick={() => setEditingUuid(null)}
                      >
                        {messages.common.cancel}
                      </Button>
                      <Button
                        className="mobile:flex-auto"
                        type="submit"
                        disabled={!canRename || draftName.trim() === series.name}
                      >
                        {messages.series.saveName}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <Button
                    variant="secondary"
                    aria-label={messages.series.renameSeries(series.name)}
                    disabled={action.pending}
                    onClick={() => {
                      action.clearError();
                      setDraftName(series.name);
                      setEditingUuid(series.uuid);
                    }}
                  >
                    {messages.series.rename}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
