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
  await page.getByRole('textbox', {name: 'Task name'}).fill(originalTitle);
  await page.getByRole('textbox', {name: 'Description (Optional)'}).fill(originalDescription);
  await page.getByRole('button', {name: 'Create task'}).click();

  const todo = page.getByRole('region', {name: 'To-do'});
  const originalTaskLink = todo.getByRole('link', {name: new RegExp(originalTitle)});
  const taskKey = await originalTaskLink.getByText(/^[A-Z][A-Z0-9-]*-\d+$/).innerText();
  await originalTaskLink.click();
  await expect(page.getByRole('heading', {name: originalTitle})).toBeVisible();
  await expect(page.getByText(originalDescription, {exact: true})).toBeVisible();
  await page.getByRole('link', {name: 'Edit', exact: true}).click();
  await page.getByRole('textbox', {name: 'Task name'}).fill(editedTitle);
  await page.getByRole('textbox', {name: 'Description (Optional)'}).fill(editedDescription);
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
  await page.getByRole('button', {name: 'Delete', exact: true}).click();
  await expect(greeting).toBeVisible();
  await expect(page.getByText('There is no more task to do.')).toBeVisible();
  await expect(page.getByRole('link', {name: new RegExp(editedTitle)})).toHaveCount(0);

  await page.goto(taskUrl);
  await expect(page.getByRole('heading', {name: 'Task not found'})).toBeVisible();
});
