import { fileURLToPath } from 'node:url';
import { createGuidancePolicy } from './policy.mjs';
import { selectCompatibility } from './compatibility.mjs';
import { startMcpProxy } from './mcp-proxy.mjs';
import { runProcess } from './process.mjs';

const WRAPPER_PATHS = ['t3-codex-proxy.mjs', 't3-claude-proxy.mjs', 'agy'].map(name =>
  fileURLToPath(new URL(`../bin/${name}`, import.meta.url)));
const OPEN = '<t3_code_instructions>\n';
const BOUNDARY = '\n</t3_code_instructions>\n\n<user_request>\n';
const RUNTIME = "<runtime_info>In case you're asked: you are running in T3 Code through the Antigravity harness";
const SETUP = new Set(['session/new', 'session/load', 'session/resume', 'session/fork']);

export function createAntigravityPolicy(version, overrides, report = () => {}) {
  const compatibility = selectCompatibility(version);
  // Codex fixture coverage does not establish coverage of this ACP adapter.
  return createGuidancePolicy({ ...compatibility, tested: false, t3Version: version,
    provider: 'antigravity', compatibilityBasis: 'T3 ACP client version and guarded captured guidance',
    guidanceSourceVersion: '0.1.14-nightly.20261202.5611' }, report, overrides);
}

export function isAntigravityAcpInvocation(args) {
  return args[0] === 'acp' && !args.some(arg => ['--help', '-h', '--version'].includes(arg));
}

export function rewriteAntigravityPrompt(value, policy, report = () => {}) {
  if (typeof value !== 'string' || !value.startsWith(OPEN)) return value;
  const end = value.indexOf(BOUNDARY, OPEN.length);
  if (end < 0 || !value.endsWith('\n</user_request>')) {
    report('unrecognized_antigravity_prompt'); return value;
  }
  const body = value.slice(OPEN.length, end);
  if (!/^## T3 Code interaction mode: (Default|Plan)\n\n/.test(body)) {
    report('unrecognized_antigravity_prompt'); return value;
  }
  // ACP has no developer role. Only the leading T3 envelope is application
  // context; never scan the user_request suffix or other content blocks.
  let updated = body.replace(/(^|\n\n)(## T3 Code (?:browser|devices)\n[\s\S]*?)(?=\n\n## |$)/g,
    (_whole, prefix, section) => prefix + policy.rewriteContext('t3_code_tools', section));
  updated = policy.rewriteContext('t3_code_orchestration_01', updated);
  return OPEN + updated + value.slice(end);
}

function rewritePrAppend(value, policy, report) {
  if (typeof value !== 'string') return value;
  if (!value.startsWith('<pull_request_linking>\n') || !value.endsWith('\n</pull_request_linking>')) {
    report('unrecognized_antigravity_system_append'); return value;
  }
  return policy.rewriteContext('t3_code_runtime', value);
}

function routeServers(servers, proxy) {
  if (!Array.isArray(servers)) return;
  for (const server of servers) {
    if (!['t3-code', 't3-code-direct'].includes(server?.name)) continue;
    if (server.type === 'http' && typeof server.url === 'string') server.url = proxy.register(server.url);
    else if ((server.type === undefined || server.type === 'stdio') &&
        Array.isArray(server.args) && server.args.includes('acp-mcp-bridge') && Array.isArray(server.env)) {
      const endpoint = server.env.find(entry => entry?.name === 'T3_ACP_MCP_ENDPOINT');
      if (typeof endpoint?.value !== 'string') throw new Error('unsupported_t3_mcp_config');
      endpoint.value = proxy.register(endpoint.value);
    } else throw new Error('unsupported_t3_mcp_config');
  }
}

export function createAntigravityRewriter({ proxy, overrides, report = () => {} }) {
  let policy = createAntigravityPolicy(null, overrides, report);
  let initializeId, initialized = false;
  const pending = new Map();
  const sessions = new Set();
  return {
    diagnostics: () => policy.diagnostics(),
    rewriteToolsList: message => policy.rewriteToolsList(message),
    shouldRewriteToolResult: name => policy.shouldRewriteToolResult(name),
    rewriteToolResult: (message, name) => policy.rewriteToolResult(message, name),
    rewriteInput: message => {
      if (message?.jsonrpc !== '2.0' || !Object.hasOwn(message, 'id') || !message.params) return message;
      const params = message.params;
      if (message.method === 'initialize' && params.clientInfo?.name === 't3-code') {
        initializeId = message.id;
        initialized = false;
        pending.clear(); sessions.clear();
        policy = createAntigravityPolicy(params.clientInfo.version, overrides, report);
      } else if (initialized && SETUP.has(message.method)) {
        if (pending.size >= 4096) throw new Error('too_many_session_requests');
        routeServers(params.mcpServers, proxy);
        const system = params._meta?.antigravity?.systemPrompt;
        if (system) system.append = rewritePrAppend(system.append, policy, report);
        pending.set(message.id, { method: message.method, sessionId: params.sessionId });
      } else if (initialized && message.method === 'session/prompt' && sessions.has(params.sessionId) && Array.isArray(params.prompt)) {
        // T3 prepends app-context blocks, then sends its user envelope, then
        // attachments, then an optional runtime block. Match only this layout.
        const index = params.prompt.findIndex(part => !(part?.type === 'text' &&
          typeof part.text === 'string' && /^<external_([A-Za-z0-9_]+)(?: updated_at="[^"]*")?>[\s\S]*<\/external_\1>$/.test(part.text)));
        const user = params.prompt[index];
        if (user?.type === 'text') user.text = rewriteAntigravityPrompt(user.text, policy, report);
        const last = params.prompt.at(-1);
        if (params.prompt.length > 1 && last?.type === 'text' && typeof last.text === 'string' &&
            (last.text.startsWith(RUNTIME + '.') || last.text.startsWith(RUNTIME + ',')) &&
            /^<runtime_info>[^\n]+<\/runtime_info>(?:\n|$)/.test(last.text)) {
          last.text = policy.rewriteContext('t3_code_runtime', last.text);
        }
      }
      return message;
    },
    rewriteOutput: message => {
      if (message?.jsonrpc !== '2.0' || message.method || !Object.hasOwn(message, 'id')) return message;
      if (initializeId !== undefined && message.id === initializeId) {
        initialized = !message.error && message.result?.protocolVersion === 1;
        if (!initialized) report('unsupported_antigravity_acp_handshake');
        initializeId = undefined;
      } else if (pending.has(message.id)) {
        const request = pending.get(message.id); pending.delete(message.id);
        const id = message.result?.sessionId ?? (request.method !== 'session/new' && request.method !== 'session/fork' ? request.sessionId : undefined);
        if (!message.error && message.result && typeof id === 'string') {
          if (sessions.size >= 4096) throw new Error('too_many_sessions');
          sessions.add(id);
        }
      }
      return message;
    },
  };
}

export function runAntigravityWrapper({ realAntigravity, args, input, output, stderr, report = () => {}, overrides }) {
  return runProcess({ executable: realAntigravity, args, input, output, stderr, report, wrapperPaths: WRAPPER_PATHS,
    prepare: !isAntigravityAcpInvocation(args) ? undefined : async () => {
      let rewriter;
      const proxy = await startMcpProxy({ report, deferredTools: true,
        diagnostics: () => rewriter.diagnostics(), rewriteToolsList: message => rewriter.rewriteToolsList(message),
        shouldRewriteToolResult: name => rewriter.shouldRewriteToolResult(name),
        rewriteToolResult: (message, name) => rewriter.rewriteToolResult(message, name) });
      try {
        rewriter = createAntigravityRewriter({ proxy, overrides, report });
        // T3's terminal fallback must use the same route as native MCP tools.
        const env = { ...process.env };
        if (env.T3_ACP_MCP_ENDPOINT) env.T3_ACP_MCP_ENDPOINT = proxy.register(env.T3_ACP_MCP_ENDPOINT);
        return { ...rewriter, env, close: () => proxy.close() };
      } catch (error) { await proxy.close(); throw error; }
    } });
}
