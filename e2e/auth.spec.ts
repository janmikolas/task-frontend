import {randomBytes} from 'node:crypto';
import {expect, test} from '@playwright/test';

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
