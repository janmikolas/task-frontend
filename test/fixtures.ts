import type {Page, WorkspaceClient, TaskClient} from '../src/data/client';

export function resultPage<T>(items: T[], hasPrevious = false, hasNext = false): Page<T> {
  return {items, hasPrevious, hasNext};
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((fulfill, fail) => {
    resolve = fulfill;
    reject = fail;
  });
  return {promise, resolve, reject};
}

export function mockWorkspace(
  overrides: Partial<jest.Mocked<WorkspaceClient>> = {}
): jest.Mocked<WorkspaceClient> {
  return {
    listTasks: jest.fn().mockResolvedValue(resultPage([])),
    getTask: jest.fn().mockResolvedValue(null),
    listTaskHistory: jest.fn().mockResolvedValue(resultPage([])),
    createTask: jest.fn().mockResolvedValue(undefined),
    updateTask: jest.fn(),
    setTaskCompleted: jest.fn(),
    deleteTask: jest.fn().mockResolvedValue(undefined),
    listTaskSeries: jest.fn().mockResolvedValue([]),
    createTaskSeries: jest.fn(),
    renameTaskSeries: jest.fn(),
    listMembers: jest.fn().mockResolvedValue(resultPage([])),
    addMember: jest.fn().mockResolvedValue(undefined),
    updateMemberRole: jest.fn().mockResolvedValue(undefined),
    removeMember: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

export function mockClient(
  overrides: Partial<jest.Mocked<TaskClient>> = {}
): jest.Mocked<TaskClient> {
  return {
    getSession: jest.fn().mockResolvedValue(null),
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn().mockResolvedValue(undefined),
    listWorkspaces: jest.fn().mockResolvedValue([]),
    workspace: jest.fn().mockReturnValue(mockWorkspace()),
    ...overrides,
  };
}
