import { expect, test } from '@playwright/test';
import { capture } from './support/evidence';

// Runs against the real backend on PostgreSQL with dataset synthetic-test-v1 (14 companies).

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Showing 14 companies')).toBeVisible();
});

const rows = (page: import('@playwright/test').Page) => page.getByRole('button', { name: /^View details for / });

test('search finds companies by name or ticker, case-insensitively, and combines with filters', async ({ page }, testInfo) => {
  const search = page.getByRole('searchbox', { name: 'Search by ticker or name' });
  await search.fill('  DELTA ');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('Showing 2 companies')).toBeVisible();
  await expect(rows(page)).toHaveText(['DLTA', 'DLTB']);
  await expect(search).toHaveValue('DELTA');
  await capture(page, testInfo, 'search-results');

  await page.getByLabel('Sector').selectOption('Financials');
  await expect(page.getByText('Showing 1 company')).toBeVisible();
  await expect(rows(page)).toHaveText(['DLTB']);

  await page.getByLabel('Sector').selectOption('Energy');
  await expect(page.getByText('No companies match these filters.')).toBeVisible();
  await capture(page, testInfo, 'search-no-matches');
});

test('clearing the search keeps the other filters', async ({ page }, testInfo) => {
  await page.getByLabel('Sector').selectOption('Industrials');
  await expect(page.getByText('Showing 3 companies')).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search by ticker or name' });
  await search.fill('aur');
  await search.press('Enter');
  await expect(page.getByText('Showing 1 company')).toBeVisible();
  await expect(rows(page)).toHaveText(['AURX']);

  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByText('Showing 3 companies')).toBeVisible();
  await expect(search).toHaveValue('');
  await expect(page.getByLabel('Sector')).toHaveValue('Industrials');
  await capture(page, testInfo, 'search-cleared-filters-kept');
});

test('a no-match search shows the empty state', async ({ page }) => {
  await page.getByRole('searchbox', { name: 'Search by ticker or name' }).fill('zzz');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('No companies match these filters.')).toBeVisible();
});
