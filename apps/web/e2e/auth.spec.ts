import { test, expect } from '@playwright/test';

test('renders the public homepage', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Spenza/);
});

test('redirects unauthenticated user to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL((url) => url.pathname === '/login');
});
