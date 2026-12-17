import { expect, test } from '@playwright/test';
import { capture } from './support/evidence';

// Runs against PostgreSQL dataset synthetic-test-v1. The fixture provides a three-entry AURX history
// and an HRBR downgrade from BUY to HOLD.

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Showing 14 companies')).toBeVisible();
});

test('company detail lists rating history newest first and marks upgrades', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'View details for AURX' }).click();
  const panel = page.locator('[aria-label="Company detail for AURX"]');
  await expect(panel.getByRole('heading', { name: 'Aurora Robotics (AURX)' })).toBeVisible();

  const history = panel.getByRole('list', { name: 'Rating history' });
  const entries = history.getByRole('listitem');
  await expect(entries).toHaveCount(3);
  await expect(entries.nth(0)).toContainText('2026-11-28');
  await expect(entries.nth(0)).toContainText('BUY');
  await expect(entries.nth(0)).toContainText('$101.00');
  await expect(entries.nth(0)).toContainText('Upgrade to BUY');
  await expect(entries.nth(1)).toContainText('2025-08-20');
  await expect(entries.nth(1)).toContainText('Upgrade to HOLD');
  await capture(page, testInfo, 'rating-history');
});

test('history labels rating downgrades in plain text', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'View details for HRBR' }).click();
  const panel = page.locator('[aria-label="Company detail for HRBR"]');
  await expect(panel.getByRole('heading', { name: 'Harbor Point Bank (HRBR)' })).toBeVisible();

  const history = panel.getByRole('list', { name: 'Rating history' });
  await expect(history.getByRole('listitem').first()).toContainText('Downgrade to HOLD');
  await expect(history.getByRole('listitem').first()).toContainText('$64.84');
  await expect(history.getByRole('listitem').nth(1)).toContainText('BUY');
  await capture(page, testInfo, 'rating-history-downgrade');
});
