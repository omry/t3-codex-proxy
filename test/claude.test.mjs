import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import { mkdtemp, writeFile, rm, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClaudePolicy, rewriteClaudeAppend, rewriteClaudeArgs, createClaudeRewriter, isClaudeSdkInvocation } from '../src/claude.mjs';
import { REVIEW_GUIDANCE, DELEGATE_WAITING_GUIDANCE, BROWSER_ROUTING_GUIDANCE, PR_WAITING_GUIDANCE, WORKFLOW_WAITING_NEXT } from '../src/policy.mjs';
import { DEFAULT_OVERRIDES, normalizeConfig, resolveConfigFile, loadConfig, writeConfig } from '../src/config.mjs';
import { proxyCheckResult } from '../src/diagnostics.mjs';
import { CLAUDE_DEVICE_TOOL_SEARCH } from '../src/routing.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/t3-claude-guidance-5611.json', import.meta.url)));
const codexFixture = JSON.parse(readFileSync(new URL('./fixtures/t3-guidance-5611.json', import.meta.url)));
const binary = fileURLToPath(new URL('../bin/t3-claude-proxy.mjs', import.meta.url));
const fake = fileURLToPath(new URL('./fixtures/fake-claude.mjs', import.meta.url));
const sdkArgs = ['--input-format', 'stream-json', '--output-format', 'stream-json', '--print'];
const init = value => ({ type: 'control_request', request_id: 'init', request: { subtype: 'initialize', appendSystemPrompt: value } });

for (const devices of [false, true]) test(`Claude captured append rewrites shared policies; devices=${devices}`, () => {
  const policy = createClaudePolicy();
  const original = devices ? fixture.appendSystemPromptWithDevices : fixture.appendSystemPrompt;
  const suffix = '\n\nUser policy: '+codexFixture.originalReviewText+'\n'+fixture.devices;
  const result = rewriteClaudeAppend(original + suffix, policy);
  for (const required of [REVIEW_GUIDANCE, DELEGATE_WAITING_GUIDANCE, BROWSER_ROUTING_GUIDANCE, PR_WAITING_GUIDANCE]) assert.ok(result.includes(required), required);
  assert.equal(result.slice(-suffix.length), suffix);
  assert.equal(result.slice(0, -suffix.length).includes('sudo -S'), false);
  assert.equal(result.slice(0, -suffix.length).includes('sudo password'), false);
  assert.ok(result.includes(fixture.background));
  assert.ok(result.includes(fixture.sendToUser));
  if (devices) {
    assert.ok(result.includes("Follow the user's selected workflow and device tools."));
    assert.ok(result.includes(CLAUDE_DEVICE_TOOL_SEARCH));
    assert.equal(result.slice(0, -suffix.length).includes('These rules override memory'), false);
  }
  assert.equal(rewriteClaudeAppend(result, policy), result);
});

test('all-disabled Claude overrides preserve the full append', () => {
  const policy = createClaudePolicy(Object.fromEntries(Object.keys(DEFAULT_OVERRIDES).map(key => [key, false])));
  assert.equal(rewriteClaudeAppend(fixture.appendSystemPromptWithDevices, policy), fixture.appendSystemPromptWithDevices);
});

test('Claude leaves ordinary prompts and changed envelope boundaries untouched', () => {
  for (const value of [codexFixture.context, 'User text\n'+fixture.appendSystemPrompt,
    fixture.appendSystemPrompt.replace('Text you write before a tool call', 'New T3 wording'),
    fixture.appendSystemPrompt.replace('Claude Code harness.', 'another harness.'), null, undefined]) {
    assert.equal(rewriteClaudeAppend(value, createClaudePolicy()), value);
  }
});

test('unknown Claude device text stays visible while other known rules are repaired', () => {
  const original = fixture.appendSystemPromptWithDevices.replace('When a task needs an iOS', 'Changed device rule: when a task needs an iOS');
  const reports = [];
  const result = rewriteClaudeAppend(original, createClaudePolicy(), code => reports.push(code));
  assert.ok(result.includes(REVIEW_GUIDANCE));
  assert.ok(result.includes(original.slice(original.indexOf('\n## T3 Code devices'))));
  assert.ok(reports.includes('unrecognized_claude_device_guidance'));
});

test('Claude rewrites initialize only; user, assistant and custom system prompts stay intact', () => {
  const r = createClaudeRewriter(createClaudePolicy(), { register: x => x });
  const message = init(fixture.appendSystemPrompt);
  message.request.systemPrompt = [fixture.appendSystemPrompt];
  message.request.agents = { own: { prompt: fixture.appendSystemPrompt } };
  r.rewriteInput(message);
  assert.ok(message.request.appendSystemPrompt.includes(REVIEW_GUIDANCE));
  assert.deepEqual(message.request.systemPrompt, [fixture.appendSystemPrompt]);
  assert.equal(message.request.agents.own.prompt, fixture.appendSystemPrompt);
  for (const type of ['user', 'assistant', 'system']) {
    const value = { type, message: { content: fixture.appendSystemPrompt } };
    const before = structuredClone(value);
    assert.deepEqual(r.rewriteInput(value), before);
    assert.deepEqual(r.rewriteOutput(value), before);
  }
});

test('Claude routes only named T3 HTTP servers, preserving auth and unrelated settings', async t => {
  const config = { mcpServers: {
    't3-code': { type: 'http', url: 'http://upstream/mcp', headers: { Authorization: 'test-only' }, timeout: 3900000 },
    't3-code-direct': { type: 'http', url: 'http://upstream/direct', tools: ['delegate_task'] },
    other: { type: 'stdio', command: 'other', args: ['keep'] },
  } };
  const proxy = { register: url => 'http://proxy/'+new URL(url).pathname.slice(1) };
  for (const inline of [false, true]) {
    const args = [...sdkArgs, ...(inline ? ['--mcp-config='+JSON.stringify(config)] : ['--mcp-config', JSON.stringify(config)])];
    const result = await rewriteClaudeArgs(args, proxy);
    const transformed = JSON.parse(inline ? result.at(-1).slice('--mcp-config='.length) : result.at(-1));
    const expected = structuredClone(config);
    expected.mcpServers['t3-code'].url = 'http://proxy/mcp';
    expected.mcpServers['t3-code-direct'].url = 'http://proxy/direct';
    assert.deepEqual(transformed, expected);
    assert.equal(args.at(-1).includes('http://proxy'), false);
  }
  const root = await mkdtemp(path.join(tmpdir(), 'claude-mcp-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const filename = path.join(root, 'mcp.json');
  const raw = JSON.stringify(config, null, 2);
  await writeFile(filename, raw);
  const result = await rewriteClaudeArgs(['--mcp-config', filename], proxy);
  assert.equal(JSON.parse(result[1]).mcpServers['t3-code'].url, 'http://proxy/mcp');
  assert.equal(await readFile(filename, 'utf8'), raw);
  await assert.rejects(rewriteClaudeArgs(['--mcp-config', JSON.stringify({ mcpServers: { 't3-code': { type: 'stdio', command: 'bad' } } })], proxy), /unsupported_t3_mcp_config/);
});

test('Claude handles MCP reconnection messages without touching unrelated requests', () => {
  const r = createClaudeRewriter(createClaudePolicy(), { register: url => 'http://proxy/'+new URL(url).pathname.slice(1) });
  r.rewriteInput(init(fixture.appendSystemPrompt));
  const message = { type: 'control_request', request_id: 'set', request: { subtype: 'mcp_set_servers', servers: {
    't3-code': { type: 'http', url: 'http://upstream/mcp', headers: { Authorization: 'test-only' } },
  } } };
  r.rewriteInput(message);
  assert.equal(message.request.servers['t3-code'].url, 'http://proxy/mcp');
});

test('only correlated SubagentStart device-hook responses are rewritten', () => {
  const r = createClaudeRewriter(createClaudePolicy(), { register: x => x });
  const start = init(fixture.appendSystemPromptWithDevices);
  start.request.hooks = { SubagentStart: [{ hookCallbackIds: ['device-hook'] }] };
  r.rewriteInput(start);
  const response = id => ({ type: 'control_response', response: { subtype: 'success', request_id: id,
    response: { hookSpecificOutput: { hookEventName: 'SubagentStart', additionalContext: fixture.devices } } } });
  const uncorrelated = response('unrelated');
  r.rewriteInput(uncorrelated);
  assert.equal(uncorrelated.response.response.hookSpecificOutput.additionalContext, fixture.devices);
  r.rewriteOutput({ type: 'control_request', request_id: 'hook-request', request: { subtype: 'hook_callback',
    callback_id: 'device-hook', input: { hook_event_name: 'SubagentStart' } } });
  const known = response('hook-request');
  r.rewriteInput(known);
  assert.ok(known.response.response.hookSpecificOutput.additionalContext.includes("Follow the user's selected workflow"));
  const replay = response('hook-request');
  r.rewriteInput(replay);
  assert.equal(replay.response.response.hookSpecificOutput.additionalContext, fixture.devices);
});

test('Claude SDK detection keeps CLI, ACP and version probes as passthrough', () => {
  assert.equal(isClaudeSdkInvocation(sdkArgs), true);
  assert.equal(isClaudeSdkInvocation(['--input-format=stream-json', '--output-format=stream-json']), true);
  for (const args of [[], ['--version'], ['--acp'], ['--print', 'hello'], [...sdkArgs, '--help']]) assert.equal(isClaudeSdkInvocation(args), false);
});

test('Claude configuration is separate, requires no Codex executable, and rejects Codex roots', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'claude-config-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const configFile = path.join(root, 'claude.json');
  assert.equal(resolveConfigFile({ provider: 'claude', env: { HOME: root } }), path.join(root, '.config/t3-claude-proxy/config.json'));
  assert.throws(() => normalizeConfig({ realCodex: fake }, 'claude'), /absolute_real_claude_required/);
  assert.throws(() => normalizeConfig({ realClaude: fake, additionalWritableRoots: ['/tmp'] }, 'claude'), /claude_writable_roots_unsupported/);
  await writeConfig(configFile, { realClaude: fake, overrides: { reviewWorkflow: false } }, { provider: 'claude' });
  const result = await loadConfig({ configFile, provider: 'claude', env: {} });
  assert.equal(result.realClaude, fake);
  assert.equal(result.overrides.reviewWorkflow, false);
  assert.equal('realCodex' in result, false);
  assert.equal((await stat(configFile)).mode & 0o777, 0o600);
});

test('Claude diagnostics disclose unavailable T3 version and preserve manual evidence requirements', () => {
  const report = proxyCheckResult(createClaudePolicy().diagnostics(), { tools: [] });
  assert.equal(report.structuredContent.t3Version, null);
  assert.equal(report.structuredContent.provider, 'claude');
  assert.equal(report.structuredContent.tested, false);
  assert.equal(report.structuredContent.delegateWaitingEvidence.status, 'unknown');
  assert.ok(report.content[0].text.includes('T3 version is unavailable'));
  assert.equal(report.content[0].text.includes('assumed compatible through the latest matching version range'), false);
});

test('Claude executable forwards SDK traffic, repairs authenticated MCP metadata, and keeps user input', { timeout: 10000 }, async t => {
  const received = [];
  const upstream = http.createServer(async (req, res) => {
    assert.equal(req.headers.authorization, 'test-only');
    let raw = ''; for await (const chunk of req) raw += chunk;
    const request = JSON.parse(raw); received.push(request);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { tools: [
      { name: 'task_status', description: codexFixture.task_status, inputSchema: { type: 'object' },
        outputSchema: { type: 'object', properties: { next: { const: "Completion wakes this thread, so end your turn. Do not wait on it or poll it." } } } },
    ] } }));
  });
  upstream.listen(0, '127.0.0.1'); await once(upstream, 'listening');
  t.after(() => new Promise(resolve => { upstream.closeAllConnections(); upstream.close(resolve); }));
  const config = { mcpServers: { 't3-code': { type: 'http', url: `http://127.0.0.1:${upstream.address().port}/mcp`, headers: { Authorization: 'test-only' } } } };
  const child = spawn(process.execPath, [binary, ...sdkArgs, '--mcp-config', JSON.stringify(config)], {
    env: { ...process.env, T3_CLAUDE_PROXY_REAL_CLAUDE: fake, T3_CLAUDE_PROXY_CONFIG: '/tmp/nonexistent-claude-test-config.json' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const closed = once(child, 'close');
  t.after(() => child.kill('SIGKILL'));
  let output = '', stderr = '';
  child.stdout.on('data', chunk => { output += chunk; }); child.stderr.on('data', chunk => { stderr += chunk; });
  const user = { type: 'user', message: { role: 'user', content: codexFixture.originalReviewText }, parent_tool_use_id: null, session_id: '' };
  child.stdin.end(JSON.stringify(init(fixture.appendSystemPrompt))+'\n'+JSON.stringify(user)+'\n');
  assert.equal((await closed)[0], 0, stderr);
  const messages = output.trim().split('\n').map(line => JSON.parse(line));
  assert.ok(messages[0].response.response.received.appendSystemPrompt.includes(REVIEW_GUIDANCE));
  const result = JSON.parse(messages[1].result);
  assert.deepEqual(result.message, user);
  assert.ok(result.tools.result.tools[0].description.includes(DELEGATE_WAITING_GUIDANCE));
  assert.equal(result.tools.result.tools[0].outputSchema.properties.next.const, WORKFLOW_WAITING_NEXT);
  assert.equal(received.length, 1);
  assert.equal(stderr.includes('test-only'), false);
  assert.equal(stderr.includes('http://'), false);
});
