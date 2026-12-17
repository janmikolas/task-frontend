import type {
  Credentials,
  Task,
  TaskRevision,
  TaskSeries,
  User as ApiUser,
  Workspace,
  WorkspaceMember,
  WorkspaceMemberRoleInput,
} from './generated/models';

export type {Credentials, Task, TaskRevision, TaskSeries, Workspace, WorkspaceMember};
export type User = Pick<ApiUser, 'username'>;
export type TaskFields = Pick<Task, 'title' | 'description'>;
export type TaskEdits =
  | {title: string; description?: string}
  | {title?: string; description: string};
export type WorkspaceMemberRole = WorkspaceMemberRoleInput['role'];

export interface Page<T> {
  items: T[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface WorkspaceClient {
  listTasks(seriesUuid?: string, page?: number): Promise<Page<Task>>;
  getTask(uuid: string): Promise<Task | null>;
  listTaskHistory(uuid: string, page?: number): Promise<Page<TaskRevision>>;
  createTask(fields: TaskFields, seriesUuid?: string): Promise<void>;
  updateTask(uuid: string, fields: TaskEdits, version: number): Promise<Task>;
  setTaskCompleted(uuid: string, done: boolean): Promise<Task>;
  deleteTask(uuid: string): Promise<void>;
  listTaskSeries(): Promise<TaskSeries[]>;
  createTaskSeries(prefix: string, name?: string): Promise<TaskSeries>;
  renameTaskSeries(uuid: string, name: string): Promise<TaskSeries>;
  listMembers(page?: number, username?: string): Promise<Page<WorkspaceMember>>;
  addMember(username: string, role: WorkspaceMemberRole): Promise<void>;
  updateMemberRole(username: string, role: WorkspaceMemberRole): Promise<void>;
  removeMember(username: string): Promise<void>;
}

export interface TaskClient {
  getSession(): Promise<User | null>;
  login(credentials: Credentials): Promise<User>;
  register(credentials: Credentials): Promise<User>;
  logout(): Promise<void>;
  listWorkspaces(): Promise<Workspace[]>;
  workspace(uuid: string): WorkspaceClient;
}
