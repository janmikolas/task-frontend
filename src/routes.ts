import {useSyncExternalStore} from 'react';

const navigationEvent = 'task:navigate';
const beforeNavigationEvent = 'task:before-navigate';
const historyPositionKey = 'taskNavigationPosition';
let allowHistoryChange: (() => boolean) | null = null;

function historyPosition(): number {
  return window.history.state?.[historyPositionKey] ?? 0;
}

export function confirmNavigation() {
  return window.dispatchEvent(new Event(beforeNavigationEvent, {cancelable: true}));
}

export function warnBeforeLeaving(message: string) {
  const editorPosition = historyPosition();

  function beforeNavigation(event: Event) {
    if (!window.confirm(message)) event.preventDefault();
  }

  function beforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault();
    event.returnValue = true;
  }

  allowHistoryChange = () => {
    const distance = editorPosition - historyPosition();
    if (!distance || confirmNavigation()) return true;

    // Keep the editor mounted while returning to its original history entry.
    window.history.go(distance);
    return false;
  };

  window.addEventListener(beforeNavigationEvent, beforeNavigation);
  window.addEventListener('beforeunload', beforeUnload);
  return () => {
    window.removeEventListener(beforeNavigationEvent, beforeNavigation);
    window.removeEventListener('beforeunload', beforeUnload);
    allowHistoryChange = null;
  };
}

function workspacePath(uuid: string) {
  return `/workspaces/${encodeURIComponent(uuid)}`;
}

function withSeries(path: string, seriesUuid?: string) {
  return seriesUuid ? `${path}?series=${encodeURIComponent(seriesUuid)}` : path;
}

export const routes = {
  login: '/login',
  register: '/register',
  tasks: '/app',
  workspace: (workspaceUuid: string, seriesUuid?: string) =>
    withSeries(workspacePath(workspaceUuid), seriesUuid),
  newTask: (workspaceUuid: string, seriesUuid?: string) =>
    withSeries(`${workspacePath(workspaceUuid)}/new`, seriesUuid),
  members: (workspaceUuid: string, seriesUuid?: string) =>
    withSeries(`${workspacePath(workspaceUuid)}/members`, seriesUuid),
  taskSeries: (workspaceUuid: string, seriesUuid?: string) =>
    withSeries(`${workspacePath(workspaceUuid)}/task-series`, seriesUuid),
  newTaskSeries: (workspaceUuid: string, seriesUuid?: string, from?: 'manage') => {
    const query = new URLSearchParams();
    if (seriesUuid) query.set('series', seriesUuid);
    if (from) query.set('from', from);

    const path = `${workspacePath(workspaceUuid)}/task-series/new`;
    const search = query.toString();
    return search ? `${path}?${search}` : path;
  },
  detail: (workspaceUuid: string, uuid: string, seriesUuid?: string) =>
    withSeries(`${workspacePath(workspaceUuid)}/detail/${encodeURIComponent(uuid)}`, seriesUuid),
  edit: (workspaceUuid: string, uuid: string, seriesUuid?: string) =>
    withSeries(`${workspacePath(workspaceUuid)}/edit/${encodeURIComponent(uuid)}`, seriesUuid),
};

export type Route = {seriesUuid?: string} & (
  | {page: 'login' | 'register' | 'unknown'; workspaceUuid?: undefined}
  | {page: 'tasks' | 'new' | 'members' | 'task-series'; workspaceUuid?: string}
  | {page: 'task-series/new'; workspaceUuid: string; fromManage: boolean}
  | {page: 'detail' | 'edit'; workspaceUuid?: string; uuid: string}
);

function readLocation() {
  return window.location.pathname + window.location.search;
}

function subscribe(onChange: () => void) {
  function onHistoryChange() {
    if (allowHistoryChange?.() !== false) onChange();
  }

  window.addEventListener('popstate', onHistoryChange);
  window.addEventListener(navigationEvent, onChange);
  return () => {
    window.removeEventListener('popstate', onHistoryChange);
    window.removeEventListener(navigationEvent, onChange);
  };
}

export function useRoute(): Route {
  const [path, query] = useSyncExternalStore(subscribe, readLocation).split('?', 2);
  const params = new URLSearchParams(query);
  const seriesUuid = params.get('series') || undefined;
  switch (path) {
    case routes.login:
      return {page: 'login'};
    case routes.register:
      return {page: 'register'};
    case routes.tasks:
      return {page: 'tasks'};
    case '/new':
      return {page: 'new'};
  }

  try {
    const workspace = /^\/workspaces\/([^/]+)(?:\/(new|members|task-series(?:\/new)?))?$/.exec(
      path
    );
    if (workspace) {
      const workspaceUuid = decodeURIComponent(workspace[1]);
      const action = workspace[2];
      if (action === 'task-series/new') {
        return {
          page: action,
          workspaceUuid,
          seriesUuid,
          fromManage: params.get('from') === 'manage',
        };
      }
      const page =
        action === 'new' || action === 'members' || action === 'task-series' ? action : 'tasks';
      return {page, workspaceUuid, seriesUuid};
    }
    const task = /^\/(?:workspaces\/([^/]+)\/)?(detail|edit)\/([^/]+)$/.exec(path);
    if (task) {
      return {
        page: task[2] === 'detail' ? 'detail' : 'edit',
        workspaceUuid: task[1] ? decodeURIComponent(task[1]) : undefined,
        uuid: decodeURIComponent(task[3]),
        seriesUuid,
      };
    }
  } catch {
    return {page: 'unknown'};
  }
  return {page: 'unknown'};
}

export function restoreLegacyRoute() {
  const {pathname, hash} = window.location;
  if (pathname === '/' && hash.startsWith('#/')) navigate(hash.slice(1), {replace: true});
}

export function navigate(path: string, {replace = false, confirmed = false} = {}) {
  if (path === readLocation() && !window.location.hash) return;
  if (!confirmed && !confirmNavigation()) return;

  const url = window.location.origin + path;
  if (replace) window.history.replaceState(window.history.state, '', url);
  else window.history.pushState({[historyPositionKey]: historyPosition() + 1}, '', url);
  window.dispatchEvent(new Event(navigationEvent));
}

export function goToTasks(workspaceUuid: string, seriesUuid?: string) {
  navigate(routes.workspace(workspaceUuid, seriesUuid));
}
