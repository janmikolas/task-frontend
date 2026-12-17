import {randomBytes} from 'node:crypto';
import {expect, test, type Page} from '@playwright/test';

async function registerWithTask(page: Page) {
  const username = `e2e-${randomBytes(10).toString('hex')}`;
  const password = 'playwright-test-password';
  const registration = await page.request.post('/api/auth/register', {data: {username, password}});
  expect(registration.status()).toBe(201);
  const workspaces = await page.request.get('/api/workspaces');
  expect(workspaces.ok()).toBe(true);
  const [{uuid: workspaceUuid}] = await workspaces.json();
  const created = await page.request.post(`/api/workspaces/${workspaceUuid}/tasks`, {
    data: {title: 'Release notes', description: ''},
  });
  expect(created.status()).toBe(201);
  const {uuid: taskUuid} = await created.json();
  return {username, password, workspaceUuid, taskUuid};
}

test('registers, restores the session after reload, and signs back in after logout', async ({
  page,
}) => {
  const username = `e2e-${randomBytes(10).toString('hex')}`;
  const password = 'playwright-test-password';
  const usernameField = page.getByRole('textbox', {name: 'Username', exact: true});
  const passwordField = page.getByLabel(/Password$/);
  const boardHeading = page.getByRole('heading', {name: `Hello ${username}!`});
  const login = page.getByRole('button', {name: 'Log in', exact: true});

  await page.goto('/register');
  await usernameField.fill(username);
  await passwordField.fill(password);
  await page.getByRole('button', {name: 'Register', exact: true}).click();
  await expect(boardHeading).toBeVisible();
  await expect(page.getByText(`${username}’s workspace`, {exact: true})).toBeVisible();
  await expect(page.getByText('There is no more task to do.')).toBeVisible();

  await page.reload();
  await expect(boardHeading).toBeVisible();
  await page.getByRole('button', {name: 'Log out'}).click();
  await expect(login).toBeVisible();

  await page.goto('/app');
  await expect(login).toBeVisible();
  await expect(boardHeading).toHaveCount(0);

  await usernameField.fill(username);
  await passwordField.fill(password);
  await login.click();
  await expect(boardHeading).toBeVisible();
  await expect(page.getByText(`${username}’s workspace`, {exact: true})).toBeVisible();
});

test('preserves task edits when the session expires before saving', async ({page}) => {
  const {username, password, workspaceUuid, taskUuid} = await registerWithTask(page);

  await page.goto(`/workspaces/${workspaceUuid}/edit/${taskUuid}`);
  const editUrl = page.url();
  const title = page.getByRole('textbox', {name: 'Task name'});
  const description = page.getByRole('textbox', {name: 'Description (Optional)'});
  const save = page.getByRole('button', {name: 'Save changes'});
  await title.fill('Publish release notes');
  await description.fill('Include the upgrade steps.');

  // Clear the shared browser cookie without updating the running app's session state.
  expect((await page.request.post('/api/auth/logout')).status()).toBe(204);
  await save.click();
  await expect(page.getByRole('heading', {name: 'Your session has expired'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Log out'})).toHaveCount(0);
  await expect(title).toHaveCount(0);
  await expect(page.getByRole('textbox', {name: 'Username', exact: true})).toHaveValue(username);

  await page.route(
    '**/api/auth/login',
    (route) => route.fulfill({status: 429, headers: {'Retry-After': '40'}}),
    {times: 1}
  );
  await page.getByLabel(/Password$/).fill(password);
  const login = page.getByRole('button', {name: 'Log in', exact: true});
  await login.click();
  await expect(page.getByRole('alert')).toHaveText('Too many attempts. Try again in 40 seconds.');
  await login.click();

  await expect(page).toHaveURL(editUrl);
  await expect(title).toHaveValue('Publish release notes');
  await expect(description).toHaveValue('Include the upgrade steps.');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await save.click();
  await expect(page.getByRole('link', {name: /Publish release notes/})).toBeVisible();
});

test('makes the sign-in form available if the session expires with delete confirmation open', async ({
  page,
}) => {
  const {password, workspaceUuid, taskUuid} = await registerWithTask(page);
  let respondUnauthorized!: () => void;
  const ready = new Promise<void>((resolve) => {
    respondUnauthorized = resolve;
  });
  await page.route(
    `**/api/workspaces/${workspaceUuid}/tasks/${taskUuid}/history`,
    async (route) => {
      await ready;
      await route.fulfill({status: 401, json: {message: 'Unauthorized'}});
    },
    {times: 1}
  );

  await page.goto(`/workspaces/${workspaceUuid}/detail/${taskUuid}`);
  await page.getByRole('button', {name: 'Delete', exact: true}).click();
  const confirmDelete = page.getByRole('dialog', {name: 'Delete this task?'});
  await expect(confirmDelete).toBeVisible();
  respondUnauthorized();

  await expect(confirmDelete).toBeHidden();
  const passwordField = page.getByLabel(/Password$/);
  await expect(passwordField).toBeFocused();
  await passwordField.fill(password);
  await page.getByRole('button', {name: 'Log in', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Release notes'})).toBeVisible();
  await expect(confirmDelete).toBeHidden();
});
