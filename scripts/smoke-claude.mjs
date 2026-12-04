// Run the installed T3 Claude SDK against our wrapper and a fake CLI/MCP server.
// No model request, real credential, or T3 backend is used by this smoke check.
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { REVIEW_GUIDANCE, DELEGATE_WAITING_GUIDANCE } from '../src/policy.mjs';

const sdkPath = process.argv[2];
if (!sdkPath || !path.isAbsolute(sdkPath)) throw new Error('Pass the absolute path to the installed T3 sdk-*.mjs module.');
const sdk = await import(pathToFileURL(sdkPath));
// T3 nightly 5611 bundles query as export i; external SDK packages export query.
const query = sdk.query ?? sdk.i;
assert.equal(typeof query, 'function');
const fixture = JSON.parse(await readFile(new URL('../test/fixtures/t3-claude-guidance-5611.json', import.meta.url)));
const metadata = JSON.parse(await readFile(new URL('../test/fixtures/t3-guidance-5611.json', import.meta.url)));
const root = await mkdtemp(path.join(tmpdir(), 't3-claude-sdk-smoke-'));
const binary = fileURLToPath(new URL('../bin/t3-claude-proxy.mjs', import.meta.url));
const fake = fileURLToPath(new URL('../test/fixtures/fake-claude.mjs', import.meta.url));
const user = 'Keep this user input: '+metadata.originalReviewText;
const suffix = '\n\nKeep this user system append: '+metadata.originalReviewText;
const server = http.createServer(async (req, res) => {
  assert.equal(req.headers.authorization, 'sdk-smoke-only');
  let text = ''; for await (const chunk of req) text += chunk;
  const request = JSON.parse(text);
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { tools: [
    { name: 'task_status', description: metadata.task_status, inputSchema: { type: 'object' } },
  ] } }));
});
let session;
const timer = setTimeout(() => { session?.close(); process.exitCode = 1; }, 15000);
try {
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  session = query({ prompt: user, options: {
    pathToClaudeCodeExecutable: binary,
    env: { ...process.env, CLAUDE_CONFIG_DIR: root, T3_CLAUDE_PROXY_REAL_CLAUDE: fake,
      T3_CLAUDE_PROXY_CONFIG: path.join(root, 'config.json') },
    cwd: root, settingSources: [], persistSession: false, settings: { disableAllHooks: true },
    systemPrompt: { type: 'preset', preset: 'claude_code', append: fixture.appendSystemPromptWithDevices + suffix },
    mcpServers: { 't3-code': { type: 'http', url: `http://127.0.0.1:${server.address().port}/mcp`,
      headers: { Authorization: 'sdk-smoke-only' } } },
  } });
  let result;
  for await (const message of session) if (message.type === 'result') result = JSON.parse(message.result);
  assert.ok(result, 'SDK result required');
  assert.ok(result.initialize.appendSystemPrompt.includes(REVIEW_GUIDANCE));
  assert.ok(result.initialize.appendSystemPrompt.endsWith(suffix));
  assert.ok(result.initialize.appendSystemPrompt.includes("Follow the user's selected workflow and device tools."));
  assert.deepEqual(result.message.message.content, [{ type: 'text', text: user }]);
  assert.ok(result.tools.result.tools[0].description.includes(DELEGATE_WAITING_GUIDANCE));
  console.log('Claude SDK smoke passed: real SDK launch/initialize, shared prompt rewrites, user append/input preservation, and authenticated MCP metadata. Fake CLI; no live inference.');
} finally {
  clearTimeout(timer);
  session?.close();
  await new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
  await rm(root, { recursive: true, force: true });
}
