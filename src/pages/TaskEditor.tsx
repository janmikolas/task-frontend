import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Button, ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {ErrorNotice, Loading} from '../components/Feedback';
import {Field} from '../components/Field';
import {Icon} from '../components/Icon';
import {TaskHeading} from '../components/TaskHeading';
import type {Task, TaskFields, TaskSeries, WorkspaceClient} from '../data/client';
import {useAction} from '../hooks/useAction';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {navigate, routes, warnBeforeLeaving} from '../routes';
import {saveTaskEdits} from '../tasks/saveTaskEdits';
import {
  emptyTask,
  getTaskChanges,
  getTaskFormState,
  normalizeTaskFields,
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
} from '../tasks/taskForm';
import {taskSeriesLabel} from '../tasks/taskSeriesLabel';

interface TaskFormProps {
  client: WorkspaceClient;
  workspaceUuid: string;
  returnSeriesUuid?: string;
}

export function NewTaskPage({client, workspaceUuid, returnSeriesUuid}: TaskFormProps) {
  const request = useRequest(client.listTaskSeries);
  if (request.state.status === 'success') {
    return (
      <TaskEditor
        client={client}
        workspaceUuid={workspaceUuid}
        series={request.state.data}
        returnSeriesUuid={returnSeriesUuid}
      />
    );
  }

  return (
    <Card>
      <TaskHeading
        title={messages.tasks.newTask}
        workspaceUuid={workspaceUuid}
        seriesUuid={returnSeriesUuid}
      />
      {request.state.status === 'loading' ? (
        <Loading>{messages.series.loading}</Loading>
      ) : (
        <ErrorNotice error={request.state.error} retry={request.retry} />
      )}
    </Card>
  );
}

export function TaskEditor({
  task,
  client,
  workspaceUuid,
  returnSeriesUuid,
  series = [],
}: TaskFormProps & {task?: Task; series?: TaskSeries[]}) {
  const [savedTask, setSavedTask] = useState(task);
  const [conflict, setConflict] = useState<Task | null>(null);
  const conflictNotice = useRef<HTMLElement>(null);
  const saved = savedTask ?? emptyTask;
  const [draft, setDraft] = useState<TaskFields>(saved);
  const [titleTouched, setTitleTouched] = useState(false);
  const initialSeriesUuid =
    series.find((item) => item.uuid === returnSeriesUuid)?.uuid ??
    series.find((item) => item.isDefault)?.uuid;
  const [seriesUuid, setSeriesUuid] = useState(initialSeriesUuid);
  const action = useAction();
  const {changes, titleTooLong, descriptionTooLong} = getTaskFormState(draft, saved);
  const hasEdits = draft.title !== saved.title || draft.description !== saved.description;
  const hasDraft = hasEdits || seriesUuid !== initialSeriesUuid;
  const titleLengthError = titleTooLong
    ? messages.common.maxLength(TASK_TITLE_MAX_LENGTH)
    : undefined;
  const titleRequiredError =
    titleTouched && !draft.title.trim() ? messages.common.required : undefined;

  useEffect(() => {
    if (conflict) conflictNotice.current?.focus();
  }, [conflict]);

  useEffect(() => {
    if (hasDraft) return warnBeforeLeaving(messages.draft.confirmLeave);
  }, [hasDraft]);

  function finishSave(destinationSeriesUuid?: string) {
    navigate(routes.workspace(workspaceUuid, destinationSeriesUuid), {confirmed: true});
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changes || conflict) return;

    if (savedTask) {
      void action.run(
        () => saveTaskEdits(client, savedTask, changes),
        (latest) => {
          if (latest) setConflict(latest);
          else finishSave(returnSeriesUuid);
        }
      );
    } else {
      void action.run(
        () => client.createTask(normalizeTaskFields(draft), seriesUuid),
        () => finishSave(returnSeriesUuid ? seriesUuid : undefined)
      );
    }
  }

  function discard() {
    setDraft(saved);
    setTitleTouched(false);
    action.clearError();
  }

  function reviewLatest(latest: Task, keepDraft: boolean) {
    setDraft(keepDraft ? {...latest, ...getTaskChanges(draft, saved)} : latest);
    setSavedTask(latest);
    setTitleTouched(false);
    setConflict(null);
    action.clearError();
  }

  return (
    <Card>
      <TaskHeading
        title={savedTask?.title ?? messages.tasks.newTask}
        taskKey={savedTask?.key}
        workspaceUuid={workspaceUuid}
        seriesUuid={returnSeriesUuid}
      />
      <ErrorNotice error={action.error} />
      {conflict && (
        <section
          className="mt-6 border-t border-divider pt-4 wrap-anywhere"
          aria-labelledby="task-conflict-title"
          ref={conflictNotice}
          tabIndex={-1}
        >
          <h2 className="mb-2 text-ui font-bold" id="task-conflict-title">
            {messages.conflict.title}
          </h2>
          <p className="my-[1em]" role="alert">
            {messages.conflict.explanation}
          </p>
          <dl className="my-[1em]">
            <dt className="font-medium">{messages.conflict.savedName}</dt>
            <dd className="mb-2 whitespace-pre-wrap">{conflict.title}</dd>
            <dt className="font-medium">{messages.conflict.savedDescription}</dt>
            <dd className="mb-2 whitespace-pre-wrap">
              {conflict.description || messages.tasks.noDescription}
            </dd>
          </dl>
          <div className="mt-2 flex gap-3">
            <Button variant="secondary" onClick={() => reviewLatest(conflict, false)}>
              {messages.conflict.useSaved}
            </Button>
            <Button variant="secondary" onClick={() => reviewLatest(conflict, true)}>
              {messages.conflict.keepDraft}
            </Button>
          </div>
        </section>
      )}
      <form onSubmit={submit} noValidate aria-busy={action.pending}>
        <Field label={messages.tasks.name} required error={titleLengthError ?? titleRequiredError}>
          {(control) => (
            <input
              {...control}
              value={draft.title}
              onChange={(event) => setDraft({...draft, title: event.target.value})}
              onBlur={() => setTitleTouched(true)}
              disabled={action.pending}
            />
          )}
        </Field>
        {!task && series.length > 1 && (
          <Field label={messages.series.label}>
            {(control) => (
              <select
                {...control}
                className={`${control.className} text-[FieldText]`}
                value={seriesUuid}
                onChange={(event) => setSeriesUuid(event.target.value)}
                disabled={action.pending}
              >
                {series.map((item) => {
                  const label = taskSeriesLabel(item);
                  return (
                    <option key={item.uuid} value={item.uuid}>
                      {item.isDefault ? messages.series.defaultOption(label) : label}
                    </option>
                  );
                })}
              </select>
            )}
          </Field>
        )}
        <Field
          label={messages.tasks.optionalDescription}
          error={
            descriptionTooLong ? messages.common.maxLength(TASK_DESCRIPTION_MAX_LENGTH) : undefined
          }
        >
          {(control) => (
            <textarea
              {...control}
              className={`${control.className} min-h-24 resize-y`}
              value={draft.description}
              onChange={(event) => setDraft({...draft, description: event.target.value})}
              disabled={action.pending}
            />
          )}
        </Field>
        <div className="mt-2 flex justify-between gap-3 mobile:flex-col-reverse">
          {task ? (
            <Button
              variant="secondary"
              disabled={!hasEdits || action.pending || Boolean(conflict)}
              onClick={discard}
            >
              {messages.tasks.discardChanges}
            </Button>
          ) : (
            <ButtonLink
              variant="secondary"
              href={routes.workspace(workspaceUuid, returnSeriesUuid)}
            >
              {messages.common.cancel}
            </ButtonLink>
          )}
          <Button type="submit" disabled={!changes || action.pending || Boolean(conflict)}>
            {action.pending
              ? messages.tasks.saving
              : task
                ? messages.tasks.saveChanges
                : messages.tasks.create}
            <Icon name="forward" />
          </Button>
        </div>
      </form>
    </Card>
  );
}
