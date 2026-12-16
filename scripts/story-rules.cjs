#!/usr/bin/env node
'use strict';
// Single source of truth for the story implementation rules: .github/shared/story-rules.md.
//  * gh-aw: .github/workflows/implement-story.md includes it with a runtime import (read from the
//    default-branch checkout at run time).
//  * Copilot cloud agent: custom agent profiles cannot include files, so
//    .github/agents/implement-story.agent.md carries a verbatim copy between markers.
// `--check` (CI) fails on any drift; `--write` regenerates the copy.
const fs = require('node:fs');
const path = require('node:path');

const SHARED = '.github/shared/story-rules.md';
const AGENT = '.github/agents/implement-story.agent.md';
const WORKFLOW = '.github/workflows/implement-story.md';
const BEGIN = `<!-- BEGIN shared story rules: generated from ${SHARED} by \`node scripts/story-rules.cjs --write\`. Do not edit here. -->`;
const END = '<!-- END shared story rules -->';
const IMPORT = `{{#runtime-import ${SHARED}}}`;

function count(text, needle) {
  return text.split(needle).length - 1;
}

function normalize(text) {
  return text.replace(/\r\n/g, '\n').replace(/\s+$/, '') + '\n';
}

function render(agentText, sharedText) {
  if (count(agentText, BEGIN) !== 1 || count(agentText, END) !== 1) {
    throw new Error(`${AGENT} must contain exactly one BEGIN and one END shared story rules marker`);
  }
  const start = agentText.indexOf(BEGIN) + BEGIN.length;
  const end = agentText.indexOf(END);
  if (end < start) throw new Error(`${AGENT}: END marker precedes BEGIN marker`);
  return `${agentText.slice(0, start)}\n${normalize(sharedText)}${agentText.slice(end)}`;
}

function problems({ agentText, sharedText, workflowText }) {
  const found = [];
  try {
    if (render(agentText, sharedText) !== agentText) {
      found.push(`${AGENT} is out of sync with ${SHARED}; run \`node scripts/story-rules.cjs --write\``);
    }
  } catch (error) {
    found.push(error.message);
  }
  if (count(workflowText, IMPORT) !== 1) {
    found.push(`${WORKFLOW} must include the shared rules exactly once with ${IMPORT}`);
  }
  const heading = normalize(sharedText).split('\n').find(line => line.startsWith('## '));
  if (heading && workflowText.split('\n').includes(heading)) {
    found.push(`${WORKFLOW} contains a pasted copy of the shared rules ("${heading}"); keep only the import`);
  }
  return found;
}

function main(argv, root = path.join(__dirname, '..')) {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const files = { agentText: read(AGENT), sharedText: read(SHARED), workflowText: read(WORKFLOW) };
  if (argv.includes('--write')) {
    fs.writeFileSync(path.join(root, AGENT), render(files.agentText, files.sharedText));
    files.agentText = read(AGENT);
  } else if (!argv.includes('--check')) {
    console.error('usage: node scripts/story-rules.cjs --check | --write');
    return 2;
  }
  const found = problems(files);
  for (const message of found) console.error(`::error::${message}`);
  if (!found.length) console.log('Shared story rules are in sync (custom agent copy and gh-aw import).');
  return found.length ? 1 : 0;
}

module.exports = { BEGIN, END, IMPORT, render, problems, main };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
