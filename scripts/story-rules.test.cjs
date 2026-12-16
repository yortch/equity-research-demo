'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { BEGIN, END, IMPORT, render, problems, main } = require('./story-rules.cjs');

const shared = '## Story implementation rules\n\nUse the contract.\n';
const agent = body => `---\nname: x\n---\n\nIntro\n\n${BEGIN}\n${body}${END}\n\n## Specifics\n`;
const workflow = `# Prompt\n\n${IMPORT}\n\n## gh-aw specifics\n`;

test('in-sync copy and single import pass', () => {
  assert.deepEqual(problems({ agentText: agent(shared), sharedText: shared, workflowText: workflow }), []);
});

test('render replaces only the marked block and is idempotent', () => {
  const once = render(agent('stale\n'), shared);
  assert.equal(once, agent(shared));
  assert.equal(render(once, shared), once);
});

test('drift in the agent copy fails', () => {
  const found = problems({ agentText: agent('## Story implementation rules\n\nEdited by hand.\n'), sharedText: shared, workflowText: workflow });
  assert.match(found.join('\n'), /out of sync/);
});

test('missing or duplicated markers fail', () => {
  assert.match(problems({ agentText: 'no markers', sharedText: shared, workflowText: workflow }).join(), /exactly one BEGIN/);
  const twice = agent(shared) + `${BEGIN}\n${END}\n`;
  assert.match(problems({ agentText: twice, sharedText: shared, workflowText: workflow }).join(), /exactly one BEGIN/);
});

test('gh-aw prompt must import once and not paste a copy', () => {
  const base = { agentText: agent(shared), sharedText: shared };
  assert.match(problems({ ...base, workflowText: '# Prompt\n' }).join(), /exactly once/);
  assert.match(problems({ ...base, workflowText: `${workflow}${IMPORT}\n` }).join(), /exactly once/);
  assert.match(problems({ ...base, workflowText: `${workflow}\n## Story implementation rules\n` }).join(), /pasted copy/);
});

test('repository files are in sync', () => {
  assert.equal(main(['--check']), 0);
});
