import {useId, useState, type FormEvent} from 'react';
import {Button, ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {ErrorNotice, Loading} from '../components/Feedback';
import {Field} from '../components/Field';
import {MemberRolePicker} from '../components/MemberRolePicker';
import {TaskHeading} from '../components/TaskHeading';
import type {WorkspaceClient, WorkspaceMember, WorkspaceMemberRole} from '../data/client';
import {useAction} from '../hooks/useAction';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';

export function WorkspaceMembersPage({
  client,
  workspaceUuid,
  seriesUuid,
}: {
  client: WorkspaceClient;
  workspaceUuid: string;
  seriesUuid?: string;
}) {
  const {state, retry, setData} = useRequest(client.listMembers);
  const action = useAction();
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<WorkspaceMemberRole>('viewer');
  const [duplicateUsername, setDuplicateUsername] = useState<string>();
  const roleId = useId();
  const trimmedUsername = username.trim();
  const validUsername = /^[a-zA-Z0-9._-]{3,30}$/.test(trimmedUsername);
  const canAdd = validUsername && !action.pending && state.status !== 'loading';
  const duplicate =
    state.status === 'success'
      ? state.data.find((member) => member.username === duplicateUsername)
      : undefined;

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAdd) return;
    setDuplicateUsername(undefined);

    void action.run(
      async () => {
        const members = await client.listMembers();
        if (members.some((member) => member.username === trimmedUsername)) {
          return {members, alreadyMember: true};
        }

        await client.addMember(trimmedUsername, role);
        const updated = await client.listMembers();
        // An intervening invitation can leave this account with a different role.
        const alreadyMember = updated.some(
          (member) => member.username === trimmedUsername && member.role !== role
        );
        return {members: updated, alreadyMember};
      },
      ({members, alreadyMember}) => {
        setData(members);
        if (alreadyMember) {
          setDuplicateUsername(trimmedUsername);
          return;
        }
        setUsername('');
        setRole('viewer');
      }
    );
  }

  function changeMemberRole(
    members: WorkspaceMember[],
    username: string,
    role: WorkspaceMemberRole
  ) {
    void action.run(
      () => client.updateMemberRole(username, role),
      () =>
        setData(
          members.map((member) => (member.username === username ? {...member, role} : member))
        )
    );
  }

  return (
    <Card>
      <TaskHeading
        title={messages.members.title}
        workspaceUuid={workspaceUuid}
        seriesUuid={seriesUuid}
      />
      <ErrorNotice error={action.error} />
      <form className="member-form" onSubmit={addMember}>
        <Field label={messages.members.registeredUsername} required>
          {(control) => (
            <input
              {...control}
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                setDuplicateUsername(undefined);
              }}
              disabled={action.pending}
            />
          )}
        </Field>
        <Field label={messages.members.role}>
          {(control) => (
            <MemberRolePicker
              id={control.id}
              value={role}
              disabled={action.pending}
              onChange={setRole}
            />
          )}
        </Field>
        {duplicate && (
          <div className="error-notice">
            <p role="alert">{messages.members.alreadyMember(duplicate.username)}</p>
            {duplicate.role !== 'owner' && (
              <ButtonLink
                variant="secondary"
                href={`#${roleId}-${duplicate.username}`}
                onClick={(event) => {
                  event.preventDefault();
                  document.getElementById(`${roleId}-${duplicate.username}`)?.focus();
                }}
              >
                {messages.members.changeRole}
              </ButtonLink>
            )}
          </div>
        )}
        <Button type="submit" disabled={!canAdd}>
          {messages.members.add}
        </Button>
      </form>
      {state.status === 'loading' && <Loading>{messages.members.loading}</Loading>}
      {state.status === 'error' && <ErrorNotice error={state.error} retry={retry} />}
      {state.status === 'success' && (
        <ul className="members-list">
          {state.data.map((member) => (
            <li key={member.username}>
              <span>{member.username}</span>
              {member.role === 'owner' ? (
                <span className="muted">{messages.members.roles.owner}</span>
              ) : (
                <div className="workspace-actions">
                  <MemberRolePicker
                    id={`${roleId}-${member.username}`}
                    label={messages.members.roleFor(member.username)}
                    value={member.role}
                    disabled={action.pending}
                    onChange={(role) => changeMemberRole(state.data, member.username, role)}
                  />
                  <Button
                    variant="secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() => client.removeMember(member.username), retry)
                    }
                    aria-label={messages.members.removeAccount(member.username)}
                  >
                    {messages.members.remove}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
