import { expect, test } from '@playwright/test';

test('retries the original URL from a cold offline fallback', async ({ browserName, context, page }) => {
  test.skip(process.env.PLAYWRIGHT_PWA !== '1' || browserName !== 'chromium', 'Requires a production build and Chromium service workers');

  const dashboardPath = '/dashboard?from=offline-retry';
  await page.goto('/');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  await context.setOffline(true);
  await page.goto(dashboardPath);
  await expect(page.getByRole('heading', { name: "You're Currently Offline" })).toBeVisible();

  const retry = page.getByRole('link', { name: 'Retry Connection' });
  await expect(retry).toHaveAttribute('href', '');
  await context.setOffline(false);
  await retry.click();
  await expect(page).toHaveURL((url) => url.pathname === '/login' && url.searchParams.get('redirect_url') === url.origin + dashboardPath);
});
