import type {Workspace} from '../data/client';
import {messages} from '../i18n';
import {routes} from '../routes';
import {ContextPicker} from './ContextPicker';

function workspaceOption(workspace: Workspace) {
  return {
    id: workspace.uuid,
    label: messages.workspace.ownedBy(workspace.ownerUsername),
    href: routes.workspace(workspace.uuid),
  };
}

export function WorkspacePicker({
  workspaces,
  selected,
  inToolbar,
}: {
  workspaces: Workspace[];
  selected: Workspace;
  inToolbar?: boolean;
}) {
  return (
    <ContextPicker
      label={messages.workspace.label}
      menuLabel={messages.workspace.list}
      selected={workspaceOption(selected)}
      options={workspaces.map(workspaceOption)}
      inToolbar={inToolbar}
    />
  );
}
