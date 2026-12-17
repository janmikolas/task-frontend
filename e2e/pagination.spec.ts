import {randomBytes} from 'node:crypto';
import {expect, test} from '@playwright/test';

test('opens and reloads numbered pages of tasks and revisions', async ({page}) => {
  const registration = await page.request.post('/api/auth/register', {
    data: {
      username: `e2e-pages-${randomBytes(6).toString('hex')}`,
      password: 'playwright-test-password',
    },
  });
  expect(registration.status()).toBe(201);
  const workspaces = await page.request.get('/api/workspaces');
  expect(workspaces.ok()).toBe(true);
  const [{uuid: workspaceUuid}] = await workspaces.json();
  const workspace = `/workspaces/${workspaceUuid}`;
  const tasks = `/api${workspace}/tasks`;
  let taskUuid = '';
  for (let number = 1; number <= 21; number++) {
    const response = await page.request.post(tasks, {data: {title: `Task ${number}`}});
    expect(response.status()).toBe(201);
    if (number === 1) taskUuid = (await response.json()).uuid;
  }
  for (let version = 2; version <= 21; version++) {
    const response = await page.request.patch(`${tasks}/${taskUuid}`, {
      headers: {'If-Match': `"${version - 1}"`},
      data: {title: `Revised title ${version}`},
    });
    expect(response.ok()).toBe(true);
  }

  await page.goto(workspace);
  const taskLinks = page.getByRole('region', {name: 'To-do'}).getByRole('link');
  await expect(taskLinks).toHaveCount(20);
  await page.getByRole('link', {name: 'Next', exact: true}).click();
  await expect(page).toHaveURL(`${workspace}?page=2`);
  await expect(taskLinks).toHaveCount(1);
  await expect(taskLinks.first()).toHaveText(/Task 21/);
  await page.reload();
  await expect(page.getByText('Page 2', {exact: true})).toBeVisible();
  await expect(taskLinks).toHaveCount(1);
  await page.getByRole('link', {name: 'Previous', exact: true}).click();
  await expect(page).toHaveURL(workspace);
  await expect(taskLinks).toHaveCount(20);

  const detail = `${workspace}/detail/${taskUuid}`;
  await page.goto(detail);
  const history = page.getByRole('region', {name: 'Change history'});
  await expect(history.getByText('Created task', {exact: true})).toHaveCount(0);
  await history.getByRole('link', {name: 'Next', exact: true}).click();
  await expect(page).toHaveURL(`${detail}?page=2`);
  await expect(history.getByText('Created task', {exact: true})).toBeVisible();
  await page.reload();
  await expect(history.getByText('Page 2', {exact: true})).toBeVisible();
  await expect(history.getByText('Created task', {exact: true})).toBeVisible();
});
