import {messages} from '../i18n';
import {ApiError, type ApiRequestInit} from './apiFetch';
import type {Page, TaskClient} from './client';
import {
  getApiAuthMe,
  postApiAuthLogin,
  postApiAuthLogout,
  postApiAuthRegister,
} from './generated/authentication';
import {
  deleteApiWorkspaceTasksDelete,
  getApiWorkspaceTasksGet,
  getApiWorkspaceTasksHistory,
  getApiWorkspaceTasksList,
  getApiWorkspaceTaskSeriesList,
  patchApiWorkspaceTasksUpdate,
  patchApiWorkspaceTaskSeriesRename,
  postApiWorkspaceTasksCreate,
  postApiWorkspaceTaskSeriesCreate,
} from './generated/tasks';
import {
  deleteApiWorkspaceMembersRemove,
  getApiWorkspaceList,
  getApiWorkspaceMembersList,
  patchApiWorkspaceMembersUpdateRole,
  putApiWorkspaceMembersAdd,
} from './generated/workspaces';

function hasStatus(error: unknown, status: number): boolean {
  return error instanceof ApiError && error.status === status;
}

async function loadPage<T>(load: (options: ApiRequestInit) => Promise<T[]>): Promise<Page<T>> {
  let links = '';
  const items = await load({
    onResponse: (headers) => {
      links = headers.get('Link') ?? '';
    },
  });
  return {
    items,
    hasPrevious: links.includes('; rel="prev"'),
    hasNext: links.includes('; rel="next"'),
  };
}

export const httpClient: TaskClient = {
  async getSession() {
    try {
      return await getApiAuthMe();
    } catch (error) {
      if (!hasStatus(error, 401)) throw error;
      return null;
    }
  },
  async login(credentials) {
    await postApiAuthLogin(credentials);
    return getApiAuthMe();
  },
  register: (credentials) => postApiAuthRegister(credentials),
  async logout() {
    try {
      await postApiAuthLogout();
    } catch (error) {
      if (!hasStatus(error, 401)) throw error;
    }
  },
  listWorkspaces: () => getApiWorkspaceList(),
  workspace(workspaceUuid) {
    return {
      listTasks: (seriesUuid, page) =>
        loadPage((options) => getApiWorkspaceTasksList(workspaceUuid, {seriesUuid, page}, options)),
      async getTask(uuid) {
        try {
          return await getApiWorkspaceTasksGet(workspaceUuid, uuid);
        } catch (error) {
          if (hasStatus(error, 404)) return null;
          throw error;
        }
      },
      async createTask(fields, seriesUuid) {
        await postApiWorkspaceTasksCreate(workspaceUuid, {...fields, seriesUuid});
      },
      listTaskHistory: (uuid, page) =>
        loadPage((options) => getApiWorkspaceTasksHistory(workspaceUuid, uuid, {page}, options)),
      updateTask: (uuid, fields, version) =>
        patchApiWorkspaceTasksUpdate(workspaceUuid, uuid, fields, {
          headers: {'If-Match': `"${version}"`},
        }),
      setTaskCompleted: (uuid, done) => patchApiWorkspaceTasksUpdate(workspaceUuid, uuid, {done}),
      deleteTask: (uuid) => deleteApiWorkspaceTasksDelete(workspaceUuid, uuid),
      listTaskSeries: () => getApiWorkspaceTaskSeriesList(workspaceUuid),
      createTaskSeries: (prefix, name) =>
        postApiWorkspaceTaskSeriesCreate(workspaceUuid, {prefix, name}),
      renameTaskSeries: (uuid, name) =>
        patchApiWorkspaceTaskSeriesRename(workspaceUuid, uuid, {name}),
      listMembers: (page, username) =>
        loadPage((options) => getApiWorkspaceMembersList(workspaceUuid, {page, username}, options)),
      async addMember(username, role) {
        try {
          await putApiWorkspaceMembersAdd(workspaceUuid, username, {role});
        } catch (error) {
          if (hasStatus(error, 404)) throw new Error(messages.errors.accountOrWorkspaceNotFound);
          throw error;
        }
      },
      updateMemberRole: (username, role) =>
        patchApiWorkspaceMembersUpdateRole(workspaceUuid, username, {role}),
      removeMember: (username) => deleteApiWorkspaceMembersRemove(workspaceUuid, username),
    };
  },
};
