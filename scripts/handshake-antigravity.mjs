// Initialize only: no authentication, session creation, or model prompt.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
const executable = process.argv[2];
if (!executable || !path.isAbsolute(executable)) throw new Error('Pass the absolute native Antigravity executable path.');
const root = await mkdtemp(path.join(tmpdir(), 'antigravity-native-handshake-'));
const child = spawn(process.execPath, [fileURLToPath(new URL('../bin/agy', import.meta.url)),
  'acp', '--app-data-dir', root, '--disable-telemetry'], {
  env: { PATH: process.env.PATH, HOME: root, XDG_CONFIG_HOME: root,
    T3_ANTIGRAVITY_PROXY_CONFIG: path.join(root, 'proxy.json'),
    T3_ANTIGRAVITY_PROXY_REAL_ANTIGRAVITY: executable }, stdio: ['pipe', 'pipe', 'pipe'],
});
const closed = once(child, 'close');
let pending = '', found;
const timeout = setTimeout(() => child.kill('SIGTERM'), 10000);
child.stderr.resume();
child.stdout.on('data', chunk => {
  pending += chunk;
  let index;
  while ((index = pending.indexOf('\n')) >= 0) {
    const line = pending.slice(0, index); pending = pending.slice(index + 1);
    let message; try { message = JSON.parse(line); } catch { continue; }
    if (message.id === 'offline-initialize') {
      if (message.result?.protocolVersion === 1) found = message.result;
      child.kill('SIGTERM');
    }
  }
});
child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 'offline-initialize', method: 'initialize', params: {
  protocolVersion: 2, clientInfo: { name: 't3-code', version: '0.1.14-nightly.20261202.5611' }, clientCapabilities: {},
} }) + '\n');
try {
  await closed;
  if (!found) throw new Error('Native Antigravity ACP v1 initialize did not succeed within 10s.');
  console.log(`Native Antigravity ${found.agentInfo?.version ?? 'unknown'} initialize passed through wrapper (ACP v1). Empty temporary HOME/app data; no authentication, session creation, or inference.`);
} finally {
  clearTimeout(timeout); child.kill('SIGKILL'); await rm(root, { recursive: true, force: true });
}
