import { fileURLToPath } from 'node:url';
import { inspectWritableRoots, watchConfig } from './config.mjs';
import { createPolicy } from './policy.mjs';
import { startMcpProxy } from './mcp-proxy.mjs';
import { PROXY_CHECK_REQUEST_GUIDANCE } from './diagnostics.mjs';
import { runProcess } from './process.mjs';
export { usesWindowsCommandShell, windowsShellInputIsSafe } from './process.mjs';

const WRAPPER_PATHS = ['t3-codex-proxy.mjs', 't3-claude-proxy.mjs', 'agy'].map(name =>
  fileURLToPath(new URL(`../bin/${name}`, import.meta.url)));

function rewriteSandboxPolicy(message, additionalWritableRoots = []) {
  if (message?.method !== 'turn/start') return message;
  const sandboxPolicy = message.params?.sandboxPolicy;
  if (!sandboxPolicy || typeof sandboxPolicy !== 'object' || Array.isArray(sandboxPolicy) ||
      sandboxPolicy.type !== 'workspaceWrite') return message;
  const existingRoots = sandboxPolicy.writableRoots;
  if (existingRoots !== undefined && (!Array.isArray(existingRoots) ||
      existingRoots.some(root => typeof root !== 'string'))) return message;
  const configuredRoots = Array.isArray(additionalWritableRoots)
    ? additionalWritableRoots.filter(root => typeof root === 'string' && root)
    : [];
  if (existingRoots === undefined && configuredRoots.length === 0) return message;
  sandboxPolicy.writableRoots = [...new Set([...(existingRoots ?? []), ...configuredRoots])];
  return message;
}

export function rewriteClientMessage(message, proxy, report, policy, additionalWritableRoots) {
  policy?.rewriteDeveloperContext(message);
  rewriteSandboxPolicy(message, additionalWritableRoots);
  const params = message?.params;
  const input = params?.input;
  if (message?.method === 'turn/start' && Array.isArray(input) && input.length === 1 &&
      input[0]?.type === 'text' && typeof input[0].text === 'string' &&
      ['proxy-check', 'proxy_check'].includes(input[0].text.trim()) &&
      params.additionalContext?.t3_code_runtime?.kind === 'application') {
    params.additionalContext.t3_codex_proxy_check = { kind: 'application', value: PROXY_CHECK_REQUEST_GUIDANCE };
  }
  if (!['thread/start', 'thread/resume', 'thread/fork'].includes(message?.method)) return message;
  const config = message.params?.config;
  if (!config || typeof config !== 'object') return message;
  // T3 splits foreground tools into its direct server. Route both aliases
  // through the same proxy, retaining all tool-selection and transport settings.
  for (const name of ['t3-code', 't3-code-direct']) {
    const server = config[`mcp_servers.${name}`] ?? config.mcp_servers?.[name];
    if (!server) continue;
    if (typeof server.url !== 'string') throw new Error('unsupported_t3_mcp_config');
    server.url = proxy.register(server.url);
  }
  return message;
}

export async function runWrapper({ realCodex, args, input, output, stderr,
  report = () => {}, overrides, additionalWritableRoots, configFile }) {
  const appServer = args[0] === 'app-server';
  const subcommands = ['generate-ts', 'generate-json-schema', 'help', 'daemon', 'proxy'];
  const passThrough = !appServer || args.some(x => subcommands.includes(x) || ['--help', '-h', '--print-startup-config'].includes(x));
  if (!passThrough) {
    for (let i = 1; i < args.length; i++) {
      if (args[i].startsWith('--listen=') && args[i] !== '--listen=stdio://') throw new Error('stdio_required');
      if (args[i] === '--listen' && args[i + 1] !== 'stdio://') throw new Error('stdio_required');
      if (args[i].includes('mcp_servers.t3-code') || args[i].includes('mcp_servers."t3-code"') || args[i].includes('mcp_servers."t3-code-direct"')) throw new Error('launch_mcp_override_unsupported');
    }
  }
  return runProcess({ executable: realCodex, args, input, output, stderr, report, wrapperPaths: WRAPPER_PATHS,
    prepare: passThrough ? undefined : async () => {
      let policy, clientVersion, initialized = false, stopConfigWatch;
      let liveOverrides = overrides, liveRoots = additionalWritableRoots;
      const currentPolicy = () => policy ??= createPolicy(clientVersion, report, liveOverrides);
      const proxy = await startMcpProxy({ report,
        diagnostics: () => ({ ...currentPolicy().diagnostics(), writableRoots: inspectWritableRoots(liveRoots) }),
        rewriteToolsList: message => currentPolicy().rewriteToolsList(message),
        shouldRewriteToolResult: name => currentPolicy().shouldRewriteToolResult(name),
        rewriteToolResult: (message, name) => currentPolicy().rewriteToolResult(message, name) });
      if (configFile) stopConfigWatch = watchConfig(configFile, { report, onChange: config => {
        const changed = JSON.stringify(config.overrides) !== JSON.stringify(liveOverrides);
        liveOverrides = config.overrides;
        liveRoots = config.additionalWritableRoots;
        if (changed && initialized) policy = createPolicy(clientVersion, report, liveOverrides);
      } });
      return {
        rewriteInput: message => {
          if (message?.method === 'initialize' && !initialized) {
            initialized = true;
            const client = message.params?.clientInfo;
            clientVersion = client?.name === 'T3 Code' ? client.version : undefined;
            policy = createPolicy(clientVersion, report, liveOverrides);
          }
          return rewriteClientMessage(message, proxy, report, currentPolicy(), liveRoots);
        },
        close: async () => { stopConfigWatch?.(); await proxy.close(); },
      };
    } });
}
