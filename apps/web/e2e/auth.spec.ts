import { test, expect } from '@playwright/test';

test('renders the public homepage', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Spenza/);
});

test('walks through the example expense, split and repayments', async ({ page }) => {
  await page.goto('/');
  const preview = page.getByRole('figure', { name: 'Example workspace' });
  await expect(preview.getByRole('button', { name: 'Split' })).toHaveAttribute('aria-pressed', 'true');
  await preview.getByRole('button', { name: 'Expense', exact: true }).click();
  await expect(preview.getByText('Paid by', { exact: true })).toBeVisible();
  await preview.getByRole('button', { name: 'Settle', exact: true }).click();
  await expect(preview.getByText('Suggested repayments', { exact: true })).toBeVisible();
  await expect(preview.getByText('$28.00', { exact: true })).toHaveCount(2);
  const jules = preview.getByRole('button', { name: /Record Jules/ });
  await jules.click();
  await expect(jules).toHaveAttribute('aria-pressed', 'true');
  await preview.getByRole('button', { name: /Record Noah/ }).click();
  await expect(preview.getByText('$0.00', { exact: true })).toBeVisible();
  await jules.click();
  await expect(jules).toHaveAttribute('aria-pressed', 'false');
  await expect(preview.getByText('$28.00', { exact: true })).toHaveCount(3);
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
