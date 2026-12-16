import type {TaskSeries} from '../../src/data/client';
import {taskSeriesLabel} from '../../src/tasks/taskSeriesLabel';

const series: TaskSeries = {
  uuid: 'operations',
  name: 'Operations',
  prefix: 'OPS-',
  digitCount: 1,
  isDefault: false,
};

test.each([
  ['OPS', 'OPS'],
  ['OPS-', 'OPS-'],
  ['Operations', 'Operations (OPS-)'],
])('displays the series code once when the name is %s', (name, label) => {
  expect(taskSeriesLabel({...series, name})).toBe(label);
});
