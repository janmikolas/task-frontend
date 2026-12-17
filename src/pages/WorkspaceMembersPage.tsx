import {useCallback, useId, useState, type FormEvent} from 'react';
import {Button, ButtonLink} from '../components/Button';
import {Card} from '../components/Card';
import {AlertNotice, ErrorNotice, Loading} from '../components/Feedback';
import {Field} from '../components/Field';
import {MemberRolePicker} from '../components/MemberRolePicker';
import {Pagination} from '../components/Pagination';
import {TaskHeading} from '../components/TaskHeading';
import type {Page, WorkspaceClient, WorkspaceMember, WorkspaceMemberRole} from '../data/client';
import {useAction} from '../hooks/useAction';
import {useRequest} from '../hooks/useRequest';
import {messages} from '../i18n';
import {routes} from '../routes';

type InvitationResult =
  | {status: 'existing'; member: WorkspaceMember}
  | {status: 'added'; username: string};

export function WorkspaceMembersPage({
  client,
  workspaceUuid,
  seriesUuid,
  pageNumber,
  memberUsername,
}: {
  client: WorkspaceClient;
  workspaceUuid: string;
  seriesUuid?: string;
  pageNumber?: number;
  memberUsername?: string;
}) {
  const load = useCallback(
    () => client.listMembers(pageNumber, memberUsername),
    [client, pageNumber, memberUsername]
  );
  const {state, retry, setData} = useRequest(load);
  const action = useAction();
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<WorkspaceMemberRole>('viewer');
  const [invitation, setInvitation] = useState<InvitationResult>();
  const roleId = useId();
  const trimmedUsername = username.trim();
  const validUsername = /^[a-zA-Z0-9._-]{3,30}$/.test(trimmedUsername);
  const canAdd = validUsername && !action.pending && state.status !== 'loading';
  const duplicate = invitation?.status === 'existing' ? invitation.member : undefined;
  const duplicateVisible =
    duplicate &&
    state.status === 'success' &&
    state.data.items.some((member) => member.username === duplicate.username);

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAdd) return;
    setInvitation(undefined);

    void action.run(
      async (): Promise<InvitationResult> => {
        const [existing] = (await client.listMembers(undefined, trimmedUsername)).items;
        if (existing) return {status: 'existing', member: existing};

        await client.addMember(trimmedUsername, role);
        const [updated] = (await client.listMembers(undefined, trimmedUsername)).items;
        // An intervening invitation can leave this account with a different role.
        if (updated && updated.role !== role) return {status: 'existing', member: updated};
        return {status: 'added', username: trimmedUsername};
      },
      (result) => {
        setInvitation(result);
        if (result.status === 'existing') return;
        setUsername('');
        setRole('viewer');
        retry();
      }
    );
  }

  function changeMemberRole(
    page: Page<WorkspaceMember>,
    username: string,
    role: WorkspaceMemberRole
  ) {
    void action.run(
      () => client.updateMemberRole(username, role),
      () =>
        setData({
          ...page,
          items: page.items.map((member) =>
            member.username === username ? {...member, role} : member
          ),
        })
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
      <form className="mb-6" onSubmit={addMember}>
        <Field label={messages.members.registeredUsername} required>
          {(control) => (
            <input
              {...control}
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                setInvitation(undefined);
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
              inField
              onChange={setRole}
            />
          )}
        </Field>
        {duplicate && (
          <AlertNotice>
            <p role="alert">{messages.members.alreadyMember(duplicate.username)}</p>
            {duplicate.role !== 'owner' && (
              <ButtonLink
                variant="secondary"
                href={
                  duplicateVisible
                    ? `#${roleId}-${duplicate.username}`
                    : routes.members(workspaceUuid, seriesUuid, undefined, duplicate.username)
                }
                onClick={(event) => {
                  if (!duplicateVisible) return;
                  event.preventDefault();
                  document.getElementById(`${roleId}-${duplicate.username}`)?.focus();
                }}
              >
                {messages.members.changeRole}
              </ButtonLink>
            )}
          </AlertNotice>
        )}
        {invitation?.status === 'added' && (
          <p className="my-[1em]" role="status">
            {messages.members.added(invitation.username)}
          </p>
        )}
        <Button type="submit" disabled={!canAdd}>
          {messages.members.add}
        </Button>
      </form>
      {state.status === 'loading' && <Loading>{messages.members.loading}</Loading>}
      {state.status === 'error' && <ErrorNotice error={state.error} retry={retry} />}
      {memberUsername && (
        <ButtonLink variant="secondary" href={routes.members(workspaceUuid, seriesUuid)}>
          {messages.members.all}
        </ButtonLink>
      )}
      {state.status === 'success' && (
        <>
          {state.data.items.length === 0 && (
            <p className="my-[1em] text-ui text-muted">{messages.members.emptyPage}</p>
          )}
          <ul className="my-[1em]">
            {state.data.items.map((member) => (
              <li
                className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-t border-divider"
                key={member.username}
              >
                <span>{member.username}</span>
                {member.role === 'owner' ? (
                  <span className="text-ui text-muted">{messages.members.roles.owner}</span>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <MemberRolePicker
                      id={`${roleId}-${member.username}`}
                      label={messages.members.roleFor(member.username)}
                      value={member.role}
                      disabled={action.pending}
                      autoFocus={memberUsername === member.username}
                      onChange={(role) => changeMemberRole(state.data, member.username, role)}
                    />
                    <Button
                      className="mobile:flex-auto"
                      variant="secondary"
                      disabled={action.pending}
                      onClick={() =>
                        void action.run(
                          () => client.removeMember(member.username),
                          () => {
                            setInvitation(undefined);
                            retry();
                          }
                        )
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
          <Pagination
            page={pageNumber}
            hasPrevious={state.data.hasPrevious}
            hasNext={state.data.hasNext}
            href={(page) => routes.members(workspaceUuid, seriesUuid, page, memberUsername)}
          />
        </>
      )}
    </Card>
  );
}
