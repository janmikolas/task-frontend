import {useState, type FormEvent} from 'react';
import type {TaskSeries, WorkspaceClient} from '../data/client';
import {useAction} from '../hooks/useAction';
import {messages} from '../i18n';
import {Button} from './Button';
import {ErrorNotice} from './Feedback';
import {Field} from './Field';

const SERIES_CODE_MAX_LENGTH = 16;
export const SERIES_NAME_MAX_LENGTH = 80;

export function seriesNameLength(name: string) {
  return Array.from(name.trim()).length;
}

export function TaskSeriesForm({
  client,
  onCreated,
  onCancel,
}: {
  client: WorkspaceClient;
  onCreated: (series: TaskSeries) => void;
  onCancel: () => void;
}) {
  const action = useAction();
  const [prefix, setPrefix] = useState('');
  const [name, setName] = useState('');
  const code = prefix.trim();
  const validCode = /^[A-Za-z][A-Za-z0-9_-]*$/.test(code);
  const codeLengthError =
    code.length > SERIES_CODE_MAX_LENGTH
      ? messages.common.maxLength(SERIES_CODE_MAX_LENGTH)
      : undefined;
  const codeFormatError = code && !validCode ? messages.series.invalidCode : undefined;
  const codeError = codeLengthError ?? codeFormatError;
  const nameTooLong = seriesNameLength(name) > SERIES_NAME_MAX_LENGTH;
  const canCreate = validCode && !codeError && !nameTooLong && !action.pending;
  const defaultName = code.replace(/-+$/, '');

  function createSeries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;

    void action.run(() => client.createTaskSeries(code, name.trim() || undefined), onCreated);
  }

  return (
    <form onSubmit={createSeries} aria-busy={action.pending}>
      <ErrorNotice error={action.error} />
      <Field label={messages.series.code} required error={codeError}>
        {(control) => (
          <input
            {...control}
            name="prefix"
            value={prefix}
            placeholder={messages.series.exampleCode}
            onChange={(event) => setPrefix(event.target.value)}
            disabled={action.pending}
          />
        )}
      </Field>
      <Field
        label={messages.series.optionalName}
        error={nameTooLong ? messages.common.maxLength(SERIES_NAME_MAX_LENGTH) : undefined}
      >
        {(control) => (
          <input
            {...control}
            name="name"
            value={name}
            placeholder={defaultName || messages.series.exampleCode}
            onChange={(event) => setName(event.target.value)}
            disabled={action.pending}
          />
        )}
      </Field>
      <div className="mt-2 flex justify-between gap-3 mobile:flex-col-reverse">
        <Button variant="secondary" disabled={action.pending} onClick={onCancel}>
          {messages.common.cancel}
        </Button>
        <Button type="submit" disabled={!canCreate}>
          {messages.series.add}
        </Button>
      </div>
    </form>
  );
}
