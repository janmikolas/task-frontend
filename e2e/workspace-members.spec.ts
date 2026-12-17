import {randomBytes} from 'node:crypto';
import {expect, test} from '@playwright/test';

test('points an owner to the role picker for an existing member', async ({page}) => {
  const suffix = randomBytes(6).toString('hex');
  const username = `e2e-member-${suffix}`;
  const password = 'playwright-test-password';
  for (const account of [username, `e2e-owner-${suffix}`]) {
    const response = await page.request.post('/api/auth/register', {
      data: {username: account, password},
    });
    expect(response.status()).toBe(201);
  }
  const workspaces = await page.request.get('/api/workspaces');
  expect(workspaces.ok()).toBe(true);
  const [{uuid: workspaceUuid}] = await workspaces.json();
  const memberUrl = `/api/workspaces/${workspaceUuid}/members/${username}`;
  expect((await page.request.put(memberUrl, {data: {role: 'viewer'}})).status()).toBe(204);

  await page.goto(`/workspaces/${workspaceUuid}/members`);
  await page.getByRole('textbox', {name: 'Registered username'}).fill(username);
  await page.getByRole('button', {name: 'Role: Viewer', exact: true}).click();
  await page.getByRole('option', {name: 'Editor'}).click();
  await page.getByRole('button', {name: 'Add member'}).click();

  await expect(page.getByRole('alert')).toHaveText(
    `${username} is already a member of this workspace.`
  );
  const existingRole = page.getByRole('button', {name: `Role for ${username}: Viewer`});
  await page.getByRole('link', {name: 'Go to role settings'}).click();
  await expect(existingRole).toBeFocused();
  await existingRole.click();
  await page.getByRole('option', {name: 'Editor'}).click();
  await expect(page.getByRole('button', {name: `Role for ${username}: Editor`})).toBeVisible();
});
