import {messages} from '../i18n';
import {ApiError} from './apiFetch';
import type {
  Credentials,
  Page,
  Task,
  TaskRevision,
  User,
  WorkspaceClient,
  TaskClient,
} from './client';

const accountsKey = 'task.demo.accounts';
const sessionKey = 'task.demo.session';
export const demoUsername = 'Anette Black';

interface Account extends User {
  tasks: Task[];
  nextNumber: number;
  history?: Record<string, TaskRevision[]>;
}

type StoredTask = Omit<Task, 'uuid' | 'version'> & {uuid?: string; version?: number};
type StoredAccount = Omit<Account, 'tasks'> & {tasks: StoredTask[]};

const sampleTasks: StoredTask[] = [
  {
    key: 'TASK-1',
    title: 'Meeting with the contributors',
    description:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nam in tortor at purus pulvinar porta. Suspendisse eu ultrices neque, sed laoreet ante.',
    done: false,
  },
  {
    key: 'TASK-2',
    title: 'Work on the first book chapter',
    description:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vestibulum pulvinar fermentum.',
    done: false,
  },
  {
    key: 'TASK-3',
    title: 'Lunch with Eddie',
    description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    done: true,
  },
  {key: 'TASK-4', title: 'Meeting with Isabelle', description: '', done: true},
];

function readAccounts(): Account[] {
  try {
    const saved = localStorage.getItem(accountsKey);
    const accounts: StoredAccount[] = saved
      ? JSON.parse(saved)
      : [{username: demoUsername, tasks: sampleTasks, nextNumber: 5}];
    return accounts.map((account) => ({
      ...account,
      tasks: account.tasks.map((task) => ({
        ...task,
        uuid: task.uuid ?? task.key,
        version: task.version ?? 1,
      })),
    }));
  } catch {
    throw new Error(messages.demo.readDataFailed);
  }
}

function saveAccounts(accounts: Account[]) {
  try {
    localStorage.setItem(accountsKey, JSON.stringify(accounts));
  } catch {
    throw new Error(messages.demo.saveDataFailed);
  }
}

function findAccount(accounts: Account[], username: string) {
  return accounts.find((account) => account.username.toLowerCase() === username.toLowerCase());
}

function currentAccount(accounts: Account[]) {
  const username = sessionStorage.getItem(sessionKey);
  return username ? findAccount(accounts, username) : undefined;
}

function requireAccount(accounts: Account[]) {
  const account = currentAccount(accounts);
  if (!account) throw new Error(messages.demo.sessionEnded);
  return account;
}

function changeTasks<T>(change: (account: Account) => T): T {
  const accounts = readAccounts();
  const result = change(requireAccount(accounts));
  saveAccounts(accounts);
  return result;
}

function requireTask(account: Account, uuid: string) {
  const task = account.tasks.find((candidate) => candidate.uuid === uuid);
  if (!task) throw new Error(messages.demo.taskNotFound);
  return task;
}

function recordRevision(account: Account, task: Task, changes: TaskRevision['changes']) {
  const history = (account.history ??= {});
  history[task.uuid] = [
    {version: task.version, author: account.username, changedAt: new Date().toISOString(), changes},
    ...(history[task.uuid] ?? []),
  ];
}

function updateDemoTask(
  uuid: string,
  fields: Partial<Pick<Task, 'title' | 'description' | 'done'>>,
  version?: number
) {
  return changeTasks((account) => {
    const task = requireTask(account, uuid);
    if (version !== undefined && task.version !== version) {
      throw new ApiError(412, messages.demo.taskChanged);
    }

    const changes: TaskRevision['changes'] = [];
    for (const field of ['title', 'description', 'done'] as const) {
      const after = fields[field];
      if (after !== undefined && task[field] !== after) {
        changes.push({field, before: task[field], after});
      }
    }

    if (changes.length) {
      Object.assign(task, fields);
      task.version += 1;
      recordRevision(account, task, changes);
    }

    return task;
  });
}

function validateCredentials({username, password}: Credentials) {
  if (!username.trim() || !password) throw new Error(messages.demo.missingCredentials);
  return username.trim();
}

function startSession({username}: User): User {
  sessionStorage.setItem(sessionKey, username);
  return {username};
}

export const demoClient: TaskClient = {
  async getSession() {
    const account = currentAccount(readAccounts());
    return account ? {username: account.username} : null;
  },
  async login(credentials) {
    const username = validateCredentials(credentials);
    const account = findAccount(readAccounts(), username);
    if (!account) throw new Error(messages.demo.accountNotFound(demoUsername));
    return startSession(account);
  },
  async register(credentials) {
    const username = validateCredentials(credentials);
    const accounts = readAccounts();
    if (findAccount(accounts, username)) throw new Error(messages.demo.usernameTaken);
    const account = {username, tasks: [], nextNumber: 1};
    saveAccounts([...accounts, account]);
    return startSession(account);
  },
  async logout() {
    sessionStorage.removeItem(sessionKey);
  },
  async listWorkspaces() {
    const {username} = requireAccount(readAccounts());
    return [{uuid: 'demo', ownerUsername: username, role: 'owner'}];
  },
  workspace() {
    return demoWorkspace;
  },
};

function demoPage<T>(items: T[], page = 1): Page<T> {
  const size = 20;
  const offset = (page - 1) * size;
  return {
    items: items.slice(offset, offset + size),
    hasPrevious: page > 1,
    hasNext: offset + size < items.length,
  };
}

const demoWorkspace: WorkspaceClient = {
  async listTasks(_seriesUuid, page) {
    return demoPage(requireAccount(readAccounts()).tasks, page);
  },
  async getTask(uuid) {
    return requireAccount(readAccounts()).tasks.find((task) => task.uuid === uuid) ?? null;
  },
  async listTaskHistory(uuid, page) {
    const account = requireAccount(readAccounts());
    requireTask(account, uuid);
    return demoPage(account.history?.[uuid] ?? [], page);
  },
  async createTask(fields) {
    changeTasks((account) => {
      const key = `TASK-${account.nextNumber}`;
      const task = {...fields, uuid: crypto.randomUUID(), key, done: false, version: 1};
      account.tasks.push(task);
      account.nextNumber += 1;
      recordRevision(account, task, []);
    });
  },
  async updateTask(uuid, fields, version) {
    return updateDemoTask(uuid, fields, version);
  },
  async setTaskCompleted(uuid, done) {
    return updateDemoTask(uuid, {done});
  },
  async deleteTask(uuid) {
    changeTasks((account) => {
      account.tasks = account.tasks.filter((task) => task.uuid !== uuid);
      if (account.history) delete account.history[uuid];
    });
  },
  async listTaskSeries() {
    return [
      {uuid: 'demo-default-series', name: 'TASK', prefix: 'TASK-', digitCount: 1, isDefault: true},
    ];
  },
  async createTaskSeries() {
    throw new Error(messages.demo.customSeriesUnavailable);
  },
  async renameTaskSeries() {
    throw new Error(messages.demo.renameSeriesUnavailable);
  },
  async listMembers(page, username) {
    const account = requireAccount(readAccounts());
    const owner = {username: account.username, role: 'owner'} as const;
    return demoPage(username === undefined || username === owner.username ? [owner] : [], page);
  },
  async addMember() {
    throw new Error(messages.demo.sharingUnavailable);
  },
  async updateMemberRole() {
    throw new Error(messages.demo.sharingUnavailable);
  },
  async removeMember() {
    throw new Error(messages.demo.sharingUnavailable);
  },
};
