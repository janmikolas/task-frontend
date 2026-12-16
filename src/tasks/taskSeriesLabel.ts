import type {TaskSeries} from '../data/client';
import {messages} from '../i18n';

export function taskSeriesLabel(series: TaskSeries) {
  const code = series.prefix.trim().replace(/-+$/, '').trim();
  return series.name === code || series.name === series.prefix
    ? series.name
    : messages.series.nameWithPrefix(series.name, series.prefix);
}
