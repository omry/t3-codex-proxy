import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
const realClaude = process.argv[2];
if (!realClaude || !path.isAbsolute(realClaude)) throw new Error('Pass the absolute native Claude executable path.');
const root = await mkdtemp(path.join(tmpdir(), 'claude-native-handshake-'));
const fixture = JSON.parse(await readFile(new URL('../test/fixtures/t3-claude-guidance-5611.json', import.meta.url)));
const child = spawn(process.execPath, [fileURLToPath(new URL('../bin/t3-claude-proxy.mjs', import.meta.url)), '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--print', '--no-session-persistence', '--setting-sources', '', '--settings', '{"disableAllHooks":true}', '--tools', ''], {
  env: { PATH: process.env.PATH, HOME: root, CLAUDE_CONFIG_DIR: root,
    T3_CLAUDE_PROXY_CONFIG: path.join(root, 'proxy.json'),
    T3_CLAUDE_PROXY_REAL_CLAUDE: realClaude,
    DISABLE_AUTOUPDATER: '1', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }, stdio: ['pipe', 'pipe', 'pipe'],
});
const closed = once(child, 'close');
let pending = '', found = false;
const timeout = setTimeout(() => child.kill('SIGTERM'), 10000);
child.stderr.resume();
child.stdout.on('data', chunk => {
  pending += chunk;
  let index;
  while ((index = pending.indexOf('\n')) >= 0) {
    const line = pending.slice(0,index); pending = pending.slice(index+1);
    let m; try { m = JSON.parse(line); } catch { continue; }
    if (m.type === 'control_response' && m.response?.request_id === 'offline-initialize') {
      found = m.response.subtype === 'success'; child.kill('SIGTERM');
    }
  }
});
child.stdin.write(JSON.stringify({ type: 'control_request', request_id: 'offline-initialize', request: { subtype: 'initialize', appendSystemPrompt: fixture.appendSystemPrompt, hooks: {} } })+'\n');
try {
  await closed;
  if (!found) throw new Error('Native Claude initialize did not succeed within 10s.');
  console.log('Native Claude handshake passed through wrapper. Empty temporary HOME/config; no user prompt, model request, or real credentials.');
} finally {
  clearTimeout(timeout); child.kill('SIGKILL'); await rm(root, {recursive:true,force:true});
}
