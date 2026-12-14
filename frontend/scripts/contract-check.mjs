// Fails if src/api/schema.d.ts is out of date with ../api/openapi.yaml.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contract = resolve(root, '../api/openapi.yaml');
const committed = join(root, 'src/api/schema.d.ts');
const tmpDir = join(root, '.contract-check');
const generated = join(tmpDir, 'schema.d.ts');

const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('openapi-typescript/package.json')), 'bin/cli.js');

const normalize = (text) => text.replace(/\r\n/g, '\n');

mkdirSync(tmpDir, { recursive: true });
try {
  const result = spawnSync(process.execPath, [cli, contract, '-o', generated], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (result.status !== 0) {
    console.error('contract:check: openapi-typescript failed');
    process.exit(result.status ?? 1);
  }
  const expected = normalize(readFileSync(generated, 'utf8'));
  let actual;
  try {
    actual = normalize(readFileSync(committed, 'utf8'));
  } catch {
    console.error('contract:check: src/api/schema.d.ts is missing. Run `npm run contract:types`.');
    process.exit(1);
  }
  if (expected !== actual) {
    console.error(
      'contract:check: src/api/schema.d.ts is out of date with ../api/openapi.yaml.\n' +
        'Run `npm run contract:types` and commit the result.',
    );
    process.exit(1);
  }
  console.log('contract:check: src/api/schema.d.ts matches ../api/openapi.yaml');
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
