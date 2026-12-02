import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPolicy, ENVIRONMENT_ROUTING_GUIDANCE, REVIEW_GUIDANCE, REVIEW_FIXER_GUIDANCE,
  DELEGATE_WAITING_GUIDANCE, BROWSER_ROUTING_GUIDANCE, PR_WAITING_GUIDANCE, PR_TOOL_ROUTING_GUIDANCE } from '../src/policy.mjs';
import { DEFAULT_OVERRIDES } from '../src/config.mjs';
import { proxyCheckResult } from '../src/diagnostics.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/t3-guidance-5611.json', import.meta.url)));
const version = fixture.sourceVersion.slice(1);
const sudoLine = fixture.sections[1].split('\n').find(line => line.includes('Sudo: if'));
const remainingCredentialLine = '- A login, token, PIN or pairing code only the user can give: call `request_secret`, not a chat ask or a handoff. Not for access you have. Asked only to schedule: `schedule_task` without running its prompt.';
const handoff = 'Continuing this thread there: `t3_thread_handoff`, not a delegate.';
const context = () => ({
  ...Object.fromEntries(fixture.sections.map((value, i) =>
    [`t3_code_orchestration_0${i + 1}`, { kind: 'application', value }])),
  t3_code_runtime: { kind: 'application', value: fixture.pullRequestInstructions },
  t3_code_tools: { kind: 'application', value: fixture.browserTools + '\n\n' + fixture.devices },
});

for (const enabled of [false, true]) {
  test(`5611 captured guidance, all overrides ${enabled ? 'enabled' : 'disabled'}`, () => {
    const events = [];
    const overrides = Object.fromEntries(Object.keys(DEFAULT_OVERRIDES).map(name => [name, enabled]));
    const policy = createPolicy(version, event => events.push(event), overrides);
    const original = context();
    const message = { method: 'turn/start', params: { additionalContext: structuredClone(original) } };
    policy.rewriteDeveloperContext(message);
    const actual = message.params.additionalContext;
    for (const text of [REVIEW_GUIDANCE, REVIEW_FIXER_GUIDANCE, DELEGATE_WAITING_GUIDANCE]) {
      assert.equal(actual.t3_code_orchestration_01.value.includes(text), enabled);
    }
    assert.equal(actual.t3_code_orchestration_03.value.includes(BROWSER_ROUTING_GUIDANCE), enabled);
    for (const text of [PR_WAITING_GUIDANCE, PR_TOOL_ROUTING_GUIDANCE]) {
      assert.equal(actual.t3_code_runtime.value.includes(text), enabled);
    }
    assert.equal(actual.t3_code_orchestration_02.value.includes(ENVIRONMENT_ROUTING_GUIDANCE), enabled);
    assert.equal(actual.t3_code_orchestration_02.value.includes('Another machine:'), !enabled);
    assert.ok(actual.t3_code_orchestration_02.value.includes(handoff));
    assert.equal(actual.t3_code_orchestration_02.value.includes(sudoLine), !enabled);
    assert.equal(actual.t3_code_orchestration_02.value.includes(remainingCredentialLine), enabled);
    assert.ok(!actual.t3_code_orchestration_02.value.includes('including AGENTS.md'));
    assert.equal(actual.t3_code_tools.value.includes("Follow the user's selected workflow and device tools."), enabled);
    assert.ok(actual.t3_code_tools.value.includes('`deviceId`'));
    assert.equal(actual.t3_code_tools.value.includes('These rules override memory notes'), !enabled);
    for (const entry of Object.values(actual)) assert.ok(Buffer.byteLength(entry.value) <= 4000);
    const injection = { method: 'thread/inject_items', params: { items: Object.entries(original).map(([tag, entry]) => ({
      type: 'message', role: 'developer', content: [{ type: 'input_text', text: `<${tag}>${entry.value}</${tag}>` }],
    })) } };
    policy.rewriteDeveloperContext(injection);
    for (const [i, [tag, entry]] of Object.entries(actual).entries()) {
      assert.equal(injection.params.items[i].content[0].text, `<${tag}>${entry.value}</${tag}>`);
    }
    assert.deepEqual(policy.rewriteDeveloperContext(structuredClone(message)), message);
    assert.deepEqual(policy.rewriteDeveloperContext(structuredClone(injection)), injection);
    const tools = { result: { tools: ['delegate_task', 'task_status', 't3_thread_send', 't3_thread_wait',
      't3_environment_link', 'watch_pull_request', 'device_open', 'device_screenshot', 'request_secret']
      .map(name => ({ name, description: fixture[name], inputSchema: { type: 'object' }, _meta: { preserve: true } })) } };
    const beforeTools = structuredClone(tools);
    policy.rewriteToolsList(tools);
    for (const [i, tool] of tools.result.tools.entries()) {
      const neutral = ['delegate_task', 't3_thread_send', 'request_secret'].includes(tool.name);
      assert.equal(tool.description !== beforeTools.result.tools[i].description, enabled && !neutral);
      beforeTools.result.tools[i].description = tool.description;
    }
    assert.deepEqual(tools, beforeTools);
    assert.deepEqual(policy.rewriteToolsList(structuredClone(tools)), tools);
    if (!enabled) assert.deepEqual(actual, original);
    assert.ok(!events.some(event => event.startsWith('unrecognized_')), events.join(', '));
  });
}

test('sudo instructions are removed without replacement independently of other overrides', () => {
  for (const sudoAuthentication of [false, true]) for (const environmentRouting of [false, true]) {
    const overrides = Object.fromEntries(Object.keys(DEFAULT_OVERRIDES).map(name => [name, false]));
    const policy = createPolicy(version, () => {}, { ...overrides, sudoAuthentication, environmentRouting });
    const message = { method: 'turn/start', params: { additionalContext: context() } };
    policy.rewriteDeveloperContext(message);
    const actual = message.params.additionalContext.t3_code_orchestration_02.value;
    assert.equal(actual.includes(sudoLine), !sudoAuthentication);
    assert.equal(actual.includes(remainingCredentialLine), sudoAuthentication);
    assert.ok(!actual.includes('including AGENTS.md'));
    assert.equal(actual.includes(ENVIRONMENT_ROUTING_GUIDANCE), environmentRouting);
    if (sudoAuthentication) {
      assert.ok(!actual.includes('sudo password') && !actual.includes('sudo -n') && !actual.includes('sudo -S'));
      assert.ok(actual.includes('- A login, token, PIN or pairing code only the user can give: call `request_secret`'));
      assert.ok(actual.includes('Asked only to schedule: `schedule_task` without running its prompt.'));
      assert.ok(actual.includes('Adding or changing an MCP server'));
    }
  }
});

test('unknown, untrusted, user and unsupported sudo guidance is preserved', () => {
  for (const ending of ['\n', '\r\n']) {
    const original = fixture.sections[1].replaceAll('\n', ending);
    for (const versionToTest of [version, '0.1.4']) {
      const events = [];
      const policy = createPolicy(versionToTest, event => events.push(event), { environmentRouting: false });
      const unknown = original.replace('Sudo: if', 'Sudo: private changed rule if');
      const message = { method: 'turn/start', params: { input: [{ type: 'text', text: original }], additionalContext: {
        t3_code_orchestration_08: { kind: 'application', value: unknown },
        t3_code_orchestration_09: { kind: 'untrusted', value: original },
        other: { kind: 'application', value: original },
      } } };
      const before = structuredClone(message);
      policy.rewriteDeveloperContext(message);
      assert.deepEqual(message, before);
      if (versionToTest === version) assert.ok(events.includes('unrecognized_sudo_authentication_guidance'));
      assert.ok(!events.join(' ').includes('private changed rule'));
      const tag = `<t3_code_orchestration_08>${original}</t3_code_orchestration_08>`;
      const injection = { method: 'thread/inject_items', params: { items: [
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: tag }] },
        { type: 'message', role: 'developer', content: [{ type: 'input_text', text: original }] },
      ] } };
      const beforeInjection = structuredClone(injection);
      policy.rewriteDeveloperContext(injection);
      assert.deepEqual(injection, beforeInjection);
    }
  }
});

test('sudo matcher handles moved sections and CRLF without changing neighboring lines', () => {
  for (const ending of ['\n', '\r\n']) {
    const original = fixture.sections[1].replaceAll('\n', ending);
    const policy = createPolicy(version, () => {}, { environmentRouting: false });
    const message = { method: 'turn/start', params: { additionalContext: {
      t3_code_orchestration_08: { kind: 'application', value: original },
    } } };
    policy.rewriteDeveloperContext(message);
    const output = message.params.additionalContext.t3_code_orchestration_08.value;
    assert.ok(!output.includes(sudoLine));
    assert.ok(output.includes(remainingCredentialLine));
    const unchanged = text => text.split(/\r?\n/).filter(line => !/^- A login, token, PIN/.test(line));
    assert.deepEqual(unchanged(output), unchanged(original));
  }
});

test('appended sudo instructions are preserved and reported instead of partly rewritten', () => {
  const events = [];
  const policy = createPolicy(version, event => events.push(event), { environmentRouting: false });
  const message = { method: 'turn/start', params: { additionalContext: {
    t3_code_orchestration_02: { kind: 'application', value: sudoLine + ' A changed policy.' },
  } } };
  const before = structuredClone(message);
  policy.rewriteDeveloperContext(message);
  assert.deepEqual(message, before);
  assert.ok(events.includes('unrecognized_sudo_authentication_guidance'));
});

test('mixed known and changed sudo lines preserve unknown text and original delimiters', () => {
  for (const ending of ['\n', '\r\n']) {
    const events = [];
    const policy = createPolicy(version, event => events.push(event), { environmentRouting: false });
    const changed = sudoLine + ' Additional new policy.';
    const value = [sudoLine, changed, 'An unrelated rule.', sudoLine].join(ending);
    const message = { method: 'turn/start', params: { additionalContext: {
      t3_code_orchestration_02: { kind: 'application', value },
    } } };
    policy.rewriteDeveloperContext(message);
    const output = message.params.additionalContext.t3_code_orchestration_02.value.split(ending);
    assert.equal(output[0], remainingCredentialLine);
    assert.equal(output[1], changed);
    assert.equal(output[2], 'An unrelated rule.');
    assert.equal(output[3], output[0]);
    assert.ok(events.includes('unrecognized_sudo_authentication_guidance'));
    assert.ok(!events.join(' ').includes('Additional new policy.'));
    assert.deepEqual(policy.rewriteDeveloperContext(structuredClone(message)), message);
    const injection = { method: 'thread/inject_items', params: { items: [{
      type: 'message', role: 'developer', content: [{ type: 'input_text',
        text: `<t3_code_orchestration_02>${value}</t3_code_orchestration_02>` }],
    }] } };
    policy.rewriteDeveloperContext(injection);
    assert.equal(injection.params.items[0].content[0].text,
      `<t3_code_orchestration_02>${output.join(ending)}</t3_code_orchestration_02>`);
  }
});

test('diagnostic exposes sudo authentication as the tenth instruction check', () => {
  for (const enabled of [false, true]) {
    const policy = createPolicy(version, () => {}, { sudoAuthentication: enabled });
    const result = proxyCheckResult(policy.diagnostics(), { tools: [] });
    assert.equal(result.structuredContent.overrides.sudoAuthentication, enabled);
    assert.ok(result.structuredContent.expected.sudoAuthentication.includes(enabled ? 'No replacement' : 'preserves T3'));
    assert.match(result.content[0].text, /Compatibility checks \(10\)/);
    assert.ok(result.content[0].text.includes('Sudo authentication'));
    assert.ok(result.content[0].text.includes('Do not run sudo'));
  }
});
