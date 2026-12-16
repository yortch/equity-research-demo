import { expect, test } from '@playwright/test';
import { capture } from './support/evidence';

test('company links preserve filters and restore panel state through history', async ({ page, context }, testInfo) => {
  await page.goto('/?source=research#coverage');
  await expect(page.getByText('Showing 14 companies')).toBeVisible();
  await page.getByLabel('Sector').selectOption('Industrials');
  await expect(page.getByText('Showing 3 companies')).toBeVisible();
  await page.getByRole('button', { name: 'View details for AURX' }).click();
  const panel = page.getByRole('complementary', { name: 'Company detail for AURX' });
  await expect(panel.getByRole('heading', { name: 'Aurora Robotics (AURX)' })).toBeVisible();
  await expect(page).toHaveURL(/\/\?source=research&ticker=AURX#coverage$/);

  const copiedUrl = page.url();
  const freshTab = await context.newPage();
  await freshTab.goto(copiedUrl);
  const directPanel = freshTab.getByRole('complementary', { name: 'Company detail for AURX' });
  await expect(directPanel.getByRole('heading', { name: 'Aurora Robotics (AURX)' })).toBeVisible();
  await freshTab.reload();
  await expect(directPanel.getByRole('heading', { name: 'Aurora Robotics (AURX)' })).toBeVisible();
  await freshTab.getByLabel('Sector').selectOption('Financials');
  await expect(freshTab.getByText('Showing 3 companies')).toBeVisible();
  await expect(freshTab.getByRole('button', { name: 'View details for AURX' })).toHaveCount(0);
  await expect(directPanel.getByRole('heading', { name: 'Aurora Robotics (AURX)' })).toBeVisible();
  await capture(freshTab, testInfo, 'company-link-direct-aurx');
  await freshTab.close();

  await panel.getByRole('button', { name: 'Close company detail' }).click();
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/\?source=research#coverage$/);
  await expect(page.getByLabel('Sector')).toHaveValue('Industrials');
  await capture(page, testInfo, 'company-link-closed');

  await page.goBack();
  await expect(panel.getByRole('heading', { name: 'Aurora Robotics (AURX)' })).toBeVisible();
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await page.goForward();
  await expect(panel.getByRole('heading', { name: 'Aurora Robotics (AURX)' })).toBeVisible();
  await page.goForward();
  await expect(panel).toHaveCount(0);
  await expect(page.getByLabel('Sector')).toHaveValue('Industrials');
});

test('invalid and unknown company links leave coverage available', async ({ page }, testInfo) => {
  const detailRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/v1/companies/')) detailRequests.push(request.url());
  });
  await page.goto('/?source=research&ticker=AB1');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Ticker must be 1–5 uppercase letters');
  await expect(page.getByText('Showing 14 companies')).toBeVisible();
  expect(detailRequests).toEqual([]);
  await capture(page, testInfo, 'company-link-invalid');
  await alert.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page).toHaveURL(/\/\?source=research$/);

  await page.goto('/?ticker=ZZZZ');
  const panel = page.getByRole('complementary', { name: 'Company detail for ZZZZ' });
  await expect(panel.getByRole('alert')).toContainText('No company with ticker ZZZZ exists in the current dataset.');
  await expect(page.getByText('Showing 14 companies')).toBeVisible();
  await capture(page, testInfo, 'company-link-not-found');
});
