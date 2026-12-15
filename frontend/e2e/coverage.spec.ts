import { expect, test } from '@playwright/test';
import { capture } from './support/evidence';

// Runs against the real backend on PostgreSQL with dataset synthetic-test-v1 (14 companies:
// 7 BUY, 5 HOLD, 2 SELL). See backend/src/main/resources/db/fixtures/test/.

const breakdown = (page: import('@playwright/test').Page) => page.locator('[aria-label="Rating breakdown"]');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Showing \d+ compan/)).toBeVisible();
});

test('coverage loads with environment badge, health and rating breakdown', async ({ page }, testInfo) => {
  await expect(page.getByTestId('environment-badge')).toContainText('synthetic-test-v1');
  await expect(page.getByTestId('environment-badge')).toContainText('PostgreSQL');
  await expect(page.getByText('API UP · DB UP')).toBeVisible();
  await expect(page.getByText('Showing 14 companies')).toBeVisible();
  await expect(page.getByRole('button', { name: 'View details for AURX' })).toBeVisible();
  await expect(breakdown(page)).toHaveText('BUY: 7 HOLD: 5 SELL: 2');
  await capture(page, testInfo, 'coverage-overview');
});

test('sector and rating filters narrow the table and update the breakdown', async ({ page }, testInfo) => {
  await page.getByRole('combobox', { name: 'Sector' }).selectOption('Financials');
  await expect(page.getByText('Showing 3 companies')).toBeVisible();
  await expect(breakdown(page)).toHaveText('BUY: 1 HOLD: 2 SELL: 0');
  await capture(page, testInfo, 'filter-sector-financials');

  await page.getByRole('combobox', { name: 'Rating' }).selectOption('HOLD');
  await expect(page.getByText('Showing 2 companies')).toBeVisible();
  await expect(page.getByRole('button', { name: /^View details for / })).toHaveText(['HRBR', 'IVRY']);
  await expect(breakdown(page)).toHaveText('BUY: 0 HOLD: 2 SELL: 0');
  await capture(page, testInfo, 'filter-financials-hold');
});

test('filters with no matches show the empty state and a zero breakdown', async ({ page }, testInfo) => {
  await page.getByRole('combobox', { name: 'Sector' }).selectOption('Technology');
  await page.getByRole('combobox', { name: 'Rating' }).selectOption('SELL');
  await expect(page.getByText('No companies match these filters.')).toBeVisible();
  await expect(breakdown(page)).toHaveText('BUY: 0 HOLD: 0 SELL: 0');
  await capture(page, testInfo, 'filter-empty-state');
});

test('company detail opens from the table and closes', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'View details for LMWL' }).click();
  const panel = page.locator('[aria-label="Company detail for LMWL"]');
  await expect(panel.getByRole('heading', { name: 'Lumawell Pharma (LMWL)' })).toBeVisible();
  await expect(panel).toContainText('Healthcare');
  await expect(panel).toContainText('$195.00');
  await capture(page, testInfo, 'company-detail-lmwl');

  await panel.getByRole('button', { name: 'Close company detail' }).click();
  await expect(panel).toBeHidden();
});
