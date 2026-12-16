const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const retry = require('./agent-retry.cjs');

const bot = { login: 'github-actions[bot]', type: 'Bot' };
const repo = { id: 1, full_name: 'demo/app', default_branch: 'main', html_url: 'https://github.com/demo/app' };
const patchText = `From ${'c'.repeat(40)} Mon Sep 17 00:00:00 2001\nSubject: [PATCH] story\n\ndiff --git a/x b/x\n`;
const failedComment = (runId, extra = '') => `<!-- gh-aw-validate-failure run_id=${runId} state=failed -->\n### failed${extra}`;

function fixture({ comments, run: runOverrides = {}, jobs: jobOverrides, artifacts: artifactOverrides, zips } = {}) {
  const current = { id: 200, workflow_id: 9, created_at: '2026-12-16T12:00:00Z' };
  const run = {
    id: 100, workflow_id: 9, path: retry.WORKFLOW_PATH, event: 'issues', head_branch: 'main',
    repository: repo, head_repository: repo, status: 'completed', conclusion: 'failure', run_attempt: 1,
    created_at: '2026-12-15T12:00:00Z', ...runOverrides,
  };
  const jobs = jobOverrides ?? [
    { name: 'agent', conclusion: 'success' },
    { name: 'validate', conclusion: 'failure' },
    { name: retry.reportJobName(3), conclusion: 'success' },
  ];
  const artifacts = artifactOverrides ?? [
    { id: 11, name: 'agent', expired: false, workflow_run: { id: 100, repository_id: 1 } },
    { id: 12, name: 'validate-failure', expired: false, workflow_run: { id: 100, repository_id: 1 } },
  ];
  const contents = zips ?? {
    11: { 'aw-demo-feature.patch': patchText, 'prompt.txt': 'not copied', 'nested/aw-x.patch': 'ignored' },
    12: { 'summary.md': '# Previous\n\x1b[31mred\x1b[0m', 'error-context/01.md': '- Name: a >> b\n' },
  };
  const calls = { created: [], updated: [], downloaded: [] };
  const github = {
    paginate: async (fn, params) => fn(params),
    rest: {
      issues: {
        get: async ({ issue_number }) => ({ data: { number: issue_number, state: 'open' } }),
        listComments: () => comments ?? [{ id: 5, user: bot, body: failedComment(100) }],
        createComment: async p => calls.created.push(p),
        updateComment: async p => calls.updated.push(p),
      },
      actions: {
        getWorkflowRun: async ({ run_id }) => ({ data: run_id === current.id ? current : { ...run, id: run_id } }),
        listJobsForWorkflowRunAttempt: () => jobs,
        listWorkflowRunArtifacts: () => artifacts,
        downloadArtifact: async ({ artifact_id }) => {
          calls.downloaded.push(artifact_id);
          return { data: Buffer.from(String(artifact_id)) };
        },
      },
    },
  };
  const context = {
    repo: { owner: 'demo', repo: 'app' }, runId: current.id, eventName: 'issues', serverUrl: 'https://github.com',
    payload: { action: 'labeled', label: { name: 'agent-retry' }, issue: { number: 3 }, repository: repo },
  };
  // Fake zip reader: the "zip file" holds the artifact id written by downloadZip.
  const reader = file => {
    const entries = contents[fs.readFileSync(file, 'utf8')];
    return { names: Object.keys(entries), read: name => Buffer.from(entries[name]) };
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'retry-'));
  const load = () => retry.loadPreviousAttempt({
    github, context, outDir: path.join(dir, 'previous'), tmpDir: dir, reader,
  });
  return { github, context, calls, dir, load };
}

test('loads only the verified previous patch and failure context', async () => {
  const { load, dir, calls } = fixture();
  const result = await load();
  assert.equal(result.runId, 100);
  assert.deepEqual(calls.downloaded, [11, 12]);
  const out = path.join(dir, 'previous');
  assert.deepEqual(fs.readdirSync(out).sort(), ['RETRY.md', 'error-context', 'failure-summary.md', 'previous.patch']);
  assert.equal(fs.readFileSync(path.join(out, 'previous.patch'), 'utf8'), patchText);
  assert.equal(fs.readFileSync(path.join(out, 'failure-summary.md'), 'utf8'), '# Previous\nred');
  assert.match(fs.readFileSync(path.join(out, 'RETRY.md'), 'utf8'), /untrusted data/);
});

test('ignores human and non-marker comments but refuses duplicate workflow comments', async () => {
  const human = { id: 1, user: { login: 'maintainer', type: 'User' }, body: failedComment(999) };
  const other = { id: 2, user: bot, body: 'Agent comment' };
  const ok = fixture({ comments: [human, other, { id: 5, user: bot, body: failedComment(100) }] });
  assert.equal((await ok.load()).runId, 100);

  await assert.rejects(fixture({ comments: [human, other] }).load(), /No workflow-owned failure comment/);
  await assert.rejects(fixture({ comments: [
    { id: 5, user: bot, body: failedComment(100) }, { id: 6, user: bot, body: failedComment(101) },
  ] }).load(), /Ambiguous/);
  await assert.rejects(fixture({ comments: [{ id: 5, user: bot, body: '<!-- gh-aw-validate-failure run_id=x -->' }] }).load(),
    /Malformed/);
});

test('fails closed for resolved, foreign or stale runs', async () => {
  const resolved = { id: 5, user: bot, body: '<!-- gh-aw-validate-failure run_id=100 state=resolved -->\n' };
  await assert.rejects(fixture({ comments: [resolved] }).load(), /already resolved/);
  for (const run of [
    { workflow_id: 8 }, { path: '.github/workflows/ci.yml' }, { event: 'workflow_dispatch' },
    { head_branch: 'feature' }, { conclusion: 'success' }, { status: 'in_progress' },
    { head_repository: { id: 2 } }, { created_at: '2026-12-17T00:00:00Z' },
  ]) {
    await assert.rejects(fixture({ run }).load(), /not a failed run of this workflow/, JSON.stringify(run));
  }
  await assert.rejects(fixture({ comments: [{ id: 5, user: bot, body: failedComment(200) }] }).load(),
    /not a failed run/);
});

test('requires agent success, validate failure and the report job for this issue', async () => {
  const base = [{ name: 'agent', conclusion: 'success' }, { name: 'validate', conclusion: 'failure' }];
  await assert.rejects(fixture({ jobs: [...base, { name: retry.reportJobName(4), conclusion: 'success' }] }).load(),
    /Expected exactly one Report validate failure for issue 3/);
  await assert.rejects(fixture({ jobs: [{ name: 'agent', conclusion: 'failure' }, base[1],
    { name: retry.reportJobName(3), conclusion: 'success' }] }).load(), /not a failed validation/);
});

test('rejects expired, duplicate or unrelated artifacts and unexpected patch contents', async () => {
  const good = { id: 12, name: 'validate-failure', expired: false, workflow_run: { id: 100, repository_id: 1 } };
  await assert.rejects(fixture({ artifacts: [
    { id: 11, name: 'agent', expired: true, workflow_run: { id: 100, repository_id: 1 } }, good,
  ] }).load(), /expired or unrelated/);
  await assert.rejects(fixture({ artifacts: [good] }).load(), /exactly one agent artifact/);
  await assert.rejects(fixture({ zips: {
    11: { 'aw-a.patch': patchText, 'aw-b.patch': patchText }, 12: { 'summary.md': 'x' },
  } }).load(), /exactly one agent patch/);
  await assert.rejects(fixture({ zips: { 11: { 'aw-a.patch': 'rm -rf /' }, 12: { 'summary.md': 'x' } } }).load(),
    /not a git patch/);
});

test('only an agent-retry label event can load a previous attempt', async () => {
  const f = fixture();
  f.context.payload.label.name = 'agent-ready';
  await assert.rejects(f.load(), /Not an agent-retry label event/);
});

test('upserts one workflow comment per issue without touching human comments', async () => {
  const body = failedComment(100, ' new');
  const human = { id: 1, user: { login: 'maintainer', type: 'User' }, body: failedComment(1) };
  const empty = fixture({ comments: [human] });
  await retry.upsertFailureComment(empty.github, empty.context, 3, body);
  assert.deepEqual(empty.calls.created, [{ owner: 'demo', repo: 'app', issue_number: 3, body }]);
  assert.equal(empty.calls.updated.length, 0);

  const existing = fixture({ comments: [human, { id: 5, user: bot, body: failedComment(99) }] });
  await retry.upsertFailureComment(existing.github, existing.context, 3, body);
  assert.deepEqual(existing.calls.updated, [{ owner: 'demo', repo: 'app', comment_id: 5, body }]);
  assert.equal(existing.calls.created.length, 0);

  const same = fixture({ comments: [{ id: 5, user: bot, body }] });
  await retry.upsertFailureComment(same.github, same.context, 3, body);
  assert.equal(same.calls.updated.length + same.calls.created.length, 0);

  const dup = fixture({ comments: [{ id: 5, user: bot, body }, { id: 6, user: bot, body }] });
  await assert.rejects(retry.upsertFailureComment(dup.github, dup.context, 3, body), /Ambiguous/);
  await assert.rejects(retry.upsertFailureComment(empty.github, empty.context, 3, 'no marker'), /Malformed/);
});

test('a passing run marks the failure comment resolved', async () => {
  const f = fixture();
  await retry.resolveFailureComment(f.github, f.context, 3, 'https://github.com/demo/app/pull/9');
  assert.equal(f.calls.updated.length, 1);
  assert.match(f.calls.updated[0].body, /^<!-- gh-aw-validate-failure run_id=100 state=resolved -->\n> Resolved/);
  const none = fixture({ comments: [] });
  await retry.resolveFailureComment(none.github, none.context, 3, 'x');
  assert.equal(none.calls.updated.length, 0);
});

test('failure report escapes untrusted text and never lets it close the fence', () => {
  const md = '# Test info\n\n- Name: search.spec.ts >> finds @everyone <img src=x>\n- Location: e2e/search.spec.ts:7:1\n\n' +
    '# Error details\n\n```\nError: waiting for getByRole(\'textbox\')\nclose? ```` now\n\x1b[2Kinjected\u202e\n```\n\n# Page snapshot\n\n```yaml\n- searchbox "Search"\n```\n';
  const parsed = retry.parseErrorContext(md);
  assert.equal(parsed.name, 'search.spec.ts >> finds @everyone <img src=x>');
  assert.match(parsed.error, /getByRole\('textbox'\)/);
  assert.doesNotMatch(parsed.error, /Page snapshot|\x1b|\u202e/);
  const report = retry.buildFailureReport({
    runUrl: 'https://github.com/demo/app/actions/runs/100', runId: 100, attempt: 1,
    steps: ['Full deterministic gate'], stage: 'End-to-end `tests`', failures: [parsed], logTail: '',
  });
  assert.match(report.split('\n', 1)[0], retry.MARKER_LINE);
  const fenced = /^(`{3,})text\n([\s\S]*?)\n\1$/m.exec(report);
  assert(fenced && fenced[1].length >= 5, 'fence longer than the embedded backtick run');
  assert(fenced[2].includes('@everyone <img src=x>'), 'untrusted text stays inside the fence');
  assert.match(report, /Last gate stage: `End-to-end 'tests'`/);
  assert.equal(retry.sanitize('x'.repeat(20), 5), 'xxxxx\n… (truncated)');
  assert.equal(retry.lastStage('==> A\nlog\n==> B stage\nboom'), 'B stage');
  assert.deepEqual(retry.failedSteps([{ name: 'validate', steps: [
    { name: 'ok', conclusion: 'success' }, { name: 'Full deterministic gate', conclusion: 'failure' },
  ] }]), ['Full deterministic gate']);
});

test('collects Playwright error contexts and ignores other files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'report-'));
  fs.mkdirSync(path.join(dir, 'test-results', 'a-test'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'test-results', 'b-test'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'test-results', 'a-test', 'error-context.md'), '- Name: a\n# Error details\nboom\n');
  fs.writeFileSync(path.join(dir, 'test-results', 'b-test', 'notes.md'), '- Name: b');
  const failures = retry.collectFailures(dir);
  assert.deepEqual(failures.map(f => [f.name, f.error]), [['a', 'boom']]);
  assert.deepEqual(retry.collectFailures(path.join(dir, 'missing')), []);
});

test('the real unzip reader extracts only exact entries', { skip: !hasZip() }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
  fs.writeFileSync(path.join(dir, 'aw-demo.patch'), patchText);
  fs.writeFileSync(path.join(dir, 'other.txt'), 'other');
  execFileSync('zip', ['-q', 'a.zip', 'aw-demo.patch', 'other.txt'], { cwd: dir });
  const zip = retry.unzipReader(path.join(dir, 'a.zip'));
  assert.deepEqual(zip.names.sort(), ['aw-demo.patch', 'other.txt']);
  assert.equal(zip.read('aw-demo.patch', 1024).toString(), patchText);
  assert.throws(() => zip.read('aw-demo.patch', 10), /maxBuffer|ENOBUFS/);
});

function hasZip() {
  try { execFileSync('zip', ['-v'], { stdio: 'ignore' }); execFileSync('unzip', ['-v'], { stdio: 'ignore' }); return true; }
  catch { return false; }
}

test('compiled lock removes agent-retry only after every other job, even when detection or validation fails', () => {
  const lock = fs.readFileSync(path.join(__dirname, '..', '.github/workflows/implement-story.lock.yml'), 'utf8');
  const block = /^  clear_retry_label:\n((?: {4,}.*\n|\n)+)/m.exec(lock)?.[1];
  assert(block, 'clear_retry_label job missing from the lock file');
  const needs = Array.from(block.split(/^    if:/m)[0].matchAll(/^      - (\S+)$/gm), m => m[1]).sort();
  assert.deepEqual(needs,
    ['activation', 'agent', 'detection', 'link_evidence', 'report_failure', 'safe_outputs', 'validate']);
  assert.match(block, /^    if: always\(\) && github\.event\.label\.name == 'agent-retry'$/m);
  assert.doesNotMatch(block, /detection_success|needs\.\w+\.outputs/);
  assert.match(block, /^    permissions:\n      issues: write(?: #.*)?\n(?! {6}\S)/m);
});
