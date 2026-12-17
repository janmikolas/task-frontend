import {randomUUID} from 'node:crypto';
import {expect, test} from '@playwright/test';

test('creates, edits, completes and deletes a task', async ({page}) => {
  const username = `e2e-${randomUUID().slice(0, 23)}`;
  const registration = await page.request.post('/api/auth/register', {
    data: {username, password: 'Task-test-1234'},
  });
  expect(registration.status()).toBe(201);

  const originalTitle = 'Draft release notes';
  const originalDescription = 'Summarize the changes in the release.';
  const editedTitle = 'Publish release notes';
  const editedDescription = 'Include the upgrade instructions.';
  const greeting = page.getByRole('heading', {name: `Hello ${username}!`});

  await page.goto('/app');
  await expect(greeting).toBeVisible();
  await expect(page.getByText('There is no more task to do.')).toBeVisible();
  await page.getByRole('link', {name: 'Add task', exact: true}).click();
  const taskName = page.getByRole('textbox', {name: 'Task name'});
  const description = page.getByRole('textbox', {name: 'Description (Optional)'});
  const create = page.getByRole('button', {name: 'Create task'});
  await taskName.fill(originalTitle);
  await description.fill(originalDescription);

  await page.route(
    '**/api/workspaces/*/tasks',
    (route) => route.fulfill({status: 429, headers: {'Retry-After': '15'}}),
    {times: 1}
  );
  await create.click();
  await expect(page.getByRole('alert')).toHaveText('Too many attempts. Try again in 15 seconds.');
  await expect(taskName).toHaveValue(originalTitle);
  await expect(description).toHaveValue(originalDescription);
  await create.click();

  const todo = page.getByRole('region', {name: 'To-do'});
  const originalTaskLink = todo.getByRole('link', {name: new RegExp(originalTitle)});
  const taskKey = await originalTaskLink.getByText(/^[A-Z][A-Z0-9-]*-\d+$/).innerText();
  await originalTaskLink.click();
  await expect(page.getByRole('heading', {name: originalTitle})).toBeVisible();
  await expect(page.getByText(originalDescription, {exact: true})).toBeVisible();
  await page.getByRole('link', {name: 'Edit', exact: true}).click();
  await taskName.fill(editedTitle);
  await description.fill(editedDescription);

  const editUrl = page.url();
  const leaveDialog = page.waitForEvent('dialog');
  const leaveEditor = page.getByRole('link', {name: 'Back to tasks'}).click();
  const prompt = await leaveDialog;
  await prompt.dismiss();
  await leaveEditor;
  expect(prompt.type()).toBe('confirm');
  expect(prompt.message()).toContain('You have unsaved changes.');
  await expect(page).toHaveURL(editUrl);

  const historyDialog = page.waitForEvent('dialog');
  const goBack = page.evaluate(() => window.history.back());
  const backPrompt = await historyDialog;
  await backPrompt.dismiss();
  await goBack;
  expect(backPrompt.type()).toBe('confirm');
  await expect(page).toHaveURL(editUrl);
  await expect(taskName).toHaveValue(editedTitle);
  await expect(description).toHaveValue(editedDescription);
  await page.getByRole('button', {name: 'Save changes'}).click();

  await todo.getByRole('link', {name: new RegExp(editedTitle)}).click();
  const complete = page.getByRole('checkbox', {name: 'Mark as completed'});
  await expect(complete).toBeEnabled();
  await complete.press('Space');
  const completed = page.getByRole('checkbox', {name: 'Mark as incomplete'});
  await expect(completed).toBeChecked();

  await page.reload();
  await expect(page.getByRole('heading', {name: editedTitle})).toBeVisible();
  await expect(page.getByText(taskKey, {exact: true})).toBeVisible();
  await expect(page.getByRole('paragraph').filter({hasText: editedDescription})).toBeVisible();
  await expect(completed).toBeChecked();

  const history = page.getByRole('region', {name: 'Change history'});
  await expect(history.getByText('Created task', {exact: true})).toBeVisible();
  await expect(
    history.getByText(`Name changed from ${originalTitle} to ${editedTitle}`)
  ).toBeVisible();
  await expect(history.getByText('Marked as completed', {exact: true})).toBeVisible();
  await history.getByText('Description changed', {exact: true}).click();
  await expect(history.getByText(originalDescription, {exact: true})).toBeVisible();
  await expect(history.getByText(editedDescription, {exact: true})).toBeVisible();

  const taskUrl = page.url();
  const deleteTask = page.getByRole('button', {name: 'Delete', exact: true});
  const confirmDelete = page.getByRole('dialog', {name: 'Delete this task?'});
  await deleteTask.click();
  await expect(confirmDelete).toBeVisible();
  const cancel = confirmDelete.getByRole('button', {name: 'Cancel'});
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(confirmDelete).toBeHidden();
  await expect(page).toHaveURL(taskUrl);
  await expect(deleteTask).toBeFocused();

  await deleteTask.click();
  await confirmDelete.getByRole('button', {name: 'Yes, delete'}).click();
  await expect(greeting).toBeVisible();
  await expect(page.getByText('There is no more task to do.')).toBeVisible();
  await expect(page.getByRole('link', {name: new RegExp(editedTitle)})).toHaveCount(0);

  await page.goto(taskUrl);
  await expect(page.getByRole('heading', {name: 'Task not found'})).toBeVisible();
});

test('asks for confirmation before deleting a task from the board', async ({page}) => {
  const username = `e2e-${randomUUID().slice(0, 23)}`;
  const registration = await page.request.post('/api/auth/register', {
    data: {username, password: 'Task-test-1234'},
  });
  expect(registration.status()).toBe(201);
  const workspaces = await page.request.get('/api/workspaces');
  expect(workspaces.ok()).toBe(true);
  const [{uuid: workspaceUuid}] = await workspaces.json();
  const title = 'Draft release notes';
  const tasks = `/api/workspaces/${workspaceUuid}/tasks`;
  const creation = await page.request.post(tasks, {data: {title}});
  expect(creation.status()).toBe(201);
  const {uuid: taskUuid} = await creation.json();
  const taskUrl = `${tasks}/${taskUuid}`;

  await page.goto('/app');
  const task = page.getByRole('link', {name: new RegExp(title)});
  const actions = page.getByRole('button', {name: `More actions for ${title}`});
  const deleteTask = page.getByRole('button', {name: 'Delete', exact: true});
  const dialog = page.getByRole('dialog', {name: 'Delete this task?'});
  const cancel = dialog.getByRole('button', {name: 'Cancel'});
  const deleteRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'DELETE') deleteRequests.push(new URL(request.url()).pathname);
  });

  await actions.click();
  await deleteTask.click();
  await expect(dialog).toBeVisible();
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(dialog).toBeHidden();
  await expect(actions).toBeFocused();

  await actions.click();
  await deleteTask.click();
  await expect(cancel).toBeFocused();
  await cancel.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(actions).toBeFocused();
  await expect(task).toBeVisible();
  expect(deleteRequests).toEqual([]);

  await page.route(
    `**${taskUrl}`,
    (route) => route.fulfill({status: 429, headers: {'Retry-After': '20'}}),
    {times: 1}
  );
  await actions.click();
  await deleteTask.click();
  const confirm = dialog.getByRole('button', {name: 'Yes, delete'});
  await confirm.click();
  await expect(page.getByRole('alert')).toHaveText('Too many attempts. Try again in 20 seconds.');
  await expect(task).toBeVisible();
  expect(deleteRequests).toEqual([taskUrl]);

  await actions.click();
  await deleteTask.click();
  await confirm.click();
  await expect(task).toHaveCount(0);
  expect(deleteRequests).toEqual([taskUrl, taskUrl]);
  expect((await page.request.get(taskUrl)).status()).toBe(404);
});
