const test = require('node:test');
const assert = require('node:assert/strict');
const { cloud, agentic } = require('./issue-evidence.cjs');

const id = '12345678-1234-4567-abcd-123456789abc';
const asset = `https://github.com/user-attachments/assets/${id}`;
const marker = '<!-- equity-evidence:pr-5 -->';
const bot = { login: 'github-actions[bot]', type: 'Bot' };

function fixture() {
  const repo = { id: 1, full_name: 'demo/app', default_branch: 'main', html_url: 'https://github.com/demo/app' };
  const head = { repo, sha: 'a'.repeat(40), ref: 'copilot/story' };
  const base = { repo, sha: 'b'.repeat(40), ref: 'main' };
  const ref = { id: 77, number: 5, head, base };
  const pr = {
    ...ref, head: { ...head }, draft: true, state: 'open',
    assignees: [{ type: 'Bot', login: 'Copilot', id: 198982749 }],
    body: `### Agent browser screenshots\n![@everyone](https://example.com/a.png)\n![caption](${asset})`,
  };
  const linked = { number: 2, repository: { nameWithOwner: repo.full_name } };
  const details = {
    headRefOid: head.sha, body: pr.body,
    bodyHTML: `<h3>Agent browser screenshots</h3><img src="https://private-user-images.githubusercontent.com/1/2-${id}.png?jwt=private">`,
    closingIssuesReferences: { totalCount: 1, nodes: [linked] },
  };
  const run = {
    id: 10, run_attempt: 1, workflow_id: 20, path: '.github/workflows/ci.yml', event: 'pull_request',
    status: 'completed', conclusion: 'success', head_sha: head.sha, head_branch: head.ref,
    head_repository: repo, repository: repo, pull_requests: [ref],
  };
  const ctx = {
    repo: { owner: 'demo', repo: 'app' }, runId: 21, sha: base.sha, eventName: 'issues',
    payload: { repository: repo, workflow_run: { ...run }, issue: { number: 2 },
      action: 'labeled', label: { name: 'agent-ready' } },
  };
  const file = {
    id: 33, name: 'e2e-screenshots', expired: false, size_in_bytes: 1100, created_at: '2026-12-16T12:00:01Z',
    workflow_run: { id: run.id, head_sha: head.sha, repository_id: 1, head_repository_id: 1 },
  };
  const jobs = ['CI gate', 'Agent guardrails', 'E2E (PostgreSQL)'].map(name => ({
    name, conclusion: 'success', head_sha: head.sha,
    steps: [{ name: 'Upload screenshots of the passing run', conclusion: 'success',
      started_at: '2026-12-16T12:00:00Z', completed_at: '2026-12-16T12:00:02Z' }],
  }));
  const comments = [{ id: 1, user: { login: 'human', type: 'User' }, body: `${marker}\nManual evidence` }];
  const writes = [];
  const github = {
    paginate: fn => fn(), graphql: async () => ({ repository: { pullRequest: details } }),
    rest: {
      repos: { getContent: async () => ({ data: { type: 'file', sha: 'trusted' } }) },
      actions: {
        getWorkflow: async () => ({ data: { id: 20 } }), getWorkflowRun: async () => ({ data: run }),
        listJobsForWorkflowRunAttempt: () => jobs, listWorkflowRunArtifacts: () => [file],
        getArtifact: async () => ({ data: file }),
      },
      pulls: { get: async () => ({ data: pr }) },
      issues: {
        get: async () => ({ data: { number: 2, state: 'open', html_url: `${repo.html_url}/issues/2` } }),
        listComments: () => comments,
        createComment: async args => {
          writes.push(args);
          comments.push({ id: 2, user: bot, body: args.body });
        },
        updateComment: async args => {
          writes.push(args);
          comments.find(c => c.id === args.comment_id).body = args.body;
        },
      },
    },
  };
  return { github, ctx, run, pr, file, jobs, linked, details, comments, writes };
}

test('cloud publishes only rendered GitHub images, keeps human evidence, and refreshes once', async () => {
  const f = fixture();
  const { github, ctx, pr, comments, writes, details } = f;
  await cloud(github, ctx);
  await cloud(github, ctx);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].issue_number, 2);
  assert.ok(writes[0].body.includes(asset));
  assert.ok(writes[0].body.includes('/actions/runs/10/artifacts/33'));
  assert.doesNotMatch(writes[0].body, /@everyone|example\.com|jwt|caption/);
  details.bodyHTML = '<h3>Agent browser screenshots</h3><p>No rendered image</p>';
  await cloud(github, ctx);
  assert.match(writes[1].body, /No verified browser images/);
  details.bodyHTML = `<h3>Agent browser screenshots</h3><img src="${asset}">`;
  details.body = pr.body = `![Before](${asset})\n### Agent browser screenshots\n![Query](${asset}?x)\n## Other\n![After](${asset})`;
  await cloud(github, ctx);
  assert.equal(writes.length, 2);
  assert.equal(writes[1].comment_id, 2);
  assert.match(writes[1].body, /No verified browser images/);
  assert.ok(!writes[1].body.includes(asset));
  assert.equal(comments[0].body, `${marker}\nManual evidence`);
  details.body = pr.body = `### Agent browser screenshots\n![Late image](${asset})`;
  await cloud(github, ctx);
  assert.equal(writes[2].comment_id, 2);
  assert.ok(writes[2].body.includes(asset));
});

test('cloud rejects stale, ambiguous and unrelated evidence without writing', async () => {
  for (const mutate of [
    f => { f.pr.head.sha = 'changed'; },
    f => { f.pr.assignees = []; },
    f => { f.linked.repository.nameWithOwner = 'other/app'; },
    f => { f.details.closingIssuesReferences.totalCount = 2; },
    f => { f.run.pull_requests = []; },
    f => { f.run.conclusion = 'action_required'; },
    f => { f.run.workflow_id++; },
    f => { f.jobs[1].conclusion = 'skipped'; },
    f => { f.file.expired = true; },
    f => { f.file.workflow_run.id++; },
    f => { f.file.created_at = '2026-12-16T11:59:00Z'; },
    f => { f.github.rest.repos.getContent = async ({ ref }) => ({ data: { type: 'file', sha: ref } }); },
    f => { f.comments.push(...[3, 4].map(id => ({ id, user: bot, body: `${marker}\nold` }))); },
  ]) {
    const f = fixture();
    mutate(f);
    await assert.rejects(cloud(f.github, f.ctx));
    assert.equal(f.writes.length, 0);
  }
});

test('gh-aw links its own validated artifact only, never browser images or human comments', async t => {
  const original = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '1';
  t.after(() => {
    if (original === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = original;
  });
  const { github, ctx, pr, file, writes } = fixture();
  const publish = () => agentic(github, ctx, pr, file.id);
  await assert.rejects(publish(), /unrelated/);
  Object.assign(file.workflow_run, { id: ctx.runId, head_sha: ctx.sha });
  await publish();
  await publish();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].issue_number, 2);
  assert.ok(writes[0].body.includes('/actions/runs/21/artifacts/33'));
  assert.doesNotMatch(writes[0].body, /!\[|user-attachments/);
  github.rest.pulls.get = async () => ({ data: { ...pr, head: { sha: 'new' } } });
  await assert.rejects(publish(), /changed/);
  assert.equal(writes.length, 1);
});
