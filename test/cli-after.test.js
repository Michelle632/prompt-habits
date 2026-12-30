import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const CLI = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = promisify(execFile);

test('--after ranks the usual next prompt above a more frequent prompt', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'prompt-habits-after-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  await mkdir(join(home, '.codex'));
  const now = Math.floor(Date.now() / 1000);
  const history = [];
  for (let i = 0; i < 6; i++) {
    history.push({ session_id: 'other-' + i, ts: now - i * 60, text: 'explain this file' });
    if (i < 3) {
      history.push({ session_id: 'pair-' + i, ts: now - i * 60 - 10, text: 'run the tests' });
      history.push({ session_id: 'pair-' + i, ts: now - i * 60, text: 'commit and push' });
    }
  }
  await writeFile(join(home, '.codex', 'history.jsonl'), history.map((row) => JSON.stringify(row)).join('\n'));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.CLAUDE_CONFIG_DIR;
  delete env.CODEX_HOME;
  delete env.GEMINI_CLI_HOME;

  const usual = await run(process.execPath, [CLI], { env });
  assert.match(usual.stdout, /^explain this file\r?\n/);
  const next = await run(process.execPath, [CLI, '--after', 'run the tests'], { env });
  assert.match(next.stdout, /^commit and push\r?\n\s+followed that prompt 3 times\r?\n/);
});
