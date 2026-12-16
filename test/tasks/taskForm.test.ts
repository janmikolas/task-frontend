import {emptyTask, getTaskChanges, getTaskFormState} from '../../src/tasks/taskForm';

describe('task form changes', () => {
  const saved = {title: 'Read the chapter', description: 'Pages 1–10'};

  test('requires a title before creating a task', () => {
    expect(getTaskFormState({title: '  ', description: 'Notes'}, emptyTask).changes).toBeNull();
    expect(getTaskFormState({title: 'Read', description: ''}, emptyTask).changes).toEqual({
      title: 'Read',
    });
  });

  test('becomes valid when a saved task is edited and invalid again when reverted', () => {
    const draft = {...saved, title: 'Read two chapters'};
    expect(getTaskFormState(draft, saved).changes).toEqual({title: draft.title});
    expect(getTaskFormState({...draft, title: saved.title}, saved).changes).toBeNull();
    expect(getTaskFormState({...saved, description: ''}, saved).changes).toEqual({description: ''});
  });

  test('ignores surrounding whitespace that would be trimmed on save', () => {
    expect(
      getTaskFormState({title: ' Read the chapter ', description: 'Pages 1–10\n'}, saved).changes
    ).toBeNull();
  });

  test('sends only changed fields, including a cleared description', () => {
    expect(getTaskChanges({...saved, title: ' Read the next chapter '}, saved)).toEqual({
      title: 'Read the next chapter',
    });
    expect(getTaskChanges({...saved, description: ''}, saved)).toEqual({description: ''});
    expect(getTaskChanges({title: 'Next chapter', description: 'Pages 11–20'}, saved)).toEqual({
      title: 'Next chapter',
      description: 'Pages 11–20',
    });
  });
});
