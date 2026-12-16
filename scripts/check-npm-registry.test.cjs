'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { lockfileProblems, npmrcProblems, main } = require('./check-npm-registry.cjs');

const lock = resolved => JSON.stringify({ packages: { '': {}, 'node_modules/a': { resolved }, 'node_modules/b': { link: true } } });

test('public registry URLs pass', () => {
  assert.deepEqual(lockfileProblems('l', lock('https://registry.npmjs.org/a/-/a-1.0.0.tgz')), []);
});

test('mirror URLs fail and name the host', () => {
  const found = lockfileProblems('l', lock('https://ms-feed-25.pkgs.visualstudio.com/x/npm/registry/a/-/a-1.0.0.tgz'));
  assert.equal(found.length, 1);
  assert.match(found[0], /node_modules\/a resolves from ms-feed-25\.pkgs\.visualstudio\.com/);
  assert.equal(lockfileProblems('l', lock('http://registry.npmjs.org/a/-/a-1.0.0.tgz')).length, 1);
});

test('.npmrc may only pin the public registry', () => {
  assert.deepEqual(npmrcProblems('n', 'registry=https://registry.npmjs.org/\nfund=false\n'), []);
  assert.equal(npmrcProblems('n', 'registry=https://mirror.example/npm/').length, 1);
  assert.equal(npmrcProblems('n', '@corp:registry=https://mirror.example/npm/').length, 1);
});

test('repository lockfiles use the public registry', () => {
  assert.equal(main(), 0);
});
