import type {ReactNode} from 'react';
import type {TaskFieldErrorCode} from '../data/generated/models/taskFieldErrorCode';
import {TASK_DESCRIPTION_MAX_LENGTH, TASK_TITLE_MAX_LENGTH} from '../tasks/taskForm';

const retryTime = new Intl.RelativeTimeFormat('en-GB');

export const en = {
  locale: 'en-GB',
  app: {
    name: 'Task',
    home: 'Task home',
    loading: 'Loading Task…',
  },
  common: {
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    required: 'The field is mandatory',
    maxLength: (limit: number) => `Use up to ${limit} characters.`,
    tryAgain: 'Try again',
  },
  pagination: {
    label: 'Pagination',
    previous: 'Previous',
    next: 'Next',
    page: (page: number) => `Page ${page}`,
  },
  auth: {
    username: 'Username',
    password: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    login: 'Log in',
    loggingIn: 'Logging in…',
    logout: 'Log out',
    register: 'Register',
    registering: 'Registering…',
    loginTitle: 'It’s good to have you back!',
    loginIntro: 'Log in to Task to view and organise your tasks.',
    expiredTitle: 'Your session has expired',
    expiredIntro: 'Log in again to continue. Any unsaved changes will still be here.',
    resumeAccount: 'Log in to the same account to continue.',
    registerTitle: 'Create your account!',
    registerIntro: 'Welcome to Task! Pick a username and password to start organising your tasks.',
    switchToLogin: (link: ReactNode) => <>Already have an account? {link}</>,
    switchToRegister: (link: ReactNode) => <>Don’t have an account? {link}</>,
  },
  workspace: {
    label: 'Workspace',
    list: 'Workspaces',
    ownedBy: (username: string) => `${username}’s workspace`,
    loading: 'Loading workspaces…',
    unavailable: 'Workspace unavailable',
    back: 'Back to workspace',
  },
  members: {
    label: 'Members',
    title: 'Workspace members',
    loading: 'Loading members…',
    registeredUsername: 'Registered username',
    add: 'Add member',
    added: (username: string) => `${username} was added to this workspace.`,
    alreadyMember: (username: string) => `${username} is already a member of this workspace.`,
    changeRole: 'Go to role settings',
    all: 'All members',
    emptyPage: 'There are no members on this page.',
    remove: 'Remove',
    removeAccount: (username: string) => `Remove ${username}`,
    role: 'Role',
    roleFor: (username: string) => `Role for ${username}`,
    selectedRole: (label: string, role: string) => `${label}: ${role}`,
    roles: {owner: 'Owner', viewer: 'Viewer', editor: 'Editor'},
  },
  series: {
    label: 'Task series',
    loading: 'Loading task series…',
    all: 'All series',
    manage: 'Manage series',
    addTitle: 'Add task series',
    add: 'Add series',
    back: 'Back to task series',
    rename: 'Rename',
    renameSeries: (name: string) => `Rename ${name}`,
    code: 'Code',
    exampleCode: 'OPS',
    invalidCode: 'Start with a letter and use only letters, digits, underscores, or hyphens.',
    name: 'Name',
    optionalName: 'Name (Optional)',
    saveName: 'Save name',
    nameWithPrefix: (name: string, prefix: string) => `${name} (${prefix})`,
    defaultOption: (name: string) => `${name} (default)`,
    defaultExampleKey: (key: string) => `${key} · Default`,
  },
  tasks: {
    greeting: (firstName: string) => `Hello ${firstName}!`,
    loading: 'Loading tasks…',
    loadingTask: 'Loading task…',
    loadFailed: 'Could not load task',
    notFound: 'Task not found',
    back: 'Back to tasks',
    todo: 'To-do',
    completed: 'Completed',
    emptyTitle: 'You are amazing!',
    emptyDescription: 'There is no more task to do.',
    emptyPage: 'There are no to-do tasks on this page.',
    add: 'Add task',
    newTask: 'New task',
    create: 'Create task',
    name: 'Task name',
    optionalDescription: 'Description (Optional)',
    noDescription: 'No description.',
    saving: 'Saving…',
    saveChanges: 'Save changes',
    discardChanges: 'Discard changes',
    complete: 'Complete',
    markComplete: 'Mark as completed',
    markIncomplete: 'Mark as incomplete',
    completedCheckbox: (name: string) => `Completed: ${name}`,
    moreActions: (name: string) => `More actions for ${name}`,
  },
  draft: {
    confirmLeave: 'You have unsaved changes. Leave without saving?',
  },
  conflict: {
    title: 'A newer version of this task was saved',
    explanation: 'Your draft is still in the form. Review the saved values before you save again.',
    savedName: 'Saved task name',
    savedDescription: 'Saved description',
    useSaved: 'Use saved values',
    keepDraft: 'Keep my changes',
  },
  deleteConfirmation: {
    title: 'Delete this task?',
    description: (title: string) => `“${title}” will be permanently deleted.`,
    confirm: 'Yes, delete',
  },
  history: {
    title: 'Change history',
    loading: 'Loading change history…',
    empty: 'No changes recorded yet.',
    emptyPage: 'There are no changes on this page.',
    created: 'Created task',
    markedComplete: 'Marked as completed',
    markedIncomplete: 'Marked as incomplete',
    nameChanged: (before: ReactNode, after: ReactNode) => (
      <>
        Name changed from {before} to {after}
      </>
    ),
    descriptionChanged: 'Description changed',
    before: 'Before',
    after: 'After',
  },
  errors: {
    unexpected: 'Something went wrong. Please try again.',
    requestFailed: 'The request failed. Please try again.',
    taskFields: {
      task_title_invalid: 'Enter a task name.',
      task_title_too_long: `Use up to ${TASK_TITLE_MAX_LENGTH} characters for the task name.`,
      task_description_invalid: 'Enter a valid task description.',
      task_description_too_long: `Use up to ${TASK_DESCRIPTION_MAX_LENGTH} characters for the task description.`,
    } satisfies Record<TaskFieldErrorCode, string>,
    tooManyAttempts: 'Too many attempts. Try again later.',
    retryAfter: (seconds: number) => {
      const delay =
        seconds < 60
          ? retryTime.format(seconds, 'second')
          : retryTime.format(Math.ceil(seconds / 60), 'minute');
      return `Too many attempts. Try again ${delay}.`;
    },
    accountOrWorkspaceNotFound: 'The account or workspace could not be found.',
    taskUnavailable: 'This task is no longer available.',
  },
  demo: {
    register: 'Demo mode. Pick a username and use any made-up password.',
    login: (username: ReactNode) => (
      <>Demo mode. Log in as {username} or use your demo account with any made-up password.</>
    ),
    readDataFailed: 'Could not read the demo data. Check that browser storage is enabled.',
    saveDataFailed: 'Could not save your changes to browser storage.',
    sessionEnded: 'Your demo session has ended. Please log in again.',
    taskNotFound: 'This task no longer exists.',
    taskChanged: 'This task changed since you opened it.',
    missingCredentials: 'Enter a username and password.',
    accountNotFound: (username: string) =>
      `Demo account not found. Register first or log in as ${username}.`,
    usernameTaken: 'This username is already taken.',
    customSeriesUnavailable: 'Custom task series require the Task backend.',
    renameSeriesUnavailable: 'Renaming task series requires the Task backend.',
    sharingUnavailable: 'Workspace sharing requires the Task backend.',
  },
};

export type Messages = typeof en;
