import {act, renderHook, waitFor} from '@testing-library/react';
import {
  goToTasks,
  navigate,
  restoreLegacyRoute,
  routes,
  useRoute,
  warnBeforeLeaving,
  type Route,
} from '../src/routes';

afterEach(() => {
  window.history.replaceState(null, '', '/');
  jest.restoreAllMocks();
});

const locations: [string, Route][] = [
  ['/login', {page: 'login'}],
  ['/register', {page: 'register'}],
  ['/app', {page: 'tasks'}],
  ['/app?page=2', {page: 'tasks', pageNumber: 2}],
  ['/app?page=0', {page: 'tasks'}],
  ['/new', {page: 'new'}],
  ['/workspaces/team%2Fwest', {page: 'tasks', workspaceUuid: 'team/west', seriesUuid: undefined}],
  ['/workspaces/team/new?series=s%261', {page: 'new', workspaceUuid: 'team', seriesUuid: 's&1'}],
  [
    '/workspaces/team/members?series=',
    {page: 'members', workspaceUuid: 'team', seriesUuid: undefined},
  ],
  [
    '/workspaces/team/members?series=s&page=2&username=Bob',
    {page: 'members', workspaceUuid: 'team', seriesUuid: 's', pageNumber: 2, memberUsername: 'Bob'},
  ],
  [
    '/workspaces/team/task-series',
    {page: 'task-series', workspaceUuid: 'team', seriesUuid: undefined},
  ],
  [
    '/workspaces/team/task-series/new?series=s&from=manage',
    {page: 'task-series/new', workspaceUuid: 'team', seriesUuid: 's', fromManage: true},
  ],
  [
    '/workspaces/team/task-series/new',
    {page: 'task-series/new', workspaceUuid: 'team', seriesUuid: undefined, fromManage: false},
  ],
  [
    '/workspaces/team/detail/task%2Fone?series=s',
    {page: 'detail', workspaceUuid: 'team', uuid: 'task/one', seriesUuid: 's'},
  ],
  ['/edit/task', {page: 'edit', workspaceUuid: undefined, uuid: 'task', seriesUuid: undefined}],
  [
    '/workspaces/team/detail/task?series=s&page=3',
    {page: 'detail', workspaceUuid: 'team', uuid: 'task', seriesUuid: 's', pageNumber: 3},
  ],
  ['/workspaces/%ZZ', {page: 'unknown'}],
  ['/workspaces/team/detail/%ZZ', {page: 'unknown'}],
  ['/missing', {page: 'unknown'}],
];

test.each(locations)('reads route %s', (path, expected) => {
  window.history.replaceState(null, '', path);
  const {result} = renderHook(useRoute);
  expect(result.current).toStrictEqual(expected);
});

test('builds encoded links for tasks, roles and series', () => {
  expect(routes.workspace('team/west', 's&1')).toBe('/workspaces/team%2Fwest?series=s%261');
  expect(routes.workspace('team/west', 's&1', 2)).toBe(
    '/workspaces/team%2Fwest?series=s%261&page=2'
  );
  expect(routes.newTask('team')).toBe('/workspaces/team/new');
  expect(routes.members('team', 's')).toBe('/workspaces/team/members?series=s');
  expect(routes.members('team', undefined, 2)).toBe('/workspaces/team/members?page=2');
  expect(routes.members('team', undefined, undefined, 'Bob')).toBe(
    '/workspaces/team/members?username=Bob'
  );
  expect(routes.taskSeries('team')).toBe('/workspaces/team/task-series');
  expect(routes.newTaskSeries('team')).toBe('/workspaces/team/task-series/new');
  expect(routes.newTaskSeries('team', undefined, 'manage')).toBe(
    '/workspaces/team/task-series/new?from=manage'
  );
  expect(routes.newTaskSeries('team', 's&1', 'manage')).toBe(
    '/workspaces/team/task-series/new?series=s%261&from=manage'
  );
  expect(routes.detail('team', 'task/one', 's')).toBe(
    '/workspaces/team/detail/task%2Fone?series=s'
  );
  expect(routes.edit('team', 'task/one')).toBe('/workspaces/team/edit/task%2Fone');
});

test('updates the route for app links and browser history without adding duplicate entries', () => {
  window.history.replaceState(null, '', '/app');
  const {result, unmount} = renderHook(useRoute);
  const pushState = jest.spyOn(window.history, 'pushState');
  const removeListener = jest.spyOn(window, 'removeEventListener');

  act(() => navigate('/app'));
  expect(pushState).not.toHaveBeenCalled();

  act(() => goToTasks('team', 'series'));
  expect(result.current).toStrictEqual({
    page: 'tasks',
    workspaceUuid: 'team',
    seriesUuid: 'series',
  });
  expect(pushState).toHaveBeenCalledTimes(1);

  act(() => {
    window.history.replaceState(null, '', '/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(result.current).toEqual({page: 'login'});

  unmount();
  expect(removeListener).toHaveBeenCalledWith('popstate', expect.any(Function));
  expect(removeListener).toHaveBeenCalledWith('task:navigate', expect.any(Function));
});

test('keeps the active route when leaving through browser history is declined', async () => {
  window.history.replaceState(null, '', '/app');
  navigate('/edit/task');
  const {result} = renderHook(useRoute);
  const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  const stop = warnBeforeLeaving('Leave without saving?');

  try {
    window.history.back();
    await waitFor(() => {
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(window.location.pathname).toBe('/edit/task');
    });
    expect(result.current.page).toBe('edit');

    window.history.back();
    await waitFor(() => expect(result.current.page).toBe('tasks'));
    expect(confirm).toHaveBeenCalledTimes(2);
  } finally {
    stop();
  }
});

test('rewrites legacy hashes in place and leaves other hashes intact', () => {
  const count = window.history.length;
  for (const path of ['/#section', '/app#/register']) {
    window.history.replaceState({draft: true}, '', path);
    restoreLegacyRoute();
    expect(window.location.pathname + window.location.hash).toBe(path);
  }

  window.history.replaceState({draft: true}, '', '/#/detail/task');
  restoreLegacyRoute();
  expect(window.location.pathname).toBe('/detail/task');
  expect(window.location.hash).toBe('');
  expect(window.history.state).toEqual({draft: true});
  expect(window.history).toHaveLength(count);

  window.history.replaceState(null, '', '/app#section');
  navigate('/app', {replace: true});
  expect(window.location.hash).toBe('');
});
