import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createGuidancePolicy } from './policy.mjs';
import { routingRules } from './routing.mjs';
import { startMcpProxy } from './mcp-proxy.mjs';
import { MAX_FRAME_BYTES } from './framing.mjs';
import { runProcess } from './process.mjs';

const WRAPPER_PATHS = ['t3-codex-proxy.mjs', 't3-claude-proxy.mjs', 'agy'].map(name =>
  fileURLToPath(new URL(`../bin/${name}`, import.meta.url)));
const RUNTIME_START = "<runtime_info>In case you're asked: you are running in T3 Code through the Claude Code harness.";
// Exact end of T3's captured 5611 append. User launch-argument appends follow it.
export const CLAUDE_APPEND_END = '\n### Text the user must read mid-turn\n\nText you write before a tool call may reach the user only as a one-line summary. When the user must read something in full before your turn ends, such as a draft, a code block, or what a question you\'re about to ask refers to, send it with `send_to_user`. Put everything else in your final reply.\n';

export function createClaudePolicy(overrides, report = () => {}) {
  // Claude's SDK carries no T3 version. Do not invent one or claim a version match.
  return createGuidancePolicy({ t3Version: null, fixSet: 'current', tested: false,
    compatibilityBasis: 'captured Claude guidance; T3 version unavailable',
    guidanceSourceVersion: '0.1.14-nightly.20261202.5611', provider: 'claude' }, report, overrides);
}

function rewriteDeviceSection(value, policy, report) {
  const known = routingRules.deviceRouting.tools.flat().find(section => section === value);
  if (!known) { report('unrecognized_claude_device_guidance'); return value; }
  return policy.rewriteContext('t3_code_tools', value);
}

export function rewriteClaudeAppend(value, policy, report = () => {}) {
  if (typeof value !== 'string' || !value.startsWith(RUNTIME_START)) return value;
  const start = value.indexOf('\n\n## T3 Code orchestration\n\n');
  const marker = value.indexOf(CLAUDE_APPEND_END, start);
  if (start < 0 || marker < 0) { report('unrecognized_claude_prompt'); return value; }
  const end = marker + CLAUDE_APPEND_END.length;
  let tail = value.slice(end);
  // Rewrite a complete captured device section only. Preserve user append text.
  if (tail.startsWith('\n## T3 Code devices\n')) {
    const section = routingRules.deviceRouting.tools.flat().find(text =>
      tail.startsWith('\n' + text + '\n') &&
      (tail.length === text.length + 2 || tail[text.length + 2] === '\n'));
    if (section) tail = '\n' + rewriteDeviceSection(section, policy, report) + tail.slice(section.length + 1);
    else report('unrecognized_claude_device_guidance');
  }
  const runtime = policy.rewriteContext('t3_code_runtime', value.slice(0, start));
  const orchestration = policy.rewriteContext('t3_code_orchestration_01', value.slice(start, end));
  return runtime + orchestration + tail;
}

function routeServers(servers, proxy) {
  let changed = false;
  for (const name of ['t3-code', 't3-code-direct']) {
    const server = servers?.[name];
    if (!server) continue;
    if (server.type !== 'http' || typeof server.url !== 'string') throw new Error('unsupported_t3_mcp_config');
    server.url = proxy.register(server.url);
    changed = true;
  }
  return changed;
}

const flagValue = (args, name) => {
  const index = args.indexOf(name);
  return index < 0 ? args.find(arg => arg.startsWith(name + '='))?.slice(name.length + 1) : args[index + 1];
};
export function isClaudeSdkInvocation(args) {
  return !args.some(arg => ['--version', '-v', '--help', '-h'].includes(arg)) &&
    flagValue(args, '--input-format') === 'stream-json' && flagValue(args, '--output-format') === 'stream-json';
}

export async function rewriteClaudeArgs(args, proxy) {
  const updated = [...args];
  for (let i = 0; i < updated.length; i++) {
    const inline = updated[i].startsWith('--mcp-config=');
    if (!inline && updated[i] !== '--mcp-config') continue;
    const index = inline ? i : ++i;
    const value = inline ? updated[index].slice('--mcp-config='.length) : updated[index];
    if (typeof value !== 'string' || !value) throw new Error('invalid_claude_mcp_config');
    let text = value;
    if (!value.trimStart().startsWith('{')) {
      if ((await stat(value)).size > MAX_FRAME_BYTES) throw new Error('frame_too_large');
      text = await readFile(value, 'utf8');
    }
    if (Buffer.byteLength(text) > MAX_FRAME_BYTES) throw new Error('frame_too_large');
    const config = JSON.parse(text);
    if (routeServers(config.mcpServers, proxy)) updated[index] = (inline ? '--mcp-config=' : '') + JSON.stringify(config);
  }
  return updated;
}

export function createClaudeRewriter(policy, proxy, report = () => {}) {
  let initialized = false;
  const subagentHookIds = new Set();
  const pendingHooks = new Set();
  return {
    rewriteInput: message => {
      if (message?.type === 'control_request') {
        const request = message.request;
        if (request?.subtype === 'initialize') {
          initialized = true;
          request.appendSystemPrompt = rewriteClaudeAppend(request.appendSystemPrompt, policy, report);
          for (const hook of request.hooks?.SubagentStart ?? []) {
            for (const id of hook.hookCallbackIds ?? []) if (typeof id === 'string') subagentHookIds.add(id);
          }
        } else if (initialized && request?.subtype === 'mcp_set_servers') routeServers(request.servers, proxy);
      } else if (message?.type === 'control_response' && pendingHooks.delete(message.response?.request_id)) {
        const hook = message.response?.response?.hookSpecificOutput;
        if (message.response.subtype === 'success' && hook?.hookEventName === 'SubagentStart' && typeof hook.additionalContext === 'string') {
          hook.additionalContext = rewriteDeviceSection(hook.additionalContext, policy, report);
        }
      }
      return message;
    },
    rewriteOutput: message => {
      const request = message?.request;
      if (message?.type === 'control_request' && request?.subtype === 'hook_callback' &&
          request.input?.hook_event_name === 'SubagentStart' && subagentHookIds.has(request.callback_id) &&
          typeof message.request_id === 'string') {
        if (pendingHooks.size >= 4096) throw new Error('too_many_hook_requests');
        pendingHooks.add(message.request_id);
      }
      return message;
    },
  };
}

export function runClaudeWrapper({ realClaude, args, input, output, stderr, report = () => {}, overrides }) {
  return runProcess({ executable: realClaude, args, input, output, stderr, report, wrapperPaths: WRAPPER_PATHS,
    prepare: !isClaudeSdkInvocation(args) ? undefined : async () => {
      const policy = createClaudePolicy(overrides, report);
      const proxy = await startMcpProxy({ report, diagnostics: () => policy.diagnostics(),
        rewriteToolsList: message => policy.rewriteToolsList(message),
        shouldRewriteToolResult: name => policy.shouldRewriteToolResult(name),
        rewriteToolResult: (message, name) => policy.rewriteToolResult(message, name) });
      try {
        return { args: await rewriteClaudeArgs(args, proxy), ...createClaudeRewriter(policy, proxy, report), close: () => proxy.close() };
      } catch (error) { await proxy.close(); throw error; }
    } });
}
