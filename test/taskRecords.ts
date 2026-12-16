import type {Task, TaskSeries} from '../src/data/client';

export const openTask: Task = {
  uuid: 'review',
  key: 'OPS-1',
  title: 'Review checklist',
  description: 'Original notes',
  done: false,
  version: 1,
};

export const completedTask: Task = {
  uuid: 'publish',
  key: 'OPS-2',
  title: 'Publish checklist',
  description: '',
  done: true,
  version: 2,
};

export const defaultSeries: TaskSeries = {
  uuid: 'default',
  name: 'Inbox',
  prefix: 'IN-',
  digitCount: 1,
  isDefault: true,
};

export const operationsSeries: TaskSeries = {
  uuid: 'operations',
  name: 'Operations',
  prefix: 'OPS-',
  digitCount: 1,
  isDefault: false,
};
