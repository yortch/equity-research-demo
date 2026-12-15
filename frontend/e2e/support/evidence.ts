import type { Page, TestInfo } from '@playwright/test';

/**
 * Saves a named full-page screenshot to e2e-artifacts/screenshots/<name>.png (uploaded by CI as the
 * `e2e-screenshots` artifact) and attaches it to the HTML report. Use for key states a reviewer should see.
 */
export async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    throw new Error(`Screenshot name must be kebab-case: ${name}`);
  }
  const path = `e2e-artifacts/screenshots/${name}.png`;
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}
