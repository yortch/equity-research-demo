import { defineConfig, devices } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * End-to-end tests against the REAL built backend (profile `test`, PostgreSQL, dataset synthetic-test-v1)
 * and the production frontend build served by `vite preview`.
 *
 * Fails closed: no database variables, no backend jar or no browser means the run fails. There is no
 * fallback to H2, mocks or an already-running server. Start the database with
 * scripts/start-test-postgres.sh and build the jar with `cd backend && ./mvnw -B package -DskipTests`.
 */
const here = dirname(fileURLToPath(import.meta.url));
const BACKEND_PORT = 18080;
const FRONTEND_PORT = 4173;

const missing = ['ERD_TEST_DB_URL', 'ERD_TEST_DB_USER', 'ERD_TEST_DB_PASSWORD'].filter((n) => !process.env[n]);
if (missing.length > 0) {
  throw new Error(
    `E2E requires ${missing.join(', ')} (disposable equity_test database; see scripts/start-test-postgres.sh). Refusing to run.`,
  );
}

const targetDir = join(here, '..', 'backend', 'target');
const jar = existsSync(targetDir)
  ? readdirSync(targetDir).find((f) => /^equity-research-backend-.*\.jar$/.test(f) && !f.endsWith('.original'))
  : undefined;
if (!jar) {
  throw new Error('Backend jar not found in backend/target. Run `cd backend && ./mvnw -B package -DskipTests` first.');
}

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e-artifacts/test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 30_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: './e2e-artifacts/report' }]],
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    viewport: { width: 1280, height: 860 },
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } }],
  webServer: [
    {
      name: 'backend',
      command: `java -jar "${join(targetDir, jar)}" --server.address=127.0.0.1 --server.port=${BACKEND_PORT}`,
      url: `http://127.0.0.1:${BACKEND_PORT}/api/v1/health`,
      env: {
        SPRING_PROFILES_ACTIVE: 'test',
        ERD_DB_URL: process.env.ERD_TEST_DB_URL!,
        ERD_DB_USER: process.env.ERD_TEST_DB_USER!,
        ERD_DB_PASSWORD: process.env.ERD_TEST_DB_PASSWORD!,
      },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      name: 'frontend',
      command: `npx vite build --logLevel warn && npx vite preview --host 127.0.0.1 --port ${FRONTEND_PORT} --strictPort`,
      url: `http://127.0.0.1:${FRONTEND_PORT}/`,
      env: { VITE_API_PROXY_TARGET: `http://127.0.0.1:${BACKEND_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
