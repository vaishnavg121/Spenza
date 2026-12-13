import { test, expect } from '@playwright/test';

test('renders the public homepage', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Spenza/);
});

test('redirects unauthenticated user to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL((url) => url.pathname === '/login');
});

test('navigates from the public page to account creation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/signup');
});

test('opens installation help and public policies', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Install Spenza', { exact: true }).click();
  await expect(page.getByText('Add to Home Screen', { exact: true })).toBeVisible();

  for (const policy of ['Privacy', 'Terms']) {
    await page.getByRole('link', { name: policy, exact: true }).click();
    await expect(page.getByRole('heading', { name: policy, exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Back to Spenza' }).click();
  }
});
