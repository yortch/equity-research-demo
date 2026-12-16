#!/usr/bin/env node
'use strict';
// Fails if any committed npm lockfile resolves a package from anywhere but the public npm registry, or if
// a project .npmrc points elsewhere. Lockfiles written behind a private mirror carry the mirror's URLs,
// which CI tolerates but the gh-aw agent sandbox firewall blocks (it only allows registry.npmjs.org).
// Mirror users: keep the public URLs and set `npm_config_registry` for your own installs instead; npm's
// default `replace-registry-host=npmjs` then fetches the same tarballs (same integrity) from the mirror.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const PUBLIC = 'https://registry.npmjs.org/';

function lockfileProblems(file, text) {
  const found = [];
  const lock = JSON.parse(text);
  for (const [name, entry] of Object.entries(lock.packages || {})) {
    if (entry && typeof entry.resolved === 'string' && !entry.resolved.startsWith(PUBLIC)) {
      found.push(`${file}: ${name || '(root)'} resolves from ${new URL(entry.resolved).host}`);
    }
  }
  return found;
}

function npmrcProblems(file, text) {
  return text.split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => /^(@[^:]+:)?registry\s*=/.test(line) && line.replace(/\s+/g, '') !== `registry=${PUBLIC}`)
    .map(line => `${file}: ${line}`);
}

function main(root = path.join(__dirname, '..')) {
  const files = execFileSync('git', ['ls-files', '*package-lock.json', '*.npmrc', '.npmrc'], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(Boolean);
  const found = [];
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    found.push(...(file.endsWith('package-lock.json') ? lockfileProblems(file, text) : npmrcProblems(file, text)));
  }
  for (const message of found.slice(0, 20)) console.error(`::error::${message}`);
  if (found.length > 20) console.error(`... and ${found.length - 20} more`);
  if (!found.length) console.log(`All npm lockfiles and .npmrc files use ${PUBLIC} (${files.length} file(s) checked).`);
  return found.length ? 1 : 0;
}

module.exports = { lockfileProblems, npmrcProblems, main };
if (require.main === module) process.exitCode = main();
